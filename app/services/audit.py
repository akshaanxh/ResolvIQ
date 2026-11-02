import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from app.core.config import get_settings

settings = get_settings()

def init_db() -> None:
    db_path = Path(settings.audit_db_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(settings.audit_db_path)
    con.execute(
        """CREATE TABLE IF NOT EXISTS query_audit (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            question TEXT NOT NULL,
            source_used TEXT NOT NULL,
            trace_json TEXT NOT NULL
        )"""
    )
    con.commit()
    con.close()

def write_audit(question: str, source_used: str, trace: list[str]) -> None:
    init_db()
    con = sqlite3.connect(settings.audit_db_path)
    con.execute(
        "INSERT INTO query_audit(created_at, question, source_used, trace_json) VALUES (?, ?, ?, ?)",
        (datetime.now(timezone.utc).isoformat(), question, source_used, json.dumps(trace)),
    )
    con.commit()
    con.close()

def get_recent_audits(limit: int = 50) -> list[dict]:
    init_db()
    con = sqlite3.connect(settings.audit_db_path)
    con.row_factory = sqlite3.Row
    cursor = con.cursor()
    cursor.execute(
        "SELECT id, created_at, question, source_used, trace_json FROM query_audit ORDER BY id DESC LIMIT ?",
        (limit,)
    )
    rows = cursor.fetchall()
    results = [
        {
            "id": r["id"],
            "created_at": r["created_at"],
            "question": r["question"],
            "source_used": r["source_used"],
            "trace": json.loads(r["trace_json"])
        }
        for r in rows
    ]
    con.close()
    return results
