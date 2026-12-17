from sqlite3 import Connection
from threading import Lock

from sqlalchemy import create_engine, event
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
                        Base.metadata.create_all(self.engine)
                        self._initialized = True
        except SQLAlchemyError:
            return False
        return True
