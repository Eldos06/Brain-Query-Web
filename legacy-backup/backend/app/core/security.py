from hashlib import sha256


def fingerprint_token(token: str) -> str:
    """Return a non-reversible identifier suitable for logs and revocation lists."""
    return sha256(token.encode("utf-8")).hexdigest()

