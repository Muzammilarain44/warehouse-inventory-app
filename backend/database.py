"""SQLite database helpers for the Warehouse Asset & Inventory System."""
import os
import sqlite3
from contextlib import contextmanager

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_PATH = os.environ.get(
    "WAREHOUSE_DB_PATH", os.path.join(BASE_DIR, "warehouse.db")
)


def get_connection():
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@contextmanager
def db_cursor(commit=False):
    conn = get_connection()
    try:
        cur = conn.cursor()
        yield cur
        if commit:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    """Create the assets table if it does not already exist."""
    os.makedirs(os.path.dirname(DATABASE_PATH) or ".", exist_ok=True)
    with db_cursor(commit=True) as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS assets (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                asset_id    TEXT NOT NULL UNIQUE COLLATE NOCASE,
                category    TEXT NOT NULL,
                image_path  TEXT,
                created_at  TEXT NOT NULL,
                updated_at  TEXT NOT NULL
            )
            """
        )
        cur.execute(
            "CREATE INDEX IF NOT EXISTS idx_assets_category ON assets(category)"
        )
        cur.execute(
            "CREATE INDEX IF NOT EXISTS idx_assets_created_at ON assets(created_at)"
        )
