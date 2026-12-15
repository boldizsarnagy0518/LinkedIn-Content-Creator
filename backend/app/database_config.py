"""Shared offline checks for the production connection."""
from psycopg.conninfo import conninfo_to_dict


def database_errors(url: str, schema: str | None) -> list[str]:
    errors = []
    if schema != "contentops":
        errors.append("Set CONTENTOPS_DATABASE_SCHEMA=contentops explicitly for the private schema.")
    try:
        connection = conninfo_to_dict(url)
    except Exception:
        return [*errors, "CONTENTOPS_DATABASE_URL is not a valid PostgreSQL connection string."]
    if connection.get("sslmode") not in ("require", "verify-ca", "verify-full"):
        errors.append("Database connection must explicitly require TLS (sslmode).")
    if connection.get("options"):
        errors.append("Remove URL startup options. Select the private schema via CONTENTOPS_DATABASE_SCHEMA only.")
    return errors
