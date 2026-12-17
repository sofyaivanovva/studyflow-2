# StudyFlow

StudyFlow — учебный трекер дедлайнов. В каркасе для лабораторной № 5 используются FastAPI, SQLAlchemy и SQLite на бэкенде, React, TypeScript и Vite на фронтенде. Стартовая страница показывает состояние API.

Рабочая среда для лабораторной — Codex с GPT-6.2 Sol. Для запуска проекта достаточно Python и Node.js.

## Запуск через Docker Compose

Нужны запущенный Docker Engine и Docker Compose. Из корня репозитория запустите стек с временным ключом для локальной проверки.

```sh
export SECRET_KEY="$(openssl rand -hex 32)"
docker compose up -d --build
docker compose ps
curl -fsS http://127.0.0.1:8000/api/health
curl -fsS http://127.0.0.1:8000/api/health/ready
curl -fsS http://127.0.0.1:8080/api/health
```

Фронтенд открывается на [порту 8080](http://127.0.0.1:8080/). Nginx отдаёт сборку Vite, возвращает `index.html` для маршрутов SPA и передаёт `/api` сервису `api`. Браузер использует тот же источник, что и страница. API также опубликован локально на порту 8000, а `web` ждёт успешного liveness API. Проверка готовности SQLite доступна по `/api/health/ready`. [Контракт API](docs/API.md)

API запускается в `production`. Compose требует непустой `SECRET_KEY`, а приложение дополнительно отклоняет значения-заглушки. Для постоянного развёртывания передавайте собственный ключ через окружение. SQLite хранится на именованном томе `studyflow-data` по пути `/data/studyflow.db`. `docker compose restart api` и `docker compose down` сохраняют том. Оба порта привязаны к loopback хоста.

Для отдельной сборки API выполните `docker build -t studyflow-api:1.0.0 .`. Compose собирает API с тем же тегом. Контекст веб-образа — `frontend/`. Оба `.dockerignore` пропускают только файлы, необходимые для сборки.

### Проверка контейнеров

Проверено в OrbStack на `linux/arm64` с Docker Engine 29.8.2 и Compose 5.5.0. Тестовый проект использовал отдельный именованный том.

| Проверка | Результат |
|---|---|
| `docker compose config --quiet` | Конфигурация валидна. При пустом ключе Compose останавливается с `SECRET_KEY must be set`. |
| Экспорт контекстов BuildKit | В контекстах API и web соответственно 18 и 41 файл. Локальные `.env`, базы SQLite, зависимости и кэши исключены. |
| `docker compose up -d --build` и `docker compose ps` | `studyflow-api:1.0.0` и web-образ собраны. API `healthy`, Nginx запущен. Для обоих контейнеров проверен `unless-stopped`. |
| Содержимое образов | API работает на Python 3.12.16 от `10001:10001`, содержит код и runtime-пакеты. В финальном web-образе Nginx 1.30.9 и статика, `nginx -t` проходит. |
| HTTP, браузер и логи | Liveness и readiness вернули `200` через оба порта. Chrome получил список через Nginx на `8080`. Маршрут SPA вернул `index.html`, отсутствующий файл в `/assets/` вернул `404`. API написал JSON в stdout без строки запроса. |
| Перезапуск | Непривилегированный пользователь записал тестовую задачу в SQLite на `/data`. После `docker compose restart api` задача сохранилась и вернулась через прокси. |

## Запуск бэкенда

Нужен Python 3.11 или новее. Команды выполняются из корня репозитория в macOS или Linux. В примере явно выбран Python 3.11, чтобы системный `python3` не создал окружение на более старой версии.

```sh
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
python -m uvicorn backend.main:app --env-file .env --reload --host 127.0.0.1 --port 8000
```

Uvicorn передаёт бэкенду значения из `.env` через `--env-file .env`. Можно передать их как переменные окружения процесса. При локальном запуске из корня `sqlite:///./studyflow.db` указывает на файл в репозитории. Liveness возвращает HTTP `200`, версию, время работы и время ответа. [Документация API](http://127.0.0.1:8000/docs)

| Переменная | Назначение |
|---|---|
| `APP_ENV` | `development` по умолчанию или `production`. |
| `SECRET_KEY` | В разработке необязателен. В production отсутствие, пустое значение и ключи-заглушки останавливают запуск. Передавайте ключ через окружение сервиса. |
| `LOG_LEVEL` | Уровень логов приложения, по умолчанию `INFO`. Логи самого Uvicorn настраиваются его флагом `--log-level`. |
| `DATABASE_URL` | URL SQLite. Для развёртывания задайте путь к файлу на постоянном диске. |
| `API_PREFIX` | Префикс маршрутов, по умолчанию `/api`. При смене префикса перезапустите оба процесса. Vite читает значение из окружения или корневого `.env`. |
| `CORS_ORIGINS` | Один разрешённый источник или список через запятую. В режиме прокси значение может быть пустым. Для прямого доступа укажите точный адрес открываемой страницы. |

```sh
curl -fsS http://127.0.0.1:8000/api/health
```

## Запуск фронтенда

Нужен Node.js 20.19+ в ветке 20 или Node.js 22.12+. Откройте второй терминал в корне репозитория.

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

Откройте [StudyFlow](http://127.0.0.1:5173/). Vite передаёт запросы `/api` бэкенду на порт `8000`. Если бэкенд запущен, на странице появится «API доступен».

Пустой `VITE_API_URL` оставляет относительные запросы через Vite. Для прямого доступа передайте значение из примера фронтенду через `frontend/.env.local` или окружение процесса Vite. Например, запустите `VITE_API_URL=http://localhost:8000 npm --prefix frontend run dev` и откройте [StudyFlow](http://localhost:5173/), чтобы адрес страницы совпадал с `CORS_ORIGINS` из шаблона. При сборке `VITE_API_URL` попадает в браузерный код. Передавайте в нём только публичный адрес API.

## Проверки

После установки зависимостей запустите проверки из корня репозитория.

```sh
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m pytest -q
ruff check .
ruff format --check .
python -m openapi_spec_validator docs/openapi.json
npm --prefix frontend run build
```

Pytest проверяет код и тело ответа `/api/health` через `TestClient`. Для теста запускать сервер отдельно не требуется. Команда сборки фронтенда также проверяет типы TypeScript.

## Структура

- `backend/` — приложение FastAPI, маршруты и конфигурация SQLite. Для будущей предметной логики подготовлены пакеты `models`, `schemas`, `services` и `repository`.
- `frontend/` — стартовая React-страница и клиент API.
- `tests/` — smoke-тест API.
- `NOTES.md` — этапы учебного проекта.
