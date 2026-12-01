# app.utils.auth.py

import re

USERNAME_PATTERN = re.compile(r"^[A-Za-z0-9_.-]{3,30}$")

def validate_password(password: str) -> None:
    failures = []
    if len(password) < 8:
        failures.append("at least 8 characters")
    if not re.search(r"[A-Z]", password):
        failures.append("an uppercase letter")
    if not re.search(r"[a-z]", password):
        failures.append("a lowercase letter")
    if not re.search(r"\d", password):
        failures.append("a number")
    if not re.search(r"[^A-Za-z0-9]", password):
        failures.append("a special character")
    if failures:
        raise ValueError("Password needs " + ", ".join(failures) + ".")