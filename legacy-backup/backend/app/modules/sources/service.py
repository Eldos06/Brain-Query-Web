from pathlib import Path


def extractor_for(filename: str) -> str:
    suffix = Path(filename).suffix.lower()
    return {".pdf": "pdf", ".png": "image", ".jpg": "image", ".jpeg": "image"}.get(suffix, "plain_text")

