import proof from '../verification/risk.json'
import { SAFE_DISPLAY, FIELD_HASH, RECORD_ID, amount, shorten, SPACE } from './model.mjs'
import { digest } from './integrity.mjs'
import { EXPLORER, connect, observe, read, write } from './chain.mjs'

const schema = 'mandatewatch/risk/1'
const flags = {
  UNSUPPORTED_SAFE_CALL: 'The selected Safe call is outside the supported ERC-20 transfer profile.',
  SAFE_QUEUE_OR_BATCH_UNRESOLVED: 'The nonce differs from the confirmed Safe nonce, or the batch contains uninspected calls.',
  DISCOVERY_WINDOW_INCOMPLETE: 'Public proposal discovery had a coverage gap.',
  MISSING_BUDGET_LEDGER: 'The relevant Ethereum block range could not be verified within the ledger limits.',
  COMPETING_EXACT_PAYLOADS: 'Multiple published payloads match the same payment.',
  NOMINEE_DIFFERS_FROM_DISCOVERY: 'Independent discovery found a better evidenced candidate than the one entered.',
  RELATED_APPROVED_CHANGE_REQUIRES_REVIEW: 'A separate approved proposal refers to a relevant mandate and could change its terms.',
  AUTHORIZATION_NOT_ESTABLISHED: 'The inspected documents did not establish a usable payment authorization.',
  EXPLICIT_EXPIRY_PASSED: 'The payment is later than an explicit expiry stated in the proposal.',
  EXPIRY_TEXT_UNCLEAR: 'The cited expiry text is unclear.',
  PUBLISHED_PAYMENT_LINK_MISSING: 'No bounded published payload links this amount to the proposed mandate.',
  PENDING_AMOUNT_DIFFERS_FROM_PAYLOAD: 'The selected queued amount differs from the published implementation.',
  TARGET_LOG_MISSING_FROM_LEDGER: 'The ledger query did not reproduce the selected Ethereum event.',
  UNATTRIBUTED_SPEND_ON_PAIR: 'Other debits share this token and recipient. Their mandates could not all be attributed.',
  REFUNDS_REQUIRE_ATTRIBUTION: 'Inbound transfers were found. They need verified attribution before restoring room in the budget.',
  PROJECTED_TOTAL_EXCEEDS_QUOTED_LIMIT: 'Matching spend plus the candidate would exceed the quoted limit.',
  POSSIBLE_DUPLICATE_ONE_OFF_PAYMENT: 'Another payment already matches this one-off authorization.',
}

function el(tag, value, className = '') {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.textContent = value
  return node
}

function external(text, href) {
  const link = el('a', text)
  Object.assign(link, { href, target: '_blank', rel: 'noopener noreferrer' })
  return link
}

function localLink(text, id) {
  const link = el('a', text)
  link.href = '#risk/' + id
  return link
}

async function json(url, init) {
  const res = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error('Public source returned HTTP ' + res.status + '.')
  return res.json()
}

async function getBlock() {
  const data = await json('https://ethereum-rpc.publicnode.com', { method: 'POST', headers: {'content-type':'application/json'},
    body: JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_getBlockByNumber',params:['finalized',false]}) })
  const block = Number(data.result?.number)
  if (!Number.isSafeInteger(block) || block <= 0 || block > 4294967295) throw new Error('Finalized Ethereum block is unavailable.')
  return block - 4
}

async function checkedRisk(raw) {
  if (!raw || raw.schema !== schema || !RECORD_ID.test(raw.id)) throw new Error('No finalized risk report found.')
  const { id, ...body } = raw
  if (await digest(body) !== id) throw new Error('The report fingerprint does not match.')
  return raw
}

export function riskDesk() {
  const root = document.getElementById('pane-risk')
  const input = id => root.querySelector('#' + id)
  const form = input('risk-form')
  const find = input('risk-find')
  const output = input('risk-result')
  const feedback = input('risk-status')
  const samples = input('risk-samples')
  const queue = input('risk-queue-result')
  const contract = proof.contract_address
  let actionActive = false
  let current = null
  let attempt = 0
  let pending = null
  try {
    const saved = JSON.parse(localStorage.getItem('mandatewatch:risk-pending:' + contract))
    if (FIELD_HASH.test(saved?.hash || '') && RECORD_ID.test(saved?.case || '')) pending = saved
  } catch { /* Recover without a saved transaction. */ }

  function message(value) { feedback.textContent = value }
  function busy(active) {
    actionActive = active
    for (const button of form.querySelectorAll('button')) button.disabled = active || !contract
  }
  const onError = error => message(error.shortMessage || error.message || 'The evidence check failed.')
  function reportLink(record) {
    const saved = proof.cases.find(item => item.id === record.id)
    return saved ? external('Finalized transaction', EXPLORER + '/tx/' + saved.hash) :
      external('Studionet registry', EXPLORER + '/address/' + contract)
  }
  function display(report) {
    current = report
    output.replaceChildren()
    const d = report.decision
    const e = report.evidence
    const verdict = d.status === 'HOLD' ? 'Hold for review' : 'Evidence checked within scope'
    const heading = el('h2', verdict)
    output.append(heading, el('p', report.kind === 'replay'
      ? 'Counterfactual replay. The original Ethereum payment is real. A second copy of it was simulated for this report.'
      : 'Advisory assessment. Verify exceptions and off-chain authorization before signing.', 'hint'))
    output.append(el('p', 'Anchored at Ethereum block ' + e.anchor.number.toLocaleString() + ' · ' +
      new Date(e.anchor.time * 1000).toISOString().slice(0, 10), 'small'))
    if (report.previous) output.append(localLink('Previous risk revision', report.previous))
    if (d.reasons.length) {
      const warnings = el('ul', '', 'risk-warnings')
      d.reasons.forEach(flag => warnings.append(el('li', flags[flag] || flag)))
      output.append(warnings)
    }
    if (e.request) output.append(el('p', 'Queued Safe nonce ' + e.request.nonce + ' · Confirmed nonce at anchor ' +
      e.request.safe_nonce_at_block + ' · ' + e.request.uninspected_calls + ' of ' + e.request.leg_count + ' calls uninspected.'))
    if (e.discovery) {
      const list = el('ul', '', 'risk-warnings')
      for (const item of e.discovery.candidates) {
        const line = el('li', '')
        if (item.proposal) {
          line.append(external(item.proposal.title || 'Snapshot proposal', 'https://snapshot.box/#/s:' + SPACE + '/proposal/' + item.proposal.id))
          line.append(el('span', (item.proposal.id === e.primary ? ' · Selected evidence' : '') +
            (item.eligible ? ' · Closed and eligible' : ' · Eligibility unverified') + (item.reference ? ' · References another mandate' : '')))
        } else line.textContent = 'Could not verify ' + shorten(item.unavailable)
        list.append(line)
      }
      output.append(el('h3', 'Independent Snapshot search'), el('p', 'Inspected ' + e.discovery.scanned +
        ' proposals in the 90-day window · ' + (e.discovery.complete ? 'Discovery window returned within the capture budget' : 'Incomplete discovery'), 'hint'), list)
    }
    if (d.totals && e.target) {
      const totals = el('dl', '', 'meta')
      const format = raw => raw ? amount(raw, e.target.decimals) + ' ' + e.target.symbol : 'Unverified'
      for (const [name, raw] of [['Matched prior payments', d.totals.confirmed_match_raw], ['Proposed or selected amount', d.totals.candidate_raw],
        ['Projected matching payments', d.totals.projected_raw], ['Quoted authorization', d.totals.cap_raw],
        ['Unattributed outflows', d.totals.unattributed_raw], ['Inbound transfers, uncredited', d.totals.inbound_raw]]) {
        const pair = el('div','')
        pair.append(el('dt', name), el('dd', format(raw))); totals.append(pair)
      }
      output.append(el('h3', 'Payment coverage'), totals)
      if (e.ledger === null) output.append(el('p', 'The ledger is unavailable. Totals are lower bounds derived from available evidence.', 'hint'))
      const details = el('details','')
      details.append(el('summary', 'Inspect ' + d.totals.rows.length + ' distinct Ethereum transfer logs'))
      for (const row of d.totals.rows) {
        const line = el('div','', 'data-row')
        line.append(external(format(row.amount_raw) + ' · ' + row.attribution.replaceAll('_', ' '),
          'https://etherscan.io/tx/' + row.tx), el('span', 'log ' + row.index))
        details.append(line)
      }
      output.append(details)
    }
    if (d.conditions.length || d.terms?.quotes.length) {
      const source = el('details','')
      source.append(el('summary','Read authorization clauses'))
      for (const line of new Set([...d.conditions, ...(d.terms?.quotes || [])])) source.append(el('p', line))
      output.append(source)
    }
    const actions = el('div', '', 'actions')
    actions.append(reportLink(report))
    const copy = el('button', 'Copy report link', 'button secondary')
    copy.onclick = () => navigator.clipboard.writeText(new URL('#risk/' + report.id, location.href).href)
      .then(() => message('Report link copied.')).catch(onError)
    const download = el('button', 'Export JSON', 'button secondary')
    download.onclick = () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify({contract, chain_id:61999, report}, null, 2)], {type:'application/json'}))
      const link = Object.assign(document.createElement('a'), {href:url,download:'mandatewatch-risk-' + report.id + '.json'})
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 500)
    }
    actions.append(copy, download)
    if (report.kind !== 'pending' && report.revision < 4) {
      const challenge = el('button', 'Reassess with a new proposal', 'button secondary')
      challenge.onclick = () => {
        const nominee = input('risk-nominee').value.trim().toLowerCase()
        if (!current || !FIELD_HASH.test(nominee)) return message('Enter the new Snapshot proposal ID in the form, then choose Reassess.')
        void publish('challenge_risk', [current.id, nominee], current.case)
      }
      actions.append(challenge)
    }
    output.append(actions)
  }
  async function open(id) {
    if (!RECORD_ID.test(id || '')) return message('Enter a 64-character report ID.')
    const serial = ++attempt
    message('Checking finalized Studionet evidence…')
    const report = await checkedRisk(await read(contract, 'get_risk', id))
    if (serial !== attempt) return
    display(report)
    message('Report fingerprint verified.')
  }
  const navigate = id => {
    if (location.hash === '#risk/' + id) void open(id).catch(onError)
    else location.hash = '#risk/' + id
  }
  async function check() {
    if (!pending) return
    const {hash, case:caseId} = pending
    const transactionLink = external('Explorer receipt', EXPLORER + '/tx/' + hash)
    const status = await observe(hash, state => feedback.replaceChildren(document.createTextNode(state + ' · '), transactionLink))
    if (!status.success) {
      pending = null
      localStorage.removeItem('mandatewatch:risk-pending:' + contract)
      throw new Error('Studionet returned ' + status.execution + '.')
    }
    const report = await checkedRisk(await read(contract, 'get_risk_head', caseId))
    pending = null
    localStorage.removeItem('mandatewatch:risk-pending:' + contract)
    navigate(report.id)
  }
  async function publish(method, args, caseId) {
    if (actionActive) return
    busy(true)
    try {
      if (pending) return await check()
      const existing = method === 'screen' && await read(contract, 'get_risk_head', caseId)
      if (existing) return navigate(existing.id)
      const account = await connect()
      const hash = await write(contract, account, method, args, () => message('Confirm the test GEN fee in your wallet.'))
      pending = {hash, case:caseId}
      try { localStorage.setItem('mandatewatch:risk-pending:' + contract, JSON.stringify(pending)) } catch { /* Wallet can recover receipt. */ }
      await check()
    } catch (error) { onError(error) }
    finally { busy(false) }
  }
  form.onsubmit = async event => {
    event.preventDefault()
    if (!contract || actionActive) return
    const kind = input('risk-kind').value
    const tx = input('risk-hash').value.trim().toLowerCase()
    const index = Number(input('risk-index').value)
    const nominee = input('risk-nominee').value.trim().toLowerCase()
    if (!FIELD_HASH.test(tx) || !Number.isInteger(index) || index < 0 || index > 4294967295 ||
      (nominee && !FIELD_HASH.test(nominee))) return message('Enter a valid transaction hash, index and optional Snapshot ID.')
    try {
      const block = kind === 'pending' ? await getBlock() : 0
      const caseId = await digest([schema, kind, tx, index, block])
      await publish('screen', [kind, tx, index, block, nominee], caseId)
    } catch (error) { onError(error) }
  }
  find.onsubmit = event => {
    event.preventDefault()
    navigate(input('risk-id').value.trim().toLowerCase())
  }
  input('risk-check-pending').onclick = () => pending ? void check().catch(onError) : message('No risk transaction is saved in this browser.')
  input('risk-queue').onclick = async () => {
    queue.textContent = 'Loading the public Safe queue…'
    try {
      const data = await json('https://api.safe.global/tx-service/eth/api/v1/safes/' + SAFE_DISPLAY + '/multisig-transactions/?executed=false&limit=20')
      queue.replaceChildren()
      queue.append(el('p', 'Showing the first ' + data.results.length + ' service records. Nonce and hash are checked against Ethereum during screening.', 'hint'))
      for (const row of data.results.filter(row => FIELD_HASH.test(row.safeTxHash || ''))) {
        const entry = el('div', '', 'data-row')
        const button = el('button', 'Use Safe hash', 'button secondary')
        button.onclick = () => {
          input('risk-kind').value = 'pending'
          input('risk-hash').value = row.safeTxHash
          input('risk-index').value = '0'
          input('risk-index').focus()
        }
        entry.append(el('span', 'Nonce ' + row.nonce + ' · ' + shorten(row.safeTxHash)), button)
        queue.append(entry)
      }
    } catch (error) { queue.textContent = error.message }
  }
  for (const row of proof.cases) samples.append(localLink(row.label, row.id))
  if (!contract) message('The risk registry is not configured for this deployment.')
  busy(false)
  return id => {
    if (id && contract) {
      input('risk-id').value = id
      void open(id).catch(onError)
    }
  }
}
