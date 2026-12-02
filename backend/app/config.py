
from dataclasses import dataclass
from pathlib import Path
import os

from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")


def env(name: str, default: str) -> str:
    return os.getenv(f"C0NNECT_{name}", default)


def required_env(name: str) -> str:
    key = f"C0NNECT_{name}"
    value = os.getenv(key)

    if not value or not value.strip():
        raise RuntimeError(
            f"Missing required environment variable: {key}. "
            f"Configure it in {BASE_DIR / '.env'}"
        )

    return value


@dataclass(frozen=True)
class Settings:
    app_name: str = "C0NNECT Chat API"

    database_path: Path = BASE_DIR / env(
        "DATABASE_PATH", "data/c0nnect.db"
    )

    media_directory: Path = BASE_DIR / env(
        "MEDIA_DIRECTORY", "data/media"
    )

    secret_key: str = required_env("SECRET_KEY")

    token_ttl_seconds: int = int(
        env("TOKEN_TTL_SECONDS", "86400")
    )

    max_upload_bytes: int = int(
        env("MAX_UPLOAD_BYTES", str(20 * 1024 * 1024))
    )

    allowed_origins: str = env(
        "ALLOWED_ORIGINS", "http://localhost:5173"
    )


settings = Settings()
