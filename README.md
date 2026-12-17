# StudyFlow

StudyFlow — учебный трекер дедлайнов. В каркасе для лабораторной № 5 используются FastAPI, SQLAlchemy и SQLite на бэкенде, React, TypeScript и Vite на фронтенде. Стартовая страница показывает состояние API.

Рабочая среда для лабораторной — Codex с GPT-6.2 Sol. Для запуска проекта достаточно Python и Node.js.

## Запуск бэкенда

Нужен Python 3.11 или новее. Команды выполняются из корня репозитория в macOS или Linux. В примере явно выбран Python 3.11, чтобы системный `python3` не создал окружение на более старой версии.

```sh
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
python -m uvicorn backend.main:app --env-file .env --reload --host 127.0.0.1 --port 8000
```

Uvicorn передаёт бэкенду значения из `.env` через `--env-file .env`. Можно передать их как переменные окружения процесса. При локальном запуске из корня `sqlite:///./studyflow.db` указывает на файл в репозитории. Маршрут проверки состояния возвращает HTTP `200` и `{"status":"ok"}`. [Документация API](http://127.0.0.1:8000/docs)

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
