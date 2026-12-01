# app.services.users.py

import asyncio
from datetime import date

from ..errors import AppError
from ..models import AccountDelete, AccountUpdate, PasswordUpdate
from ..ports import MediaStorage, PasswordHasher, PresenceReader, SessionCloser, TokenCodec, TransactionFactory
from ..utils.auth import USERNAME_PATTERN, validate_password


class UserService:
    def __init__(
        self,
        transactions: TransactionFactory,
        passwords: PasswordHasher,
        tokens: TokenCodec,
        presence: PresenceReader,
        sessions: SessionCloser,
        storage: MediaStorage,
    ):
        self.transactions = transactions
        self.passwords = passwords
        self.tokens = tokens
        self.presence = presence
        self.sessions = sessions
        self.storage = storage

    def users(self, search: str, user: dict):
        with self.transactions() as uow:
            rows = uow.users.search(user['id'], search)
        return [{**dict(row), 'online': self.presence.is_online(row['id'])} for row in rows]

    def update_account(self, body: AccountUpdate, user: dict):
        fields = body.model_fields_set
        if not fields:
            raise AppError(status_code=422, detail='No account changes were supplied')
        with self.transactions(write=True) as uow:
            current = uow.users.get(user['id'])
            if current is None:
                raise AppError(401, 'User no longer exists')
            account = uow.users.password(user['id'])
            updates = {}
            if 'username' in fields:
                username = (body.username or '').strip()
                if not USERNAME_PATTERN.fullmatch(username):
                    raise AppError(status_code=422, detail='Username may contain letters, numbers, _, . and -')
                if username != current['username']:
                    if account is None or not body.current_password or not self.passwords.verify(body.current_password, account['password_hash']):
                        raise AppError(status_code=403, detail='Current password is required to change your username')
                    if uow.users.username_taken(username, user['id']):
                        raise AppError(status_code=409, detail='Username already exists')
                    updates['username'] = username
            if 'date_of_birth' in fields:
                if body.date_of_birth and body.date_of_birth > date.today():
                    raise AppError(status_code=422, detail='Date of birth cannot be in the future')
                updates['date_of_birth'] = body.date_of_birth.isoformat() if body.date_of_birth else None
            if 'time_format' in fields:
                if body.time_format is None:
                    raise AppError(status_code=422, detail='Time format must be 12 or 24')
                updates['time_format'] = body.time_format
            if 'profile_media_id' in fields:
                if body.profile_media_id is not None:
                    media = uow.media.owned_type(body.profile_media_id, user['id'])
                    if media is None:
                        raise AppError(status_code=404, detail='Uploaded profile picture not found')
                    if not media['content_type'].startswith('image/'):
                        raise AppError(status_code=422, detail='Profile picture must be an image')
                updates['profile_media_id'] = body.profile_media_id
            if updates:
                uow.users.update_fields(updates, user['id'])
            updated = dict(uow.users.get(user['id']))
        token = self.tokens.create(updated['id'], updated['username'])
        return {'access_token': token, 'token_type': 'bearer', 'user': updated}

    def change_password(self, body: PasswordUpdate, user: dict):
        with self.transactions(write=True) as uow:
            account = uow.users.password(user['id'])
            if account is None or not self.passwords.verify(body.current_password, account['password_hash']):
                raise AppError(status_code=403, detail='Current password is incorrect')
            try:
                validate_password(body.new_password)
            except ValueError as error:
                raise AppError(status_code=422, detail=str(error))
            uow.users.update_password(self.passwords.hash(body.new_password), user['id'])

    def _delete_account_data(self, body: AccountDelete, user: dict) -> list[str]:
        with self.transactions(write=True) as uow:
            account = uow.users.password(user['id'])
            if account is None or not self.passwords.verify(body.current_password, account['password_hash']):
                raise AppError(status_code=403, detail='Current password is incorrect')
            owned_media = uow.media.list_owned(user['id'])
            media_ids = [row['id'] for row in owned_media]
            stored_names = [row['stored_name'] for row in owned_media]
            # Preserve shared groups by promoting an active successor.
            owned_groups = uow.groups.owned(user['id'])
            for group in owned_groups:
                successor = uow.groups.successor(group['id'], user['id'])
                if successor:
                    uow.groups.transfer(successor['user_id'], group['id'])
                    uow.groups.promote(group['id'], successor['user_id'])
                else:
                    uow.groups.delete(group['id'])
            if media_ids:
                uow.users.clear_profiles(media_ids)
                uow.groups.clear_profiles(media_ids)
                uow.messages.delete_empty_media(media_ids)
                uow.messages.clear_media(media_ids)
            uow.messages.delete_for_user(user['id'])
            uow.media.delete_owned(user['id'])
            uow.users.delete(user['id'])
        return stored_names

    def _delete_files(self, stored_names: list[str]) -> None:
        for stored_name in stored_names:
            try:
                self.storage.delete(stored_name)
            except OSError:
                pass

    async def delete_account(self, body: AccountDelete, user: dict):
        stored_names = await asyncio.to_thread(self._delete_account_data, body, user)
        await self.sessions.close_user(user['id'], code=1000)
        await asyncio.to_thread(self._delete_files, stored_names)