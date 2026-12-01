# app.services.auth.py

from ..errors import AppError
from ..models import Credentials
from ..ports import PasswordHasher, TokenCodec, TransactionFactory
from ..utils.datetime import utc_now
from ..utils.auth import USERNAME_PATTERN, validate_password


class AuthService:
    def __init__(
        self,
        transactions: TransactionFactory,
        passwords: PasswordHasher,
        tokens: TokenCodec,
    ):
        self.transactions = transactions
        self.passwords = passwords
        self.tokens = tokens

    def register(self, body: Credentials):
        username = body.username.strip()
        if not USERNAME_PATTERN.fullmatch(username):
            raise AppError(status_code=422, detail='Username may contain letters, numbers, _, . and -')
        try:
            validate_password(body.password)
        except ValueError as error:
            raise AppError(status_code=422, detail=str(error))
        password_hash = self.passwords.hash(body.password)
        with self.transactions(write=True) as uow:
            if uow.users.by_username(username):
                raise AppError(status_code=409, detail='Username already exists')
            cursor = uow.users.create(username, password_hash, utc_now())
            user_id = cursor.lastrowid
        return {
            "access_token": self.tokens.create(user_id, username),
            "token_type": "bearer",
            "user": {
                "id": user_id,
                "username": username,
                "date_of_birth": None,
                "profile_media_id": None,
                "time_format": "12",
            },
        }

    def login(self, body: Credentials):
        with self.transactions() as uow:
            row = uow.users.credentials(body.username.strip())
        if row is None or not self.passwords.verify(body.password, row['password_hash']):
            raise AppError(status_code=401, detail='Invalid username or password')
        login_user = {key: row[key] for key in row.keys() if key != 'password_hash'}
        return {'access_token': self.tokens.create(row['id'], row['username']), 'token_type': 'bearer', 'user': login_user}

    def authenticate(self, token: str) -> dict:
        payload = self.tokens.decode(token)
        with self.transactions() as uow:
            user = uow.users.get(payload["sub"])
        if user is None:
            raise AppError(401, "User no longer exists")
        return user