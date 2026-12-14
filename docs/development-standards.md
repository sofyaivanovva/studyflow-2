# Стандарты разработки StudyFlow

Правила для работы над проектом собраны в [AGENTS.md](../AGENTS.md), а последовательность локального запуска — в [README.md](../README.md).

## Окружение и проверки

- Дополнение `dev` в `pyproject.toml` устанавливает `pytest`, `httpx2` для `TestClient` и `ruff` вместе с бэкендом. Запускай `python -m pytest -q` из корня в активном `.venv`. Pytest ищет тесты в `tests/`. Для одного smoke-теста используй `python -m pytest -q tests/test_smoke.py`.
- Uvicorn читает локальный `.env` при запуске с `--env-file .env`. `DATABASE_URL` по умолчанию указывает на `./studyflow.db` относительно корня. В Git хранится шаблон `.env.example`.
- `npm --prefix frontend ci` устанавливает зависимости по `frontend/package-lock.json`. Версия Node.js указана в `engines` файла `frontend/package.json`. Vite слушает `127.0.0.1:5173` и отправляет запросы `/api` на `127.0.0.1:8000`.
- Для изменений фронтенда запускай `npm --prefix frontend run build`. Скрипт сначала проверяет типы командой `tsc --noEmit`, затем собирает приложение Vite.

## Имена и типы

- Примеры имён в Python — функция `list_tasks`, переменная `course_id`, модуль `task_repository.py`, класс `TaskResponse`. Указывай возвращаемый тип `None` у публичной функции без возвращаемого значения.
- Примеры имён в TypeScript — функция `loadTasks`, переменная `courseId`, компонент `TaskList` в `TaskList.tsx`, тип `TaskSummary`. Тип, которым пользуется один модуль, объявляй рядом с ним. Если тип используется в нескольких модулях, помести его в `frontend/src/types/`.
- Данные из внешних источников можно принимать как `unknown` и уточнять их тип перед использованием. Если нужен `any`, объясни причину рядом с объявлением.
- В `pyproject.toml` для Ruff установлена длина строки 100 символов. В `frontend/tsconfig.json` включён `strict`.

## API и SQLite

- Префикс `/api` задан в `backend/api/router.py`. Для коллекций используй пути вида `/api/tasks` и `/api/courses`. Для названия ресурса из нескольких слов применяй дефисы, например `/api/study-groups`. `GET /api/health` — служебный маршрут проверки доступности API.
- На этапе каркаса `backend/database.py` создаёт `Engine`, а `backend/main.py` передаёт его приложению через `app.state.engine`. Когда появятся модели предметной области, добавь создание таблиц по метаданным SQLAlchemy в обработчик жизненного цикла приложения при запуске. Операции с данными должны работать в SQLite.
- Текущий smoke-тест подтверждает HTTP `200` и тело `{"status":"ok"}` через `TestClient`.

## OpenCode и Continue

- OpenCode читает проектные настройки из `opencode.json`. Перед запуском активируй `.venv`, чтобы команда `/test` нашла `pytest` в `PATH`. Запускай `opencode debug config` из корня для проверки итоговых настроек.
- Задай `STUDYFLOW_OPENCODE_MODEL` для `model` и `STUDYFLOW_OPENCODE_SMALL_MODEL` для `small_model` в окружении запуска OpenCode. Используй формат `провайдер/модель` и проверь выбранные идентификаторы командой `opencode models <провайдер>` и пробным запросом через этот провайдер.
- В `.continue/config.yaml` подготовлены два блока моделей. После подключения провайдера заполни `provider` и `model` для `chat`, `edit`, `apply` и отдельно для `autocomplete`. В VS Code перенеси заполненные блоки в пользовательский `config.yaml` через **Local Config** в Continue. Если провайдер требует ключ, храни его в локальной конфигурации или хранилище секретов Continue. [Настройка Continue](https://docs.continue.dev/customize/deep-dives/configuration)
- Continue загружает правило из [`.continue/rules/python-style.md`](../.continue/rules/python-style.md). Правило отсылает к корневому `AGENTS.md`.
