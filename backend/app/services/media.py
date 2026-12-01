# app.services.media.py

from pathlib import Path
import re

from ..errors import AppError
from ..ports import MediaStorage, TransactionFactory
from ..utils.datetime import utc_now


class MediaService:
    def __init__(
        self,
        transactions: TransactionFactory,
        storage: MediaStorage,
        max_upload_bytes: int,
    ):
        self.transactions = transactions
        self.storage = storage
        self.max_upload_bytes = max_upload_bytes

    def upload_media(self, filename: str, content_type: str | None, data: bytes, user: dict):
        if len(data) > self.max_upload_bytes:
            raise AppError(status_code=413, detail="File is too large")
        safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", Path(filename or "file").name)
        stored_name = self.storage.save(safe_name, data)
        try:
            with self.transactions(write=True) as uow:
                cursor = uow.media.insert(user["id"], safe_name, stored_name, content_type or "application/octet-stream", len(data), utc_now())
        except Exception:
            try:
                self.storage.delete(stored_name)
            except OSError:
                pass
            raise
        return {"id": cursor.lastrowid, "filename": safe_name, "content_type": content_type, "size": len(data)}

    def download_media(self, media_id: int, user: dict):
        with self.transactions() as uow:
            row = uow.media.get(media_id)
            if row is None:
                raise AppError(status_code=404, detail='Media not found')
            allowed = row['uploader_id'] == user['id'] or uow.media.accessible_message(media_id, user['id'])
            if not allowed:
                allowed = uow.media.accessible_group(user['id'], media_id)
            if not allowed:
                allowed = uow.media.public_profile(media_id)
        if not allowed:
            raise AppError(status_code=403, detail='You do not have access to this file')
        return row, self.storage.local_path(row["stored_name"])