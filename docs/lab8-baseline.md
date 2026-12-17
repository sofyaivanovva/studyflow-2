# ЛР № 8. Исходное состояние StudyFlow

17 декабря 2026 года. Ветка `feature/deploy` создана от `7d0ce2c` в текущей рабочей копии. Содержимое прежних локальных правок и состав неотслеживаемых файлов совпали до и после переключения. Среда — Codex на GPT-6.2 Sol без Ollama, Python 3.11.15 и Node.js 25.8.0.

## Исходные проверки

Python-команды выполнялись в `.venv` из корня проекта, команды npm и TypeScript — из `frontend/`.

| Команда | Фактический результат |
|---|---|
| `ruff check .` | Успех |
| `ruff format --check .` | Успех, 42 файла уже отформатированы |
| `python -m pytest -q` | Успех, 33 теста прошли |
| `npm run lint` | Код `127`, `eslint: command not found` |
| `npx tsc --noEmit` | Успех |
| `npm test` | Код `127`, `vitest: command not found` |
| `npm run build` | Успех, TypeScript и Vite собрали приложение |

Ошибки запуска линтера и тестового раннера существовали до этапа развёртывания. Стартовый коммит и более ранние результаты зафиксированы в [отчёте ЛР № 7](reviews/lr7-report.md).

## Проверка конфигурации

| Параметр | Текущее состояние | Предложение |
|---|---|---|
| `DATABASE_URL` | Читается через `getenv`. Резервный `sqlite:///./studyflow.db` зависит от каталога запуска. | Перенести в `Settings`, сохранить локальное значение, для развёртывания задавать путь к постоянному диску. [config.py](../backend/config.py) · [database.py](../backend/database.py) |
| Адрес и порт | Python-код бэкенда их не задаёт. README передаёт `127.0.0.1:8000` в Uvicorn, на тот же адрес настроен прокси Vite. URL `testserver` существует в изолированных HTTP-тестах. | Задавать адрес и порт при запуске Uvicorn. Для браузера сохранить относительный `/api` при работе через прокси. [README](../README.md) · [Vite](../frontend/vite.config.ts) |
| CORS | `CORSMiddleware` отсутствует. Локальный браузер работает через прокси Vite. | Добавить `CORS_ORIGINS` как JSON-список разрешённых источников с пустым значением по умолчанию. При раздельных источниках разрешить чтение `X-Total-Count`. [main.py](../backend/main.py) |
| `SECRET_KEY`, `LOG_LEVEL` | Объявлены в `.env.example`. Бэкенд их пока не читает. При локальном запуске README передаёт `.env` через Uvicorn. | Читать через `Settings`. Секрет хранить как `SecretStr`, уровень логирования по умолчанию `INFO`. [.env.example](../.env.example) |
| `APP_ENV`, отладка | Режим приложения отдельно не задан. `FastAPI` создаётся без `debug`. В команде разработки есть отдельный флаг Uvicorn `--reload`. | `APP_ENV=development` по умолчанию, `DEBUG=false` по умолчанию, отладочный режим разрешать только в development. [main.py](../backend/main.py) · [README](../README.md) |

`pydantic-settings` отсутствует в `.venv` и в списке зависимостей проекта. Предлагаемая модель `BaseSettings` использует `APP_ENV` со значениями `development` и `production`. Проверка всей модели выполняется при запуске перед созданием движка SQLite. В development работают значения по умолчанию. В production пустой или отсутствующий ключ и значение `change-me-in-production` отклоняются с сообщением «В production задайте SECRET_KEY. Значение из .env.example недопустимо». В диагностике запуска значение ключа скрыто.

## Чистый клон после настройки окружений

Проверен коммит `fcb57bf` в отдельном временном клоне ветки `feature/deploy`. Среда — macOS arm64, Python 3.11.15, pip 24.0, SQLite 3.50.4, Node.js 25.8.0, npm 11.11.0, Git 2.50.1 и Vite 8.3.4. Для проверки использована новая SQLite чистого клона.

| Команда | Фактический результат |
|---|---|
| `git clone --no-local --single-branch --branch feature/deploy <репозиторий> <временный путь>` | Получен `fcb57bf` с чистым рабочим деревом. В коммите есть `.env.example`. |
| `python3 -m venv .venv` и `.venv/bin/python -m pip install -r requirements.txt` | Первая попытка использовала системный Python 3.9.6. Установка остановилась на несовместимом пакете `annotated-doc==0.0.7`. |
| `python3.11 -m venv .venv`, `.venv/bin/python -m pip install -r requirements.txt`, `.venv/bin/python -m pip check` | В новой `.venv` установка прошла, нарушенных зависимостей нет. README теперь указывает `python3.11` явно. |
| `cp .env.example .env`, `git check-ignore -v .env` | `.env` копируется локально и совпадает с правилом `.gitignore:18`. |
| `.venv/bin/python -m uvicorn backend.main:app --env-file .env --host 127.0.0.1 --port 8000` и `curl -fsS http://127.0.0.1:8000/api/health` | Запуск в development прошёл. Создана локальная SQLite, API вернул HTTP `200` и `{"status":"ok"}`. |
| `npm --prefix frontend ci` и `npm --prefix frontend run build` | Установлены 26 пакетов из lock-файла, сборка прошла. Аудит при установке сообщил об одной критической уязвимости. |
| Vite на `127.0.0.1:5173`, `GET /api/health` через прокси, `GET /api/tasks` с заголовком `Origin: http://localhost:5173` напрямую | Прокси вернул тот же health-ответ. Прямой запрос вернул `200`, `[]`, `X-Total-Count: 0`, разрешённый источник CORS и `Access-Control-Expose-Headers: X-Total-Count`. |
| `env -u SECRET_KEY APP_ENV=production .venv/bin/python -m uvicorn backend.main:app --port 8108`, затем повтор с `--env-file .env` | Оба запуска завершились ошибкой до открытия порта. Сообщение требует задать `SECRET_KEY`. Значение ключа и данные исходного ввода отсутствуют в диагностике. |
| `.venv/bin/python -m pip install -r requirements-dev.txt`, `.venv/bin/python -m pytest -q`, `.venv/bin/ruff check .`, `.venv/bin/ruff format --check .`, `.venv/bin/python -m openapi_spec_validator docs/openapi.json` | Dev-зависимости установлены, 39 тестов прошли, линтер и форматирование прошли, OpenAPI валиден. |
| `npm audit --json` из `frontend/` | Код `1`. Одна критическая уязвимость в прямой dev-зависимости `vite`. Аудит предлагает обновление до `8.4.4`. Проверенный `package-lock.json` остался на `8.3.4`. |

В рабочей копии дополнительно проверен `API_PREFIX=/study/api`. Нативный маршрут бэкенда и запрос `/api/health` через прокси Vite вернули успешные ответы. После проверок рабочее дерево временного клона осталось чистым по Git.
