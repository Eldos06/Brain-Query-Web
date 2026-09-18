from uuid import UUID, uuid4

from fastapi import APIRouter, UploadFile, status

router = APIRouter()


@router.post("", status_code=status.HTTP_202_ACCEPTED)
async def upload_source(file: UploadFile) -> dict[str, UUID | str | None]:
    return {"id": uuid4(), "filename": file.filename, "status": "queued"}

