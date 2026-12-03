
import sqlite3
from sqlalchemy import text

from backend.app.core.database import engine

SQLITE_DB = "labguard.db"

TABLES = [
    "laboratories",
    "equipment",
    "chemicals",
    "inspections",
    "ai_usage",
]

# Columns shared by local SQLite and production PostgreSQL.
COLUMNS = {
    "laboratories": [
        "id", "name", "lab_type", "location", "description", "created_at"
    ],
    "equipment": [
        "id", "name", "category", "serial_number", "status",
        "description", "laboratory_id", "created_at"
    ],
    "chemicals": [
        "id", "name", "category", "quantity", "unit",
        "storage_location", "hazard_level", "expiry_date",
        "description", "laboratory_id", "created_at"
    ],
    "inspections": [
        "id", "inspection_type", "input_description", "status",
        "ai_assessment", "verification_result", "verification_status",
        "models_used", "laboratory_id", "created_at"
    ],
    "ai_usage": [
        "id", "inspection_id", "provider", "model_name",
        "prompt_tokens", "completion_tokens", "total_tokens",
        "estimated_cost_usd", "call_status", "error_type", "created_at"
    ],
}


def migrate():
    source = sqlite3.connect(SQLITE_DB)
    source.row_factory = sqlite3.Row

    try:
        with engine.begin() as target:
            # Safety check: do not insert into non-empty tables.
            for table in TABLES:
                count = target.execute(
                    text(f'SELECT COUNT(*) FROM "{table}"')
                ).scalar()

                if count != 0:
                    raise RuntimeError(
                        f"Production table {table} is not empty. "
                        "Migration stopped."
                    )

            total = 0

            for table in TABLES:
                columns = COLUMNS[table]
                column_sql = ", ".join(f'"{c}"' for c in columns)
                placeholders = ", ".join(f":{c}" for c in columns)

                rows = source.execute(
                    f'SELECT {column_sql} FROM "{table}"'
                ).fetchall()

                if rows:
                    statement = text(
                        f'INSERT INTO "{table}" ({column_sql}) '
                        f'VALUES ({placeholders})'
                    )
                    target.execute(
                        statement,
                        [dict(row) for row in rows]
                    )

                print(f"{table}: migrated {len(rows)} records")
                total += len(rows)

            # Reset PostgreSQL ID sequences after preserving source IDs.
            for table in TABLES:
                target.execute(
                    text("""
                        SELECT setval(
                            pg_get_serial_sequence(:table_name, 'id'),
                            COALESCE((SELECT MAX(id) FROM """ + table + """), 1),
                            EXISTS (SELECT 1 FROM """ + table + """)
                        )
                    """),
                    {"table_name": table}
                )

            print(f"\nMigration successful! Total records: {total}")

    finally:
        source.close()


if __name__ == "__main__":
    migrate()
