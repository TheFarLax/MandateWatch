import { digest, verifyDigest } from './integrity.mjs'

export const SPACE = 'balancer.eth'
export const SAFE = '0x10a19e7ee7d7f8a52822f6817de8ea18204f2e4f'
export const SAFE_DISPLAY = '0x10A19e7eE7d7F8a52822f6817de8ea18204F2e4f'
export const FIELD_HASH = /^0x[\da-f]{64}$/i
export const RECORD_ID = /^[\da-f]{64}$/
export const CID = /^bafkrei[a-z2-7]{52}$/
export const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
export const SUCCESS = '0x442e715f626346e8c54381002da614f62bee8d27386535b2521ec8540898556e'
export const LABELS = {
  COMPLIANT: 'Compliant', PARTIAL: 'Partially compliant', NON_COMPLIANT: 'Non-compliant',
  INSUFFICIENT: 'Insufficient evidence', AMBIGUOUS: 'Ambiguous mandate',
}
export const REASONS = {
  NO_CANDIDATE: 'A real transfer was verified. No governance candidate was supplied, so the record makes no finding about authority.',
  VOTE_UNCONFIRMED: 'The available vote did not meet the verified approval rules for this profile.',
  BEFORE_VOTE_CLOSE: 'The payment predates the selected vote’s close. This candidate cannot establish prior authorization.',
  PAYLOAD_DOES_NOT_IDENTIFY_LOG: 'The published implementation file does not identify this transfer. Check other proposals in the batch or delegated authority.',
  TERMS_UNCONFIRMED: 'The public proposal does not establish sufficiently precise terms for this recipient and token.',
  CONFLICTING_TERMS: 'Independent validators identified conflicting operative conditions in the public mandate.',
  TERMS_MATCH: 'The observed transfer amount satisfies the documented condition for this recipient and token.',
  AUTHORIZED_INSTALLMENT_OBSERVED: 'The selected log matches a published installment. It accounts for part of the authorized total. This record covers only the selected payment.',
  LINKED_AMOUNT_ABOVE_LIMIT: 'The linked execution exceeds the documented individually applicable amount or cap.',
  SCOPE_OR_LINK_UNCONFIRMED: 'The observed amount or the link to this proposal needs more public evidence. Recurring budgets and delegated payments may use separate authority.',
}
export const TOKEN_INFO = {
  '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': ['USDC', 6],
  '0xba100000625a3754423978a60c9317c58a424e3d': ['BAL', 18],
  '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2': ['WETH', 18],
  '0xdac17f958d2ee523a2206206994597c13d831ec7': ['USDT', 6],
  '0x6b175474e89094c44da98b954eedeac495271d0f': ['DAI', 18],
}
export const shorten = value => typeof value !== 'string' || value.length < 17 ? value || '—' : value.slice(0, 8) + '…' + value.slice(-6)
export const amount = (value, scale = 0) => {
  if (!/^\d+$/.test(String(value ?? '')) || !Number.isInteger(scale) || scale < 0 || scale > 18) return '—'
  const digits = BigInt(value).toString().padStart(scale + 1, '0')
  const integral = scale ? digits.slice(0, -scale) : digits
  const fraction = scale ? digits.slice(-scale).replace(/0+$/, '') : ''
  return integral.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? '.' + fraction : '')
}
export const dateLabel = value => {
  const date = new Date(typeof value === 'number' ? value * 1000 : value)
  return Number.isNaN(date.valueOf()) ? 'Unknown date' : new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
}
export const score = value => Number.isFinite(Number(value)) ? new Intl.NumberFormat('en-US', {maximumFractionDigits: 2}).format(Number(value)) : '—'
export const formatLog = value => Number(value).toLocaleString('en-US')
export function readInputs(tx, log, candidate) {
  if (!FIELD_HASH.test(tx.trim())) throw new Error('Enter the 0x-prefixed Ethereum transaction hash.')
  if (!/^\d+$/.test(String(log)) || Number(log) > 4294967295) throw new Error('Enter the log index displayed in the Ethereum receipt.')
  if (candidate.trim() && !FIELD_HASH.test(candidate.trim())) throw new Error('Enter a Snapshot proposal ID with 64 hexadecimal characters after 0x.')
  return [tx.trim().toLowerCase(), Number(log), candidate.trim().toLowerCase()]
}
export async function checkedRecord(record) {
  await verifyDigest(record)
  if (record.schema !== 'mandatewatch/1' || !LABELS[record.verdict] || !RECORD_ID.test(record.id) ||
      !record.evidence?.transfer || await digest(record.evidence) !== record.evidence_sha256) {
    throw new Error('The assessment fingerprint or schema did not match.')
  }
  if (record.evidence.transfer.safe !== SAFE || record.evidence.transfer.chain_id !== 1 ||
      record.space !== SPACE || !FIELD_HASH.test(record.evidence.transfer.tx)) throw new Error('Assessment is outside the reviewed Mainnet scope.')
  return record
}
export function transferLog(log) {
  const [event, from, recipient, extra] = log.topics || []
  const token = log.address?.hash?.toLowerCase()
  const info = TOKEN_INFO[token]
  if (!info || event?.toLowerCase() !== TRANSFER || extra || !FIELD_HASH.test(log.data) ||
      from?.toLowerCase() !== '0x' + '0'.repeat(24) + SAFE.slice(2) ||
      !FIELD_HASH.test(recipient) || recipient.slice(2, 26) !== '0'.repeat(24)) return null
  const raw = BigInt(log.data)
  if (raw === 0n || !Number.isSafeInteger(Number(log.index))) return null
  return { log_index: Number(log.index), token, recipient: '0x' + recipient.slice(-40).toLowerCase(), amount_raw: String(raw), symbol: info[0], decimals: info[1], safe: SAFE }
}
export function receiptAgrees(expected, actual) {
  return actual && ['tx','log_index','token','recipient','amount_raw','block','safe'].every(key => expected[key] === actual[key]) &&
    (!expected.safe_tx_hash || expected.safe_tx_hash === actual.safe_tx_hash)
}
export function receiptRatio(observed, total) {
  if (!/^\d+$/.test(observed ?? '') || !/^\d+$/.test(total ?? '') || BigInt(total) === 0n) return null
  const basis = BigInt(observed) * 10000n / BigInt(total)
  return Number(basis > 1000000n ? 1000000n : basis) / 100
}
