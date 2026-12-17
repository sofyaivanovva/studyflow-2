#!/usr/bin/env bash
set -euo pipefail

if [[ $# -gt 1 ]]; then
  printf 'Usage: %s [BASE_URL]\n' "$0" >&2
  exit 2
fi

python3 - "${1:-http://localhost:8000}" <<'PY'
import json
import os
import re
import sys
from datetime import datetime
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import uuid4

base = sys.argv[1].rstrip('/')


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


opener = build_opener(NoRedirect())


def request(method, path, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    headers = {'Content-Type': 'application/json'} if data is not None else {}
    try:
        response = opener.open(Request(base + path, data=data, method=method, headers=headers), timeout=10)
    except HTTPError as error:
        response = error
    with response:
        return response.status, response.read(), response.headers


def expect(condition, message):
    if not condition:
        raise ValueError(message)


def get_json(path):
    status, body, headers = request('GET', path)
    expect(status == 200, f'GET {path}: ожидался HTTP 200, получен {status}')
    return json.loads(body), headers


def successful_codes(operation):
    return {int(code) for code in operation['responses'] if re.fullmatch(r'2\d\d', code)}


def smoke():
    health, _ = get_json('/api/health')
    expect(isinstance(health, dict) and set(health) == {'status', 'version', 'uptime_seconds', 'timestamp'},
           'Liveness: неожиданный набор полей')
    timestamp = health['timestamp']
    expect(health['status'] == 'ok' and isinstance(health['version'], str) and health['version']
           and type(health['uptime_seconds']) is int and health['uptime_seconds'] >= 0
           and isinstance(timestamp, str) and timestamp.endswith('Z'), 'Liveness: некорректный JSON')
    datetime.fromisoformat(timestamp[:-1] + '+00:00')
    print('1. Liveness: 200, JSON соответствует контракту', flush=True)

    readiness, _ = get_json('/api/health/ready')
    expect(readiness == {'status': 'ready'}, 'Readiness: ожидался status=ready')
    print('2. Readiness: 200', flush=True)

    spec, _ = get_json('/openapi.json')
    expect(isinstance(spec, dict) and isinstance(spec.get('openapi'), str), 'OpenAPI: поле openapi отсутствует')
    print('3. OpenAPI: 200, свойство openapi присутствует', flush=True)

    paths = spec.get('paths', {})
    create = paths.get('/api/tasks', {}).get('post')
    expect(create, '4. В OpenAPI отсутствует POST /api/tasks')
    deletes = [(path, methods['delete']) for path, methods in paths.items()
               if re.fullmatch(r'/api/tasks/\{\w+\}', path) and 'delete' in methods]
    expect(len(deletes) == 1, 'Для очистки нужен ровно один DELETE /api/tasks/{id} в OpenAPI')
    delete_template, delete = deletes[0]
    create_codes, delete_codes = successful_codes(create), successful_codes(delete)
    expect(create_codes and delete_codes and '422' in create['responses'], 'В OpenAPI не хватает ожидаемых кодов CRUD')
    course = os.environ.get('SMOKE_COURSE_ID', '')
    expect(re.fullmatch(r'[1-9][0-9]*', course), 'Укажи SMOKE_COURSE_ID для дисциплины в отдельной тестовой базе')
    marker = f'StudyFlow smoke {uuid4()}'
    pending = set()

    def page(offset=0):
        query = urlencode({'course_id': course, 'limit': 100, 'offset': offset})
        return get_json('/api/tasks?' + query)

    def delete_task(task_id):
        path = re.sub(r'\{\w+\}', str(task_id), delete_template)
        status, _, _ = request('DELETE', path)
        expect(status in delete_codes, f'DELETE задачи {task_id}: HTTP {status}, ожидался {sorted(delete_codes)}')
        pending.discard(task_id)

    def post(title):
        status, content, _ = request('POST', '/api/tasks', {'course_id': int(course), 'title': title})
        try:
            data = json.loads(content)
        except ValueError:
            data = None
        task_id = data.get('id') if isinstance(data, dict) else None
        if status in create_codes and type(task_id) is int and task_id > 0:
            pending.add(task_id)
        return status, task_id

    # A nonempty fixture course would make cleanup after an ambiguous POST unsafe.
    existing, headers = page()
    expect(existing == [] and headers.get('X-Total-Count') == '0', 'Тестовая дисциплина должна быть пустой')
    try:
        status, task_id = post(marker)
        expect(status in create_codes and type(task_id) is int and task_id in pending,
               f'Создание: неожиданный HTTP {status} или отсутствует id')
        print(f'4. Создана задача id={task_id}', flush=True)

        rows, _ = page()
        expect(isinstance(rows, list) and any(type(row.get('id')) is int and row['id'] == task_id
               for row in rows if isinstance(row, dict)), 'Созданный id отсутствует в списке задач')
        print('5. Созданный id найден после разбора JSON', flush=True)

        status, _ = post('')
        expect(status == 422, f'Пустой title: ожидался HTTP 422, получен {status}')
        print('6. Пустой title отклонён с HTTP 422', flush=True)

        delete_task(task_id)
        rows, _ = page()
        expect(not any(row.get('id') == task_id for row in rows), 'Удалённая задача осталась в списке')
        print('7. Удаление вернуло код из контракта, задачи в списке нет', flush=True)
    except Exception:
        # The fixture course is private to this run. Reconcile IDs even if POST lost its response.
        try:
            offset = 0
            while True:
                rows, headers = page(offset)
                pending.update(row['id'] for row in rows if type(row.get('id')) is int and row['id'] > 0)
                offset += len(rows)
                if not rows or offset >= int(headers['X-Total-Count']):
                    break
        except Exception as error:
            print(f'Не удалось проверить тестовую дисциплину после ошибки: {error}', file=sys.stderr)
        for task_id in sorted(pending):
            try:
                delete_task(task_id)
            except Exception as error:
                print(f'Не удалось очистить тестовую задачу: {error}', file=sys.stderr)
        raise


try:
    smoke()
except Exception as error:
    sys.exit(f'Smoke: {error}')
PY
