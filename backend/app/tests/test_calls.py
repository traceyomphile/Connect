import time
from uuid import uuid4
from . import test_backend


class CallTests(test_backend.BackendTests):
    def pair(self):
        alice, bob = self.register('Alice'), self.register('Bobby')
        self.request('POST', '/connections/requests', 201, headers=alice, json={'username': 'Bobby'})
        self.request('PATCH', '/connections/requests/Alice', headers=bob, json={'action': 'accept'})
        return alice, bob

    def socket(self, headers):
        return self.client.websocket_connect('/ws?token=' + headers['Authorization'].split()[1])

    def send(self, socket, event_type, call_id, target='Bobby', **data):
        socket.send_json({'type': event_type, 'target': target, 'data': {'call_id': call_id, **data}})

    def history(self, headers, name):
        return self.request('GET', '/messages/direct/' + name, headers=headers)

    def test_offline_attempt_saved_and_unread(self):
        alice, bob = self.pair()
        call_id = str(uuid4())
        with self.socket(alice) as a:
            self.assertEqual(a.receive_json()['type'], 'connected')
            self.send(a, 'call_start', call_id, kind='audio')
            finished = a.receive_json()
            self.assertEqual(finished['type'], 'call_finished')
            self.assertEqual(finished['data']['reason'], 'offline')
            message = a.receive_json()['data']
            self.assertEqual(message['call']['status'], 'missed')
            self.assertEqual(message['call']['duration_seconds'], 0)
            self.assertTrue(message['call']['started_at'])
            self.send(a, 'call_end', call_id)
            a.send_json({'type': 'ping'})
            self.assertEqual(a.receive_json()['type'], 'pong')
            self.assertEqual(len(self.history(alice, 'Bobby')), 1)
            self.assertEqual(self.history(bob, 'Alice')[0]['id'], message['id'])
            self.assertEqual(self.request('GET', '/conversations', headers=bob)[0]['unread_missed_calls'], 1)
            with self.socket(bob) as b:
                self.assertEqual(b.receive_json()['type'], 'connected')
                self.assertEqual(a.receive_json()['type'], 'message_receipt')
            self.request('POST', '/messages/direct/Alice/seen', headers=bob)
            self.assertEqual(self.request('GET', '/conversations', headers=bob)[0]['unread_missed_calls'], 0)

    def test_connected_call_duration_and_single_record(self):
        alice, bob = self.pair()
        call_id = str(uuid4())
        with self.socket(alice) as a, self.socket(bob) as b:
            self.assertEqual(a.receive_json()['type'], 'connected')
            self.assertEqual(b.receive_json()['type'], 'connected')
            self.send(a, 'call_start', call_id, kind='video')
            self.assertEqual(a.receive_json()['type'], 'call_started')
            self.send(a, 'call_offer', call_id, sdp={'type':'offer','sdp':'test'})
            self.assertEqual(b.receive_json()['type'], 'call_offer')
            self.send(b, 'call_answer', call_id, target='Alice', sdp={'type':'answer','sdp':'test'})
            self.assertEqual(a.receive_json()['type'], 'call_answer')
            self.send(a, 'call_connected', call_id)
            self.send(b, 'call_connected', call_id, target='Alice')
            for ws in (a,b):
                ws.send_json({'type':'ping'})
                self.assertEqual(ws.receive_json()['type'], 'pong')
            time.sleep(1.1)
            self.send(a, 'call_end', call_id)
            self.assertEqual(a.receive_json()['type'], 'call_finished')
            self.assertEqual(b.receive_json()['type'], 'call_finished')
            received = b.receive_json()['data']
            sent = a.receive_json()['data']
            self.assertEqual(sent['id'], received['id'])
            self.assertEqual(sent['call']['status'], 'completed')
            self.assertGreaterEqual(sent['call']['duration_seconds'], 1)
            self.send(b, 'call_end', call_id, target='Alice')
            b.send_json({'type':'ping'})
            self.assertEqual(b.receive_json()['type'], 'pong')
            self.assertEqual(len(self.history(bob,'Alice')), 1)

    def test_timeout_and_unauthorised_signal(self):
        alice, bob = self.pair()
        carol = self.register('Carol')
        self.client.app.state.services.realtime.calls.ring_timeout = 0.5
        call_id = str(uuid4())
        with self.socket(alice) as a, self.socket(bob) as b, self.socket(carol) as c:
            for ws in (a,b,c): self.assertEqual(ws.receive_json()['type'], 'connected')
            self.send(a, 'call_start', call_id, kind='audio')
            self.assertEqual(a.receive_json()['type'], 'call_started')
            self.send(c, 'call_end', call_id)
            self.assertEqual(c.receive_json()['type'], 'call_error')
            self.send(a, 'call_offer', call_id, sdp={'type':'offer','sdp':'test'})
            self.assertEqual(b.receive_json()['type'], 'call_offer')
            self.assertEqual(a.receive_json()['data']['reason'], 'no_answer')
            self.assertEqual(b.receive_json()['type'], 'call_finished')
            self.assertEqual(b.receive_json()['data']['call']['status'], 'missed')
            self.assertEqual(a.receive_json()['type'], 'message')
            self.assertEqual(len(self.history(bob,'Alice')), 1)

    def test_decline_and_disconnect(self):
        alice, bob = self.pair()
        with self.socket(alice) as a:
            self.assertEqual(a.receive_json()['type'], 'connected')
            with self.socket(bob) as b:
                self.assertEqual(b.receive_json()['type'], 'connected')
                call_id = str(uuid4())
                self.send(a, 'call_start', call_id, kind='audio')
                self.assertEqual(a.receive_json()['type'], 'call_started')
                self.send(a, 'call_offer', call_id, sdp={'type':'offer','sdp':'test'})
                self.assertEqual(b.receive_json()['type'], 'call_offer')
                self.send(b, 'call_reject', call_id, target='Alice')
                self.assertEqual(a.receive_json()['data']['reason'], 'declined')
                self.assertEqual(b.receive_json()['type'], 'call_finished')
                self.assertEqual(b.receive_json()['data']['call']['status'], 'declined')
                self.assertEqual(a.receive_json()['type'], 'message')
                new_id = str(uuid4())
                self.send(a, 'call_start', new_id, kind='audio')
                self.assertEqual(a.receive_json()['type'], 'call_started')
                b.close()
                self.assertEqual(a.receive_json()['data']['reason'], 'disconnected')
                self.assertEqual(a.receive_json()['data']['call']['status'], 'missed')
        self.assertEqual(len(self.history(bob,'Alice')), 2)