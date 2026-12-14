# StudyFlow

StudyFlow — учебный трекер дедлайнов. В каркасе для лабораторной № 5 используются FastAPI, SQLAlchemy и SQLite на бэкенде, React, TypeScript и Vite на фронтенде. Стартовая страница показывает состояние API.

Рабочая среда для лабораторной — Codex с GPT-6.2 Sol. Для запуска проекта достаточно Python и Node.js.

## Запуск бэкенда

Нужен Python 3.11 или новее. Команды выполняются из корня репозитория в macOS или Linux.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e '.[dev]'
cp -n .env.example .env
python -m uvicorn backend.main:app --env-file .env --reload --host 127.0.0.1 --port 8000
```

`DATABASE_URL` задаёт адрес SQLite. Стандартный путь `./studyflow.db` отсчитывается от корня репозитория. `SECRET_KEY` и `LOG_LEVEL` в шаблоне предусмотрены для следующих этапов. Маршрут проверки состояния возвращает HTTP 200 и `{"status":"ok"}`. [Документация API](http://127.0.0.1:8000/docs)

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

## Проверки

После установки зависимостей запустите проверки из корня репозитория.

```sh
source .venv/bin/activate
python -m pytest -q
ruff check .
ruff format --check .
npm --prefix frontend run build
```

Pytest проверяет код и тело ответа `/api/health` через `TestClient`. Для теста запускать сервер отдельно не требуется. Команда сборки фронтенда также проверяет типы TypeScript.

## Структура

- `backend/` — приложение FastAPI, маршруты и конфигурация SQLite. Для будущей предметной логики подготовлены пакеты `models`, `schemas`, `services` и `repository`.
- `frontend/` — стартовая React-страница и клиент API.
- `tests/` — smoke-тест API.
- `NOTES.md` — этапы учебного проекта.
