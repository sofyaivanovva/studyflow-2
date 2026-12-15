from datetime import UTC, datetime

import pytest
from pydantic import ValidationError

from backend.schemas.tasks import TaskResponse


def test_task_response_normalizes_deadline_to_utc() -> None:
    task = TaskResponse(
        id=7, course_id=3, due_at=datetime.fromisoformat("2027-01-10T17:00:00+05:00")
    )

    assert task.due_at == datetime(2027, 1, 10, 12, 0, tzinfo=UTC)
    assert task.due_at.tzinfo is UTC
    assert task.model_dump(mode="json")["due_at"] == "2027-01-10T12:00:00Z"


def test_task_response_deadline_is_required_and_nullable() -> None:
    assert TaskResponse(id=7, course_id=3, due_at=None).model_dump(mode="json")["due_at"] is None

    with pytest.raises(ValidationError, match="Field required"):
        TaskResponse.model_validate({"id": 7, "course_id": 3})

    with pytest.raises(ValidationError, match="timezone"):
        TaskResponse(id=7, course_id=3, due_at=datetime(2027, 1, 10, 12, 0))
