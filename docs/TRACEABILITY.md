# Матрица трассируемости StudyFlow

Матрица охватывает все FR из [PRD](PRD.md). Обоим присвоен приоритет Must. HTTP-контракт сверяется с [OpenAPI](openapi.json), приёмочные сценарии — с фактическими ответами FastAPI.

| FR-ID | Где реализуется | Какой тест | Статус |
|---|---|---|---|
| FR-001 | `GET /api/health` в [router.py](../backend/api/router.py). Индикатор состояния API в [App.tsx](../frontend/src/App.tsx). | `test_health_returns_ok` в [tests/test_smoke.py](../tests/test_smoke.py) и `test_openapi_contract_health` в [backend/tests/test_contract.py](../backend/tests/test_contract.py) проверяют HTTP `200` и тело `{"status":"ok"}`. | Must. Реализовано и покрыто тестами. |
| FR-005 | `GET /api/tasks` в [router.py](../backend/api/router.py), [сервис](../backend/services/tasks.py), [репозиторий](../backend/repository/tasks.py), [схемы Pydantic](../backend/schemas/tasks.py), [типы и клиент HTTP](../frontend/src/api/client.ts), [экран задач](../frontend/src/pages/TasksPage.tsx). | `backend/tests/test_contract.py` проверяет примеры OpenAPI, типы полей, фильтрацию, `X-Total-Count` до пагинации, порядок, пустую выдачу и ответы `404`, `422`, `500`. [tests/test_database.py](../tests/test_database.py) проверяет внешний ключ и хранение дедлайнов в UTC. | Must. Реализовано и покрыто контрактными тестами. |

## FR без реализации

Все перечисленные в PRD FR реализованы.

## FR без теста

Для каждого перечисленного FR есть тест.

## Отложено

В текущем PRD отсутствуют требования Should have, Could have и Won’t have now с назначенными FR-ID. Сохранение задачи из формы, операции управления дисциплинами и сводка по статусам остаются отложенными сценариями без утверждённого FR. Форма задачи работает как черновик с локальной проверкой поля дисциплины.
