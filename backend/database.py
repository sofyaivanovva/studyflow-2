from sqlite3 import Connection

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.pool import ConnectionPoolEntry

from backend.config import DATABASE_URL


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


engine = create_sqlite_engine(DATABASE_URL)
