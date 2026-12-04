import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createClient, isSuccessful } from 'genlayer-js'
import { studionet } from 'genlayer-js/chains'
import { TransactionHashVariant } from 'genlayer-js/types'
import proof from '../verification/risk.json' with { type: 'json' }
import { digest } from '../src/integrity.mjs'

const client = createClient({ chain: studionet })
let bytes = await client.getContractCode(proof.contract_address)
if (typeof bytes === 'string') bytes = bytes.startsWith('0x') ? Buffer.from(bytes.slice(2), 'hex') :
  bytes.startsWith('#') ? Buffer.from(bytes) : Buffer.from(bytes, 'base64')
const hash = value => createHash('sha256').update(value).digest('hex')
assert.equal(hash(bytes), proof.source_sha256)
assert.equal(hash(readFileSync(new URL('../contracts/mandate_watch.py', import.meta.url))), proof.source_sha256)
for (const expected of [proof.deployment, ...proof.cases]) {
  const receipt = await client.getTransaction({ hash: expected.hash })
  assert.equal(receipt.statusName, 'FINALIZED')
  assert.ok(isSuccessful(receipt))
  if (!expected.id) continue
  const data = await client.readContract({ address: proof.contract_address, functionName: 'get_risk', args: [expected.id],
    transactionHashVariant: TransactionHashVariant.LATEST_FINAL })
  const { id, ...body } = JSON.parse(data)
  assert.equal(id, expected.id)
  assert.equal(await digest(body), id)
  assert.deepEqual(body.decision.reasons, expected.reasons)
  console.log(expected.label, receipt.statusName, id)
}
