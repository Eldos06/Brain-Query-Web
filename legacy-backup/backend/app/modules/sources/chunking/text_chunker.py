def chunk_text(text: str, *, size: int = 1500, overlap: int = 150) -> list[str]:
    if overlap >= size:
        raise ValueError("overlap must be smaller than size")
    step = size - overlap
    return [text[start : start + size] for start in range(0, len(text), step)]
