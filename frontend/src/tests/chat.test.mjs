import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'

// Compile pure TS helpers without requiring a browser or React renderer.
const source = readFileSync(new URL('../src/utils/chat.ts', import.meta.url), 'utf8')
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const { chatKey, directTarget, groupTarget, belongsToChat, mergeMessages, applyReceipt } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`)
const direct = directTarget({ id: 2, username: 'bob', online: true })
const group = groupTarget({ id: 3, name: 'Team', description: '', creator_id: 1, profile_media_id: null, member_count: 2, role: 'admin' })
const message = (id, delivery_status = 'sent', overrides = {}) => ({ id, sender: 'alice', recipient: 'bob', group_id: null, delivery_status, ...overrides })

test('chat identities distinguish groups from direct chats', () => {
  assert.equal(chatKey(direct), 'direct:2'); assert.equal(chatKey(group), 'group:3')
})
test('messages match only their conversation', () => {
  assert.equal(belongsToChat(message(1), direct), true)
  assert.equal(belongsToChat(message(1), group), false)
  assert.equal(belongsToChat(message(2, 'sent', { group_id: 3 }), group), true)
})
test('history and socket messages merge without duplicates or receipt regressions', () => {
  const merged = mergeMessages([message(3, 'seen'), message(1)], [message(3, 'sent'), message(2)])
  assert.deepEqual(merged.map(m => m.id), [1, 2, 3]); assert.equal(merged[2].delivery_status, 'seen')
})
test('receipts advance only outgoing messages to the matching peer', () => {
  const input = [message(1), message(2, 'seen'), message(3), message(4, 'sent', { recipient: 'charlie' }), message(0, 'sent', { group_id: 3 })]
  const output = applyReceipt(input, { peer: 'bob', up_to_id: 2, status: 'delivered' }, 'alice')
  assert.deepEqual(output.map(m => m.delivery_status), ['delivered', 'seen', 'sent', 'sent', 'sent'])
  assert.equal(input[0].delivery_status, 'sent')
})