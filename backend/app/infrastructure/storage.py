# app.infrastructure.storage.py

import secrets
from pathlib import Path

from ..errors import AppError

class LocalMediaStorage:
    def __init__(self, directory: Path):
        self.directory = directory

    def save(self, filename: str, data: bytes) -> str:
        stored_name = f"{secrets.token_hex(16)}_{filename}"
        self.directory.mkdir(parents=True, exist_ok=True)
        (self.directory / stored_name).write_bytes(data)
        return stored_name

    def delete(self, stored_name: str) -> None:
        (self.directory / stored_name).unlink(missing_ok=True)

    def local_path(self, stored_name: str) -> Path:
        path = self.directory / stored_name
        if not path.is_file():
            raise AppError(404, "Media file not found")
        return path