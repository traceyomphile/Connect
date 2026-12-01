# app.api.routes.media.py

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import FileResponse
from starlette.concurrency import run_in_threadpool

from ...config import settings
from ...services.media import MediaService
from ..dependencies import get_current_user, get_media_service

router = APIRouter(tags=["media"])

@router.post('/media', status_code=201)
async def upload_media(
    file: UploadFile = File(...),
    user = Depends(get_current_user),
    service: MediaService = Depends(get_media_service),
):
    data = await file.read(settings.max_upload_bytes + 1)
    return await run_in_threadpool(service.upload_media, file.filename or 'file', file.content_type, data, user)


@router.get('/media/{media_id}')
def download_media(
    media_id: int,
    user = Depends(get_current_user),
    service: MediaService = Depends(get_media_service),
):
    row, path = service.download_media(media_id, user)
    return FileResponse(path, media_type=row['content_type'], filename=row['filename'])