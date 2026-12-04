import { CID, FIELD_HASH, SAFE, SAFE_DISPLAY, SUCCESS, transferLog } from './model.mjs'

export const INDEX = 'https://eth.blockscout.com'
export const SNAPSHOT = 'https://snapshot.box/#/s:'
export const SAFE_API = 'https://api.safe.global/tx-service/eth/api/v1'
export const SAFE_LINK = 'https://app.safe.global/transactions/history?safe=eth:' + SAFE_DISPLAY
export const HUB = 'https://hub.snapshot.org/graphql'
export const snapshotLink = (space, id) => SNAPSHOT + encodeURIComponent(space) + (id ? '/proposal/' + id : '')
const pool = new Map()

async function response(url, name) {
  const reply = await fetch(url, { signal: AbortSignal.timeout(12000), credentials: 'omit' })
  if (reply.status === 429) throw new Error(name + ' is rate limited. Wait a moment and retry.')
  if (!reply.ok) throw new Error(name + ' returned HTTP ' + reply.status + '.')
  return reply
}

async function json(url, name, ttl = 45000) {
  const current = pool.get(url)
  if (current && current.expiry > Date.now()) return current.request
  const request = response(url, name).then(reply => reply.json()).catch(error => {
    if (pool.get(url)?.request === request) pool.delete(url)
    throw error
  })
  if (pool.size >= 80) pool.delete(pool.keys().next().value)
  pool.set(url, { request, expiry: Date.now() + ttl })
  return request
}

function graph(query) {
  return json(HUB + '?' + new URLSearchParams({query}), 'Snapshot').then(data => {
    if (data.errors?.length || !data.data) throw new Error('Snapshot did not return the requested governance fields.')
    return data.data
  })
}

export async function findSpaces(input) {
  const value = input.trim().toLowerCase()
  if (!/^[a-z0-9 ._-]{1,100}$/.test(value)) throw new Error('Enter a DAO name or Snapshot space ID.')
  if (value.includes('.') && !value.includes(' ')) {
    const { space } = await graph('{space(id:' + JSON.stringify(value) + '){id name network verified}}')
    return space ? [space] : []
  }
  const { spaces } = await graph('{spaces(first:12,where:{search:' + JSON.stringify(value) + '}){id name network verified}}')
  return (spaces || []).sort((left, right) => Number(right.verified) - Number(left.verified))
}

export async function fetchProposals(space) {
  if (!/^[a-z0-9._-]{1,100}$/i.test(space)) throw new Error('Invalid Snapshot space.')
  const safe = JSON.stringify(space)
  const { proposals } = await graph('{proposals(first:20,where:{space_in:[' + safe +
    '],state:"closed"},orderBy:"created",orderDirection:desc){id title state ipfs choices scores quorum end space{id}}}')
  return Array.isArray(proposals) ? proposals.filter(p => FIELD_HASH.test(p.id)) : []
}

export async function fetchProposal(id) {
  if (!FIELD_HASH.test(id)) throw new Error('Invalid Snapshot proposal ID.')
  const { proposal } = await graph('{proposal(id:' + JSON.stringify(id) + '){id ipfs title body end state choices scores quorum space{id}}}')
  if (!proposal) throw new Error('Snapshot proposal was not found.')
  return proposal
}

export async function safeTransactions() {
  const result = await json(SAFE_API + '/safes/' + SAFE_DISPLAY + '/multisig-transactions/?executed=true&limit=12', 'Safe')
  return (result.results || []).filter(row => FIELD_HASH.test(row.transactionHash) &&
    (!row.safe || row.safe.toLowerCase() === SAFE))
}

async function indexedTransfers(tx) {
  if (!FIELD_HASH.test(tx)) throw new Error('Enter a valid Ethereum transaction hash.')
  const url = INDEX + '/api/v2/transactions/' + tx
  const details = await json(url, 'Ethereum index')
  if (details.hash?.toLowerCase() !== tx.toLowerCase() || details.status !== 'ok' ||
      details.to?.hash?.toLowerCase() !== SAFE || Number(details.confirmations) < 64) {
    throw new Error('Select a confirmed execution sent directly to the registered Balancer Mainnet Safe.')
  }
  const seen = new Set()
  const rows = []
  let cursor = ''
  let success = ''
  for (let step = 0; step < 6; step++) {
    const page = await json(url + '/logs' + cursor, 'Ethereum logs')
    for (const log of page.items || []) {
      if (log.address?.hash?.toLowerCase() === SAFE && log.topics?.[0]?.toLowerCase() === SUCCESS) {
        const candidate = log.topics?.[1] || log.data?.slice(0, 66)
        if (FIELD_HASH.test(candidate)) success = candidate.toLowerCase()
      }
      const match = transferLog(log)
      if (!match || seen.has(match.log_index)) continue
      seen.add(match.log_index)
      rows.push({ ...match, tx: tx.toLowerCase(), block: details.block_number, timestamp: details.timestamp })
    }
    if (!page.next_page_params) break
    cursor = '?' + new URLSearchParams(page.next_page_params)
  }
  if (!success) throw new Error('A matching Safe ExecutionSuccess log could not be confirmed within the inspection window.')
  return rows.map(row => ({ ...row, safe_tx_hash: success }))
}

const RPC_PROVIDERS = ['https://eth.drpc.org', 'https://eth.blockscout.com/api/eth-rpc', 'https://ethereum-rpc.publicnode.com']

async function rpcResult(method, params) {
  for (const host of RPC_PROVIDERS) {
    try {
      const response = await fetch(host, { method: 'POST', redirect: 'error', credentials: 'omit',
        signal: AbortSignal.timeout(6000), headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
      if (!response.ok) continue
      const payload = await response.json()
      if (payload.result != null) return payload.result
    } catch { /* Try the next publicly readable provider. */ }
  }
  throw new Error('Public Ethereum RPCs could not confirm the selected transaction.')
}

async function archiveTransfers(tx) {
  const receipt = await rpcResult('eth_getTransactionReceipt', [tx])
  const number = Number(receipt.blockNumber)
  if (receipt.transactionHash?.toLowerCase() !== tx || receipt.status !== '0x1' ||
      receipt.to?.toLowerCase() !== SAFE || !FIELD_HASH.test(receipt.blockHash) ||
      !Number.isSafeInteger(number) || number <= 0 || !Array.isArray(receipt.logs) || receipt.logs.length > 420) {
    throw new Error('The archive did not confirm a successful direct Balancer Safe execution.')
  }
  const [block, finalized] = await Promise.all([
    rpcResult('eth_getBlockByHash', [receipt.blockHash, false]),
    rpcResult('eth_getBlockByNumber', ['finalized', false]),
  ])
  if (block.hash?.toLowerCase() !== receipt.blockHash.toLowerCase() || Number(block.number) !== number ||
    !Number.isSafeInteger(Number(finalized.number)) || Number(finalized.number) - number < 64) {
    throw new Error('The archive could not confirm a finalized execution.')
  }
  const timestamp = new Date(Number(block.timestamp) * 1000).toISOString()
  const success = receipt.logs.filter(row => !row.removed && row.address?.toLowerCase() === SAFE && row.topics?.[0]?.toLowerCase() === SUCCESS)
  const safeHash = success.length === 1 && (success[0].topics[1] || success[0].data?.slice(0, 66))
  if (!FIELD_HASH.test(safeHash || '')) throw new Error('The archive did not confirm a Safe ExecutionSuccess log.')
  const rows = new Map()
  for (const row of receipt.logs) {
    if (row.removed || row.transactionHash?.toLowerCase() !== tx || row.blockHash?.toLowerCase() !== receipt.blockHash.toLowerCase()) continue
    const transfer = transferLog({ ...row, index: Number(row.logIndex), address: {hash: row.address} })
    if (transfer) rows.set(transfer.log_index, { ...transfer, tx, block: number, timestamp, safe_tx_hash: safeHash.toLowerCase() })
  }
  return [...rows.values()]
}

export async function inspectTransaction(tx) {
  if (!FIELD_HASH.test(tx)) throw new Error('Enter a valid Ethereum transaction hash.')
  try { return await indexedTransfers(tx) }
  catch { return archiveTransfers(tx.toLowerCase()) }
}

export const ipfsLink = cid => CID.test(cid || '') ? 'https://snapshot.4everland.link/ipfs/' + cid : ''
export async function hashSource(bytes) {
  const result = await globalThis.crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(result), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function payloadDigest(url) {
  const rule = /^https:\/\/github\.com\/balancer\/multisig-ops\/blob\/([a-f0-9]{40})\/(BIPs\/[a-zA-Z\d/_.%\-]+\.json)$/
  const parts = rule.exec(url)
  if (!parts) throw new Error('Unrecognized implementation payload URL.')
  const raw = 'https://raw.githubusercontent.com/balancer/multisig-ops/' + parts[1] + '/' + parts[2]
  return hashSource(await (await response(raw, 'GitHub')).arrayBuffer())
}

export async function suggestProposals(transfer) {
  const epoch = Math.floor(Date.parse(transfer.timestamp) / 1000)
  if (!Number.isSafeInteger(epoch) || epoch <= 0) throw new Error('A confirmed transaction date is required.')
  const filter = '{space_in:[' + JSON.stringify('balancer.eth') + '],state:"closed",end_lte:' + epoch + '}'
  const { proposals } = await graph('{proposals(first:20,where:' + filter +
    ',orderBy:"end",orderDirection:desc){id title end body}}')
  return (proposals || []).filter(p => FIELD_HASH.test(p.id) && typeof p.body === 'string')
    .filter(p => p.body.toLowerCase().includes(transfer.recipient) && p.body.toLowerCase().includes(transfer.token))
    .sort((a, b) => Number(b.body.includes(transfer.amount_raw)) - Number(a.body.includes(transfer.amount_raw)))
    .slice(0, 5)
}
