import pytest

from app.modules.sources.chunking.text_chunker import chunk_text


def test_chunk_text_preserves_overlap() -> None:
    assert chunk_text("abcdefghij", size=6, overlap=2) == ["abcdef", "efghij", "ij"]


def test_chunk_text_rejects_invalid_overlap() -> None:
    with pytest.raises(ValueError):
        chunk_text("text", size=4, overlap=4)

