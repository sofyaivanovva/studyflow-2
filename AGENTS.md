# StudyFlow

Учебный трекер дедлайнов на FastAPI, SQLAlchemy, SQLite, React и TypeScript.

- `backend/` — приложение (`main.py`), API (`api/router.py`), настройки и подключение к SQLite (`config.py`, `database.py`). Пакеты `models/`, `schemas/`, `services/` и `repository/` предназначены для предметной логики.
- `frontend/` — приложение React, HTTP-клиент в `src/api/` и настройки Vite. В режиме разработки Vite проксирует `/api` на бэкенд.
- `tests/` — тесты бэкенда. `test_smoke.py` проверяет ответ `GET /api/health`.

Подробности и примеры приведены в [стандартах разработки](docs/development-standards.md).

## Команды

Выполняй команды из корня репозитория. Для Python-команд активируй `.venv`. Нужен Python 3.11 или новее.

- Установка Python-зависимостей из `pyproject.toml` — `python3 -m venv .venv && source .venv/bin/activate && python -m pip install -e '.[dev]'`.
- Локальное окружение — `cp -n .env.example .env` перед первым запуском бэкенда.
- Запуск бэкенда — `python -m uvicorn backend.main:app --env-file .env --reload --host 127.0.0.1 --port 8000`.
- Установка и запуск фронтенда во втором терминале — `npm --prefix frontend ci && npm --prefix frontend run dev`.
- Тесты — `python -m pytest -q`.
- Линтер и проверка форматирования — `ruff check . && ruff format --check .`.
- Проверка перед коммитом — `ruff check . && python -m pytest -q`.
- Проверка типов и сборка фронтенда — `npm --prefix frontend run build`.

## Соглашения об именовании

- Python — `snake_case` для функций, переменных и модулей, `PascalCase` для классов.
- TypeScript — `camelCase` для функций и переменных, `PascalCase` для компонентов и типов. Файлы компонентов называй `PascalCase.tsx`.
- Для ресурсов API используй множественное число (`/api/tasks`, `/api/courses`). Составные части URL пиши в `kebab-case`.

## Стиль кода

- Python — до 100 символов в строке, двойные кавычки и аннотации типов для параметров и возвращаемых значений всех публичных функций.
- TypeScript — `strict: true`. Используй `any` только с явным обоснованием. Храни типы рядом с местом использования, а общие типы — в `frontend/src/types/`.

## Формат ответов агента

- Отвечай по-русски. Перед правками покажи план из 3–5 пунктов. Если задача неоднозначна, уточни её до правок.
- После правок перечисли изменённые файлы и команды проверки. Сообщи результат выполненных проверок.
- Работай в `backend/`, `frontend/` и `tests/`. Остальные файлы меняй по явной просьбе пользователя.
- Добавляй тесты вместе с новой логикой.

## Ограничения

- Используй SQLite. Создавай схему из моделей SQLAlchemy при запуске приложения.
- Не используй ORM-миграции и функции, специфичные для PostgreSQL.
- Согласовывай новые зависимости до добавления.
