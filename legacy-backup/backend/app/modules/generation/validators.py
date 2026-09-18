def validate_card(question: str, answer: str) -> None:
    if not question.strip() or not answer.strip():
        raise ValueError("Generated cards require both a question and an answer")
    if len(answer) > 1000:
        raise ValueError("Generated answer is too long")

