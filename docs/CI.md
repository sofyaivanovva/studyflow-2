# Проверки StudyFlow

## GitHub Actions

Workflow запускается при `push` в `main` и при `pull_request`. Задание `backend` использует Python 3.12 и устанавливает `requirements-dev.txt`. Кэш pip учитывает `requirements.txt` и `requirements-dev.txt`. Задание `frontend` использует Node.js 22 и `npm ci`, а ключ кэша npm зависит от `frontend/package-lock.json`. Оба задания вызывают локальный скрипт со своей группой проверок. [Workflow](../.github/workflows/ci.yml)

Задание `docker` ждёт успешного завершения `backend` и `frontend`. Оно собирает оба образа и запускает API с одноразовым ключом на случайном локальном порту. Smoke-тест проверяет liveness и readiness, после чего контейнер удаляется. `backend` публикует `docs/openapi.json` как артефакт `studyflow-openapi` и при падении проверок, если файл доступен в checkout. Для GitLab эти же задания можно описать в `.gitlab-ci.yml`.

## Локальный запуск

Из корня репозитория запустите команды в окружении с Python 3.12 и Node.js 22.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
npm --prefix frontend ci
bash scripts/check.sh
```

Скрипт прекращает выполнение при первой ошибке. По умолчанию он запускает Ruff, линтер и TypeScript, общий pytest, одноразовые тесты фронтенда, `backend/tests/test_contract.py`, валидатор OpenAPI и сборку. Отдельные группы доступны через `bash scripts/check.sh backend` и `bash scripts/check.sh frontend`. [Скрипт](../scripts/check.sh)

## Если проверка не прошла

- Найдите последнюю команду после `>>` и повторите её после исправления. При ошибке окружения сверяйте версию раннера и файлы зависимостей.
- При падении контракта сопоставьте фактический HTTP-ответ с `docs/openapi.json`. После изменения контракта обновите клиентские типы командой `node frontend/scripts/generate-api-types.mjs`.
- При ошибке контейнера проверьте stdout в шаге `Start API image and check HTTP`. Health и readiness различают запуск процесса и доступность SQLite.
- Если GitHub Actions недоступен, запустите обе группы локально, соберите образы командами `docker build -t studyflow-api:1.0.0 .` и `docker build -t studyflow-web:ci frontend` и проверьте API по инструкции Docker Compose. Доступный локальный контракт можно передать как файл `docs/openapi.json`. [Запуск контейнеров](../README.md#запуск-через-docker-compose)

## Фактический результат локальной проверки

| Команда | Результат |
|---|---|
| `bash scripts/check.sh` | Обе проверки Ruff прошли, линтер фронтенда завершился кодом `127` с `eslint: command not found`. Последующие команды полного прогона были пропущены. |
| `bash scripts/check.sh backend` | Ruff прошёл, 43 общих теста и 25 контрактных тестов прошли, валидатор OpenAPI вернул `OK`. |
| TypeScript и сборка фронтенда отдельно | Обе команды прошли. |
| `npm --prefix frontend test -- --watch=false` | Код `127`, `vitest: command not found`. |
| Docker smoke из workflow | Оба маршрута вернули HTTP `200`. Первый запрос во время запуска Uvicorn получил пустой ответ. Повтор сработал, затем тестовый контейнер удалён. |
| Проверка workflow | YAML разобран локально, проверены триггеры, зависимости заданий и путь артефакта. Удалённый workflow не запускался. |

Локальные `lint` и `test` пока находятся в незакоммиченном `frontend/package.json` и требуют отсутствующих инструментов. В текущем закоммиченном манифесте этих скриптов нет, поэтому на чистом checkout задание `frontend` остановится на `npm run lint`. Для запуска нужны согласованная установка инструментов и обновлённый `frontend/package-lock.json`. Задание `docker` запустится в GitHub Actions после успешной проверки обеих групп.
