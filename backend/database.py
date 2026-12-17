from sqlite3 import Connection
from threading import Lock

from sqlalchemy import create_engine, event, inspect
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.pool import ConnectionPoolEntry

from backend.models import Base


def _enable_foreign_keys(connection: Connection, _: ConnectionPoolEntry) -> None:
    autocommit = getattr(connection, "autocommit", None)
    if autocommit is not None:
        connection.autocommit = True
    try:
        connection.execute("PRAGMA foreign_keys=ON").close()
    finally:
        if autocommit is not None:
            connection.autocommit = autocommit


def create_sqlite_engine(database_url: str) -> Engine:
    engine = create_engine(database_url)
    event.listen(engine, "connect", _enable_foreign_keys)
    return engine


def _initialize_schema(engine: Engine) -> None:
    with engine.begin() as connection:
        connection.exec_driver_sql("BEGIN IMMEDIATE")
        Base.metadata.create_all(connection)
        schema = inspect(connection)
        task_columns = {column["name"] for column in schema.get_columns("tasks")}
        if "title" not in task_columns:
            connection.exec_driver_sql(
                "ALTER TABLE tasks ADD COLUMN title VARCHAR(200) NOT NULL "
                "DEFAULT 'Учебная задача' CHECK (length(title) BETWEEN 1 AND 200)"
            )
            connection.exec_driver_sql("UPDATE tasks SET title = 'Задача #' || id")
        if "status" not in task_columns:
            connection.exec_driver_sql(
                "ALTER TABLE tasks ADD COLUMN status VARCHAR(11) NOT NULL DEFAULT 'todo' "
                "CHECK (status IN ('todo', 'in_progress', 'done'))"
            )
        if "name" not in {column["name"] for column in schema.get_columns("courses")}:
            connection.exec_driver_sql(
                "ALTER TABLE courses ADD COLUMN name VARCHAR(100) NOT NULL "
                "DEFAULT 'Дисциплина' CHECK (length(name) BETWEEN 1 AND 100)"
            )
            connection.exec_driver_sql("UPDATE courses SET name = 'Дисциплина #' || id")


class DatabaseReadiness:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine
        self._initialized = False
        self._lock = Lock()

    def check(self) -> bool:
        """Проверяет доступ к SQLite и повторяет инициализацию после сбоя при запуске."""
        try:
            with self.engine.connect() as connection:
                connection.exec_driver_sql("SELECT 1")
            if not self._initialized:
                with self._lock:
                    if not self._initialized:
                        _initialize_schema(self.engine)
                        self._initialized = True
        except SQLAlchemyError:
            return False
        return True
