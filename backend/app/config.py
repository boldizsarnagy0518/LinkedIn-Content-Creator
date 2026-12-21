import os
import tempfile
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.database_config import database_errors

DEFAULT_CONTENTOPS_DB_PATH = Path(__file__).resolve().parents[1] / ".data" / "contentops.db"


DEVELOPMENT_DB = Path(__file__).resolve().parents[1] / ".workspaces" / "development.db"


class Settings(BaseSettings):
    app_env: Literal["development", "production"] = "development"
    frontend_origin: str = "http://localhost:3000"
    contentops_backup_keep: int = Field(default=14, ge=1, le=365)
    contentops_db_path: Path = DEVELOPMENT_DB
    contentops_database_url: str | None = None
    contentops_database_schema: str | None = None
    auth_mode: Literal["local", "supabase"] = "local"
    supabase_url: str | None = None
    supabase_jwt_audience: str = "authenticated"
    contentops_owner_user_id: str | None = None
    mcp_public_url: str | None = None
    mcp_oauth_client_id: str | None = None
    mcp_host: str = "127.0.0.1"
    mcp_port: int = Field(default=8001, ge=1, le=65535)

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        hide_input_in_errors=True,
    )

    @model_validator(mode="after")
    def validate_deployment(self) -> "Settings":
        if self.auth_mode == "local" and self.mcp_host not in {"127.0.0.1", "::1", "localhost"}:
            raise ValueError("Local MCP must listen on loopback.")
        if self.app_env == "production":
            if self.auth_mode != "supabase" or not self.contentops_database_url:
                raise ValueError("Production requires Supabase auth and CONTENTOPS_DATABASE_URL.")
            errors = database_errors(self.contentops_database_url, self.contentops_database_schema)
            if errors:
                raise ValueError(" ".join(errors))
            if self.supabase_jwt_audience != "authenticated":
                raise ValueError("Production web audience must be authenticated.")
            if not self.contentops_owner_user_id or not self.mcp_oauth_client_id:
                raise ValueError("Production requires CONTENTOPS_OWNER_USER_ID and MCP_OAUTH_CLIENT_ID.")
            for name in ("frontend_origin", "supabase_url", "mcp_public_url"):
                value = urlsplit(getattr(self, name) or "")
                if value.scheme != "https" or not value.hostname or value.username or value.query or value.fragment:
                    raise ValueError(f"Production requires a canonical HTTPS URL for {name}.")
                if name == "frontend_origin" and value.path not in ("", "/"):
                    raise ValueError("FRONTEND_ORIGIN must be an origin.")
                if name == "mcp_public_url" and value.path != "/mcp":
                    raise ValueError("MCP_PUBLIC_URL must end in /mcp without a trailing slash.")
        return self


def runtime_settings() -> Settings:
    # Only the launcher (or an explicitly configured deployment) selects real data.
    # A developer shell must not inherit a database path/URL from a personal .env.
    mode = os.environ.get("CONTENTOPS_WORKSPACE", "development")
    if mode == "personal":
        from dotenv import dotenv_values
        custom = os.getenv("CONTENTOPS_DB_PATH") or dotenv_values(".env").get("CONTENTOPS_DB_PATH")
        return Settings(contentops_db_path=custom or DEFAULT_CONTENTOPS_DB_PATH,
                        auth_mode="local", app_env="development", contentops_database_url="",
                        contentops_database_schema="", mcp_public_url="", mcp_host="127.0.0.1")
    if mode == "development" and os.environ.get("APP_ENV") == "production":
        return Settings()
    if mode == "development":
        path = DEVELOPMENT_DB
    elif mode in {"test", "demo"}:
        path = Path(os.environ["CONTENTOPS_DB_PATH"])
        if not path.is_absolute() or path.resolve().is_relative_to(DEFAULT_CONTENTOPS_DB_PATH.parent.resolve()):
            raise ValueError("An isolated absolute path outside .data is required.")
        if mode == "test" and not path.resolve().is_relative_to(Path(tempfile.gettempdir()).resolve()):
            raise ValueError("Tests require a temporary database.")
    else:
        raise ValueError("Unknown workspace.")
    return Settings(_env_file=None, contentops_db_path=path, app_env="development", auth_mode="local",
                    contentops_database_url="", contentops_database_schema="", mcp_public_url="",
                    mcp_host="127.0.0.1", supabase_url=None, contentops_owner_user_id=None)


settings = runtime_settings()
