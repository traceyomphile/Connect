# app.tests.test_backend.py

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from ..config import settings
from ..main import create_app
from ..persistence.unit_of_work import transaction


class BackendTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        path = Path(self.temp.name)
        # The settings instance is frozen; patch module references instead.
        from dataclasses import replace
        isolated = replace(settings, database_path=path / 'test.db',
                           media_directory=path / 'media', secret_key='test-secret')
        for module in ('main', 'container', 'persistence.connection', 'api.routes.media'):
            patcher = patch(f'{__package__.rsplit(".", 1)[0]}.{module}.settings', isolated)
            patcher.start()
            self.addCleanup(patcher.stop)
        self.client = TestClient(create_app())
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)

    def request(self, method, path, status=200, **kwargs):
        response = self.client.request(method, '/api' + path, **kwargs)
        self.assertEqual(response.status_code, status, response.text)
        return response.json() if response.content and response.headers.get('content-type', '').startswith('application/json') else response

    def register(self, username):
        result = self.request('POST', '/auth/register', 201, json={'username': username, 'password': 'Strong1!'})
        return {'Authorization': 'Bearer ' + result['access_token']}

    def test_chat_workflow(self):
        self.request('GET', '/health')
        self.request('GET', '/auth/me', 401)
        alice, bob, carol = (self.register(n) for n in ('Alice', 'Bobby', 'Carol'))
        self.request('POST', '/auth/register', 409, json={'username':'alice','password':'Strong1!'})
        self.request('POST', '/auth/login', json={'username':'Alice','password':'Strong1!'})
        self.assertEqual(self.request('GET', '/auth/me', headers=alice)['username'], 'Alice')
        self.request('GET', '/users', headers=alice)
        self.request('GET', '/users/', headers=alice)
        self.request('PATCH', '/users/me', headers=alice, json={'time_format':'24'})
        self.request('POST', '/messages/direct', 403, headers=alice, json={'recipient':'Bobby','content':'hi'})
        self.request('POST', '/connections/requests', 201, headers=alice, json={'username':'Bobby'})
        self.request('GET', '/connections/requests', headers=bob)
        self.request('PATCH', '/connections/requests/Alice', headers=bob, json={'action':'accept'})
        msg = self.request('POST', '/messages/direct', 201, headers=alice, json={'recipient':'Bobby','content':'hi'})
        self.assertEqual(msg['delivery_status'], 'sent')
        self.request('GET', '/conversations', headers=alice)
        self.request('GET', '/messages/direct/Alice', headers=bob)
        with self.client.websocket_connect('/ws?token=' + bob['Authorization'].split()[1]) as ws:
            self.assertEqual(ws.receive_json()['type'], 'connected')
            ws.send_json({'type':'ping'})
            self.assertEqual(ws.receive_json()['type'], 'pong')
            ws.send_json({'type':'call_offer','target':'Carol','data':{}})
            self.assertEqual(ws.receive_json()['type'], 'error')
            msg = self.request('POST', '/messages/direct', 201, headers=alice, json={'recipient':'Bobby','content':'online'})
            self.assertEqual(ws.receive_json()['type'], 'message')
            self.assertEqual(msg['delivery_status'], 'delivered')
        self.request('POST', '/messages/direct/Alice/seen', headers=bob)
        group = self.request('POST', '/groups', 201, headers=alice, json={'name':'Friends','members':['Bobby']})
        base = f"/groups/{group['id']}"
        self.request('GET', '/groups', headers=bob)
        self.request('PATCH', base, 403, headers=bob, json={'name':'Nope'})
        self.request('PATCH', base, headers=alice, json={'description':'test'})
        self.request('GET', base+'/members', headers=alice)
        self.request('POST', base+'/messages', 201, headers=bob, json={'content':'group hello'})
        self.request('GET', base+'/messages', headers=alice)
        self.request('POST', base+'/members', 201, headers=alice, json={'username':'Carol'})
        self.request('PATCH', base+'/members/Carol/admin', headers=alice, json={'is_admin':True})
        self.request('DELETE', base+'/members/Carol', headers=alice)
        self.request('DELETE', base+'/members/me', 204, headers=bob)
        self.request('POST', base+'/members', 201, headers=alice, json={'username':'Bobby'})
        media = self.request('POST','/media',201, headers=alice, files={'file':('test.png',b'example','image/png')})
        media_path = f"/media/{media['id']}"
        self.request('GET', media_path, 403, headers=carol)
        self.request('PATCH', '/users/me', headers=alice, json={'profile_media_id':media['id']})
        self.assertEqual(self.request('GET',media_path,headers=carol).content,b'example')
        self.request('POST','/users/me/password',204, headers=alice,json={'current_password':'Strong1!','new_password':'Changed1!'})
        self.request('DELETE','/users/me',204, headers=alice,json={'current_password':'Changed1!','confirmation':'DELETE'})
        self.request('GET','/auth/me',401,headers=alice)
        self.assertEqual(self.request('GET','/groups',headers=bob)[0]['role'],'admin')
        self.request('GET', media_path, 404, headers=bob)

    def test_transaction_rolls_back(self):
        with self.assertRaises(RuntimeError):
            with transaction(write=True) as uow:
                uow.users.create('rollback', 'hash', 'now')
                raise RuntimeError('abort')
        with transaction() as uow:
            self.assertIsNone(uow.users.by_username('rollback'))


if __name__ == '__main__':
    unittest.main()