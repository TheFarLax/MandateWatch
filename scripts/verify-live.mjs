import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { createClient, isSuccessful } from 'genlayer-js'
import { studionet } from 'genlayer-js/chains'
import { TransactionHashVariant } from 'genlayer-js/types'
import { checkedRecord, receiptAgrees } from '../src/model.mjs'
import { inspectTransaction, fetchProposal, payloadDigest, hashSource, ipfsLink } from '../src/sources.mjs'

const proof = JSON.parse(await readFile(new URL('../verification/studionet.json', import.meta.url)))
const client = createClient({ chain: studionet })
const address = proof.contract_address
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
let code = await client.getContractCode(address)
if (typeof code === 'string') {
  code = code.startsWith('0x') ? Buffer.from(code.slice(2), 'hex')
    : code.startsWith('#') ? Buffer.from(code) : Buffer.from(code, 'base64')
}
assert.equal(hash(code), proof.source_sha256)
const legacy = await fetch('https://raw.githubusercontent.com/TheFarLax/MandateWatch/ce26cc38c448b855f8d1af6d8e522d91e468007f/contracts/mandate_watch.py', { signal: AbortSignal.timeout(15000) })
assert.ok(legacy.ok, 'Archived original contract source unavailable')
assert.equal(hash(Buffer.from(await legacy.arrayBuffer())), proof.source_sha256)
async function read(id) {
  return JSON.parse(await client.readContract({
    address, functionName: 'get_report', args: [id], transactionHashVariant: TransactionHashVariant.LATEST_FINAL,
  }))
}
for (const old of proof.reports) {
  await checkedRecord(old)
  const live = await checkedRecord(await read(old.id))
  assert.equal(old.digest, live.digest)
  const {transfer, proposal, payload} = live.evidence
  const actual = await inspectTransaction(transfer.tx)
  assert.ok(actual.some(row => receiptAgrees(transfer, row)), 'Ethereum log does not match ' + live.id)
  if (proposal?.cid) {
    const source = await fetchProposal(proposal.id)
    assert.equal(source.ipfs, proposal.cid)
    assert.equal(await hashSource(new TextEncoder().encode(source.body)), proposal.body_sha256)
    const res = await fetch(ipfsLink(proposal.cid), { signal: AbortSignal.timeout(15000) })
    assert.ok(res.ok, 'Snapshot IPFS gateway is unavailable')
    assert.equal(await hashSource(await res.arrayBuffer()), proposal.content_sha256)
  }
  if (payload) assert.equal(await payloadDigest(payload.url), payload.sha256)
  console.log(live.verdict, live.evidence.transfer.log_index, live.id)
}
for (const tx of proof.transactions) {
  const receipt = await client.getTransaction({hash:tx.hash})
  assert.equal(receipt.statusName, 'FINALIZED')
  assert.ok(isSuccessful(receipt))
  assert.equal((receipt.to_address || receipt.recipient).toLowerCase(), address.toLowerCase())
  console.log('FINALIZED', tx.label, tx.hash)
}
