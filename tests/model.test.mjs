import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { canonical, digest } from '../src/integrity.mjs'
import { amount, checkedRecord, readInputs, receiptAgrees, receiptRatio, SAFE, SPACE, TRANSFER, transferLog } from '../src/model.mjs'
import { findSpaces, inspectTransaction } from '../src/sources.mjs'

const proof = JSON.parse(await readFile(new URL('../verification/studionet.json', import.meta.url)))
const tx = '0x' + 'a'.repeat(64)
const token = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
const recipient = '0x' + '3'.repeat(40)
const topic = address => '0x' + '0'.repeat(24) + address.slice(2)
const standard = {
  address: { hash: token }, index: 288,
  topics: [TRANSFER, topic(SAFE), topic(recipient), null],
  data: '0x' + BigInt(7800000000).toString(16).padStart(64, '0'),
}

test('large integer balances are displayed without loss of precision', () => {
  assert.equal(amount('46113000000000000000000', 18), '46,113')
  assert.equal(amount('93141250000', 6), '93,141.25')
  assert.equal(amount('1', 18), '0.000000000000000001')
  assert.equal(receiptRatio('93141250000', '372565000000'), 25)
  assert.equal(receiptRatio('1', '0'), null)
})
test('forms reject malformed hashes, NaN, and non-uint32 indices', () => {
  assert.deepEqual(readInputs(tx, '288', ''), [tx, 288, ''])
  assert.throws(() => readInputs(tx, '', ''), /log index/)
  assert.throws(() => readInputs(tx, '4294967296', ''), /log index/)
  assert.throws(() => readInputs('https://example.org', '2', ''), /transaction hash/)
  assert.throws(() => readInputs(tx, '2', '"><script>'), /Snapshot proposal ID/)
})
test('only supported outgoing Safe ERC-20 logs can be selected', () => {
  const found = transferLog(standard)
  assert.equal(found.amount_raw, '7800000000')
  assert.equal(found.recipient, recipient)
  assert.equal(transferLog({ ...standard, topics: [...standard.topics.slice(0, 3), topic(recipient)] }), null)
  assert.equal(transferLog({ ...standard, topics: [TRANSFER, topic(recipient), topic(SAFE)] }), null)
  assert.equal(transferLog({ ...standard, address: { hash: recipient } }), null)
  assert.equal(transferLog({ ...standard, data: '0x' + '0'.repeat(64) }), null)
})
test('receipts distinguish equal recipient and token transfers by exact log index', () => {
  const expected = { ...transferLog(standard), tx, block: 21229082 }
  assert.ok(receiptAgrees(expected, { ...expected }))
  assert.equal(receiptAgrees(expected, { ...expected, log_index: 289 }), false)
  assert.equal(receiptAgrees(expected, { ...expected, amount_raw: '7800000001' }), false)
})
test('canonical serialization matches the contract for Unicode', () => {
  assert.equal(canonical({z:'\u00e9',a:['\ud83d\udcc4',1]}), '{"a":["\\ud83d\\udcc4",1],"z":"\\u00e9"}')
})
test('signed record digests detect edited facts and unreviewed sources', async () => {
  const evidence = { transfer: { tx, safe: SAFE, chain_id: 1 } }
  const record = { schema: 'mandatewatch/1', id: 'b'.repeat(64), space: SPACE, verdict: 'INSUFFICIENT', evidence,
    evidence_sha256: await digest(evidence) }
  record.digest = await digest(record)
  assert.equal(await checkedRecord(record), record)
  await assert.rejects(checkedRecord({ ...record, verdict: 'COMPLIANT' }), /fingerprint/)
  await assert.rejects(checkedRecord({ ...record, evidence: { transfer: { ...evidence.transfer, chain_id: 2 } } }), /fingerprint/)
})
test('invalid inputs are rejected before network work', async () => {
  await assert.rejects(findSpaces('"} injection'), /DAO name/)
  await assert.rejects(inspectTransaction('invalid'), /transaction hash/)
})
test('every shipped finalized report preserves framework and evidence fingerprints', async () => {
  for (const record of proof.reports || []) await checkedRecord(record)
})
