# app.config.py

from dataclasses import dataclass
from pathlib import Path
import os

from dotenv import load_dotenv

load_dotenv()

def env(name: str, default: str) -> str:
    return os.getenv(f"C0NNECT_{name}", os.getenv(f"C0NNECT_{name}", default))

@dataclass(frozen=True)
class Settings:
    app_name: str = "C0NNECT Chat API"

    database_path: Path = Path(
        env("DATABASE_PATH", "data/c0nnect.db")
    )

    media_directory: Path = Path(
        env("MEDIA_DIRECTORY", "data/media")
    )

    secret_key: str = os.environ['C0NNECT_SECRET_KEY']

    token_ttl_seconds: int = int(
        env("TOKEN_TTL_SECONDS", "86400")
    )

    max_upload_bytes: int = int(
        env("MAX_UPLOAD_BYTES", str(20 * 1024 * 1024))
    )

    allowed_origins: tuple[str, ...] = tuple(
        origin.strip().rstrip("/")
        for origin in env("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip().rstrip("/")
    )

settings = Settings()