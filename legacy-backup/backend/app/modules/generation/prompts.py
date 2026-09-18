def flashcard_prompt(*, language: str, card_count: int, card_type: str) -> str:
    return (
        f"Create {card_count} {card_type} flashcards in {language}. "
        "Each answer must teach one focused point and include a source reference when available."
    )

