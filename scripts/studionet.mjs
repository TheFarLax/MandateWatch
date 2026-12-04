import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient, isSuccessful } from 'genlayer-js'
import { studionet } from 'genlayer-js/chains'
import { TransactionHashVariant } from 'genlayer-js/types'
import { getAddress } from 'viem'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'

process.on('uncaughtException', error => {
  const receipt = error?.cause?.data?.receipt
  const details = receipt?.result ? Buffer.from(receipt.result, 'base64').toString('utf8').replace(/\p{C}/gu, '') : ''
  console.error((error.shortMessage || error.message || 'Contract request failed').slice(0, 290), details.slice(0, 290))
  process.exitCode = 1
})
const [directory, action, key, screenArgs] = process.argv.slice(2)
assert.ok(directory && ['deploy', 'review', 'challenge', 'risk'].includes(action),
  'Usage: node --use-env-proxy scripts/studionet.mjs PRIVATE_DIR deploy|review|challenge|risk [case-id] [risk-args-json]')
const rpcURL = 'https://studio.genlayer.com/api'
const explorer = 'https://explorer-studio.genlayer.com'
const safe = '0x10a19e7ee7d7f8a52822f6817de8ea18204f2e4f'
const root = resolve(directory)
const source = readFileSync(new URL('../contracts/mandate_watch.py', import.meta.url))
const sha = input => createHash('sha256').update(input).digest('hex')
const sourceSha = sha(source)
const cases = JSON.parse(readFileSync(new URL('../src/cases.json', import.meta.url)))
const sample = cases.find(item => item.id === key)
mkdirSync(root, { recursive: true, mode: 0o700 })
const file = resolve(root, 'studionet.json')
const deployProof = existsSync(file) ? JSON.parse(readFileSync(file)) : { chain_id: 61999, network: 'Studionet', source_sha256: sourceSha }
assert.equal(deployProof.source_sha256, sourceSha, 'Use a new private deployment directory for updated contract source.')

let rpcID = 0
async function rpc(method, params = []) {
  const response = await fetch(rpcURL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcID, method, params }),
    signal: AbortSignal.timeout(24000),
  })
  const value = await response.json()
  if (!response.ok || value.error) throw new Error(value.error?.message || 'RPC ' + response.status)
  return value.result
}

const label = action === 'deploy' ? 'deployment' : action + '-' + key
if (action === 'review' || action === 'challenge') assert.ok(sample, 'Unknown case')
const keyPath = resolve(root, label + '.private.json')
if (!existsSync(keyPath)) {
  writeFileSync(keyPath, JSON.stringify({ key: generatePrivateKey() }), { mode: 0o600, flag: 'wx' })
}
const account = privateKeyToAccount(JSON.parse(readFileSync(keyPath)).key)
const client = createClient({ chain: studionet, account })
const statePath = resolve(root, label + '.json')
let state = existsSync(statePath) ? JSON.parse(readFileSync(statePath)) : { label, author: account.address.toLowerCase() }

function save(path, value) {
  writeFileSync(path + '.tmp', JSON.stringify(value, null, 2) + '\n', { mode: 0o600 })
  renameSync(path + '.tmp', path)
}

assert.equal(Number(BigInt(await rpc('eth_chainId'))), 61999)
if (state.hash && process.argv.includes('--retry-terminal')) {
  const receipt = await client.getTransaction({ hash: state.hash })
  const status = receipt.statusName || receipt.status
  const terminal = ['UNDETERMINED', 'CANCELED'].includes(status) || (status === 'FINALIZED' && !isSuccessful(receipt))
  assert.ok(terminal, 'The existing transaction may still produce a record. Resume it without --retry-terminal.')
  save(resolve(root, label + '-' + state.hash + '.failed.json'), state)
  state = { label, author: account.address.toLowerCase(), parent: state.parent }
  save(statePath, state)
}
if (!state.hash && BigInt(await rpc('eth_getBalance', [account.address, 'latest'])) < 2n * 10n ** 18n) {
  await rpc('sim_fundAccount', [account.address, '0x' + (20n * 10n ** 18n).toString(16)])
}
const policy = await client.getCurrentFeePolicy()
const budget = {
  leaderTimeunitsAllocation: 150n, validatorTimeunitsAllocation: 300n,
  executionBudgetPerRound: policy.executionBudgetFloor * 12n, totalMessageFees: 0n, rotations: [1n],
}
const fees = ({ distribution, feeValue }) => ({ distribution, feeValue })

async function transact(submit) {
  if (!state.hash) {
    state.hash = await submit()
    state.status = 'SUBMITTED'
    state.explorer_url = explorer + '/tx/' + state.hash
    save(statePath, state)
    console.log(label, state.status, state.hash)
  }
  for (let n = 0; n < 160; n++) {
    let receipt
    try { receipt = await client.getTransaction({ hash: state.hash }) }
    catch (e) {
      if (n % 5 === 0) console.log(label, 'waiting for RPC', e.shortMessage || e.message)
      await new Promise(r => setTimeout(r, 4000))
      continue
    }
    const status = receipt.statusName || receipt.status
    if (status !== state.status || status === 'FINALIZED') {
      state.status = status
      state.execution = receipt.txExecutionResultName
      state.contract_address = receipt.to_address || receipt.recipient
      save(statePath, state)
      console.log(label, status, state.execution || '')
    }
    if (status === 'FINALIZED') {
      assert.ok(isSuccessful(receipt), label + ' failed ' + state.execution)
      return receipt
    }
    assert.ok(!['CANCELED', 'UNDETERMINED'].includes(status), label + ' ' + status)
    await new Promise(r => setTimeout(r, 4000))
  }
  throw new Error('Waiting for finality. Re-run with the same directory to resume without resubmitting.')
}

async function read(address, functionName, args = []) {
  const raw = await client.readContract({ address, functionName, args, transactionHashVariant: TransactionHashVariant.LATEST_FINAL })
  return raw ? JSON.parse(raw) : null
}

if (action === 'deploy') {
  await transact(async () => {
    const estimate = await client.estimateTransactionFees(budget)
    return client.deployContract({ code: new Uint8Array(source), args: [], leaderOnly: false, fees: fees(estimate) })
  })
  const address = getAddress(state.contract_address)
  let bytes = await client.getContractCode(address)
  if (typeof bytes === 'string') {
    bytes = bytes.startsWith('0x') ? Buffer.from(bytes.slice(2), 'hex')
      : bytes.startsWith('#') ? Buffer.from(bytes) : Buffer.from(bytes, 'base64')
  }
  assert.equal(sha(bytes), sourceSha, 'Deployed code differs from local source')
  const config = await read(address, 'get_config')
  assert.equal(config.safe, safe)
  save(file, { ...deployProof, contract_address: address, onchain_source_sha256: sha(bytes),
    explorer_url: explorer + '/address/' + address, studio_url: 'https://studio.genlayer.com/contracts?import-contract=' + address,
    deployment: state, config })
  console.log('verified', address, sourceSha)
} else if (action === 'risk') {
  const address = getAddress(deployProof.contract_address)
  const args = JSON.parse(screenArgs)
  assert.ok(Array.isArray(args) && args.length === 5 && ['executed', 'pending', 'replay'].includes(args[0]) &&
    /^0x[0-9a-f]{64}$/.test(args[1]) && [args[2], args[3]].every(x => Number.isInteger(x) && x >= 0 && x <= 4294967295) &&
    ((args[0] === 'pending') === (args[3] > 0)) && (args[4] === '' || /^0x[0-9a-f]{64}$/.test(args[4])),
    'Use the exact risk mode, full lowercase hash, log or call index, anchor and optional Snapshot ID.')
  const riskCase = sha(JSON.stringify(['mandatewatch/risk/1', ...args.slice(0, 4)]))
  await transact(async () => {
    const estimate = await client.estimateTransactionFees(budget)
    return client.writeContract({address, functionName: 'screen', args, leaderOnly: false, value: 0n, fees: fees(estimate)})
  })
  const record = await read(address, 'get_risk_head', [riskCase])
  assert.equal(record.case, riskCase)
  assert.equal(record.tx, args[1])
  assert.equal(record.kind, args[0])
  save(statePath, { ...state, record })
  console.log('verified', label, record.id, record.decision)
} else {
  const address = getAddress(deployProof.contract_address)
  const { tx, log_index } = sample.transfer
  const current = await read(address, 'get_case', [tx, log_index])
  const counter = sample.counter_candidate
  const candidate = key === 'same-batch' ? sample.proposal.id : sample.candidate
  if (action === 'challenge') assert.ok(current && counter)
  const args = action === 'challenge'
    ? [state.parent || current.id, counter.id]
    : ['balancer.eth', safe, tx, log_index, candidate]
  if (action === 'challenge' && !state.parent) {
    state.parent = args[0]
    save(statePath, state)
  }
  await transact(async () => {
    const txParams = { address, functionName: action === 'challenge' ? 'reassess' : 'assess', args, leaderOnly: false, value: 0n }
    const estimate = process.argv.includes('--policy-fees')
      ? await client.estimateTransactionFees(budget)
      : await client.estimateTransactionFeesForWrite({ ...txParams, ...budget })
    return client.writeContract({ ...txParams, fees: fees(estimate) })
  })
  let record = await read(address, 'get_case', [tx, log_index])
  if (action === 'review' && record.candidate !== candidate && record.previous) {
    record = await read(address, 'get_report', [record.previous])
  }
  assert.equal(record.evidence.transfer.tx, tx)
  assert.equal(record.evidence.transfer.log_index, log_index)
  assert.equal(record.candidate, action === 'challenge' ? counter.id : candidate)
  if (action === 'challenge') assert.equal(record.previous, state.parent)
  save(statePath, { ...state, record })
  console.log('verified', label, record.id, record.verdict, record.reason)
}
