# app.infrastructure.security.py

import base64
import binascii
import hashlib
import hmac
import json
import os
import time

from ..errors import AppError


class PBKDF2PasswordHasher:
    def hash(self, password: str) -> str:
        salt = os.urandom(16)
        iterations = 600_000
        digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations)
        return f"pbkdf2_sha256${iterations}${salt.hex()}${digest.hex()}"

    def verify(self, password: str, encoded: str) -> bool:
        try:
            algorithm, rounds, salt_hex, expected_hex = encoded.split("$", 3)
            if algorithm != "pbkdf2_sha256":
                return False
            actual = hashlib.pbkdf2_hmac(
                "sha256", password.encode(), bytes.fromhex(salt_hex), int(rounds)
            )
            return hmac.compare_digest(actual, bytes.fromhex(expected_hex))
        except (ValueError, TypeError, OverflowError):
            return False


def _b64encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode()


def _b64decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


class HMACTokenCodec:
    """Existing two-part signed token, not JWT."""

    def __init__(self, secret_key: str, ttl_seconds: int):
        self.key = secret_key.encode()
        self.ttl_seconds = ttl_seconds

    def create(self, user_id: int, username: str) -> str:
        payload = {"sub": user_id, "username": username,
                   "exp": int(time.time()) + self.ttl_seconds}
        body = _b64encode(json.dumps(payload, separators=(",", ":")).encode())
        signature = hmac.new(self.key, body.encode(), hashlib.sha256).digest()
        return f"{body}.{_b64encode(signature)}"

    def decode(self, token: str) -> dict:
        try:
            body, supplied = token.split(".", 1)
            expected = hmac.new(self.key, body.encode(), hashlib.sha256).digest()
            if not hmac.compare_digest(expected, _b64decode(supplied)):
                raise ValueError
            payload = json.loads(_b64decode(body))
            if not isinstance(payload, dict) or type(payload["sub"]) is not int:
                raise ValueError
            if payload["sub"] <= 0 or not isinstance(payload["username"], str):
                raise ValueError
            if int(payload["exp"]) <= int(time.time()):
                raise ValueError
            return payload
        except (ValueError, KeyError, TypeError, OverflowError, binascii.Error):
            raise AppError(401, "Invalid or expired token") from None