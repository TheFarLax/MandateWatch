import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './style.css'
import { riskDesk } from './risk.mjs'
import cases from './cases.json'
import proof from '../verification/studionet.json'
import {
  SPACE, SAFE, FIELD_HASH, RECORD_ID, LABELS, REASONS, amount, checkedRecord, dateLabel,
  formatLog, readInputs, receiptAgrees, receiptRatio, score, shorten,
} from './model.mjs'
import {
  INDEX, SAFE_LINK, snapshotLink, findSpaces, fetchProposals, fetchProposal,
  safeTransactions, inspectTransaction, ipfsLink, payloadDigest, hashSource, suggestProposals,
} from './sources.mjs'

const ADDRESS = /^0x[0-9a-f]{40}$/i
const EXPLORER = 'https://explorer-studio.genlayer.com'
const chain = () => import('./chain.mjs')
const read = async (...args) => (await chain()).read(...args)
const connect = async () => (await chain()).connect()
const write = async (...args) => (await chain()).write(...args)
const observe = async (...args) => (await chain()).observe(...args)
const byId = id => document.getElementById(id)
const routeNames = new Set(['review', 'governance', 'treasury', 'records', 'risk'])
const contract = ADDRESS.test(proof.contract_address) ? proof.contract_address : ''
const newLink = (text, href) => {
  const link = node('a', '', text)
  link.href = href
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  return link
}
const displayAmount = transfer => amount(transfer.amount_raw, transfer.decimals) + ' ' + transfer.symbol
const txLink = tx => INDEX + '/tx/' + tx
const receiptURL = id => proof.transactions?.find(tx => tx.record_id === id)?.explorer_url || ''
const selected = { index: 0, step: 0, space: SPACE, name: 'Balancer', account: '', busy: false }
const reports = new Map()
const heads = new Map()
let actionQueue = null
let pending = null
let governanceRequest = 0
let spaceRequest = 0
let inspection = 0
let recordRequest = 0

function node(tag, cls = '', text = '') {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text) el.textContent = text
  return el
}
function button(text, action, cls = 'secondary') {
  const el = node('button', 'button ' + cls, text)
  el.type = 'button'
  el.addEventListener('click', action)
  return el
}
function notice(text, tone = '') {
  const panel = byId('notice')
  panel.dataset.tone = tone
  panel.textContent = text
  panel.hidden = !text
}
function loading(parent, text) {
  const line = node('p', 'empty', text)
  parent.replaceChildren(line)
  parent.setAttribute('aria-busy', 'true')
}
function settled(parent) {
  parent.removeAttribute('aria-busy')
}
function feedback(error) {
  const detail = error?.shortMessage || error?.message || 'Request could not be completed.'
  notice(String(detail).slice(0, 420), 'error')
}
async function task(operate, control) {
  if (control) control.disabled = true
  try { await operate() }
  catch (error) { feedback(error) }
  finally { if (control) control.disabled = false }
}
function attachAction(label, url, list) {
  if (url) list.append(newLink(label, url))
}
function lineList(values) {
  const dl = node('dl', 'meta')
  for (const [label, value] of values) {
    const entry = node('div')
    entry.append(node('dt', '', label), node('dd', '', String(value)))
    dl.append(entry)
  }
  return dl
}
function save(record) {
  const blob = new Blob([JSON.stringify({ contract, chain_id: 61999, record }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'mandatewatch-' + record.id + '.json'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 800)
}
function statusTag(record) {
  const el = node('span', 'verdict', record ? LABELS[record.verdict] : 'Awaiting assessment')
  el.dataset.kind = record?.verdict || ''
  return el
}
function row(title, summary, ...actions) {
  const card = node('div', 'data-row')
  const label = node('div', 'data-row-label')
  label.append(node('strong', '', title), node('small', '', summary))
  card.append(label)
  if (actions.length) {
    const area = node('div', 'actions')
    area.append(...actions)
    card.append(area)
  }
  return card
}
const openRisk = riskDesk()
function route() {
  const name = location.hash.slice(1).split('/')[0]
  const visible = document.querySelector('[data-pane]:not([hidden])')?.dataset.pane
  const next = name === 'main' && visible ? visible : routeNames.has(name) ? name : 'review'
  document.querySelectorAll('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== next })
  document.querySelectorAll('[data-route]').forEach(p => {
    if (p.dataset.route === next) p.setAttribute('aria-current', 'page')
    else p.removeAttribute('aria-current')
  })
  const explicit = location.hash.slice(1).split('/')[1]
  if (next === 'risk') openRisk(explicit)
  if (next === 'records' && RECORD_ID.test(explicit || '')) {
    byId('record-id').value = explicit
    void task(() => openRecord(explicit))
  }
}
function navigate(routeName) {
  if (location.hash === '#' + routeName) route()
  else location.hash = routeName
}
window.addEventListener('hashchange', route)

function voteChart(parent, proposal) {
  const scores = proposal.scores?.map(Number) || []
  if (!scores.length || !scores.every(n => Number.isFinite(n) && n >= 0)) return
  const sum = scores.reduce((a, x) => a + x, 0)
  const chart = node('div', 'vote-chart')
  chart.setAttribute('role', 'img')
  chart.setAttribute('aria-label', proposal.choices.map((choice, i) => choice + ' ' + score(scores[i])).join(', '))
  const legend = node('div', 'vote-legend')
  scores.forEach((value, index) => {
    const mark = node('span')
    mark.style.width = (sum ? 100 * value / sum : 0) + '%'
    chart.append(mark)
    const entry = node('span', 'vote-key')
    const swatch = node('span', 'vote-swatch')
    swatch.setAttribute('aria-hidden', 'true')
    entry.append(swatch, node('span', '', proposal.choices[index] || 'Choice'), node('strong', '', score(value)))
    legend.append(entry)
  })
  parent.append(chart, legend)
}

function reportView(record, { challenge = false } = {}) {
  const report = node('div', 'report-block')
  const t = record.evidence.transfer
  const p = record.evidence.proposal
  report.append(statusTag(record), node('p', '', REASONS[record.reason] || 'Inspect the stored decision and evidence.'))
  report.append(lineList([
    ['Revision', record.revision], ['Observed transfer', displayAmount(t)],
    ['Assessment ID', record.id], ['Reviewer', record.reviewer],
  ]))
  if (record.terms.amount_raw) {
    const value = receiptRatio(t.amount_raw, record.terms.amount_raw)
    const coverage = node('div', 'coverage')
    coverage.append(node('p', '', 'Recorded amount or cap · ' + amount(record.terms.amount_raw, t.decimals) + ' ' + t.symbol))
    if (value !== null) {
      const meter = node('div', 'coverage-meter')
      meter.setAttribute('role', 'img')
      meter.setAttribute('aria-label', value + '% of the recorded amount')
      const fill = node('span')
      fill.style.width = Math.min(value, 100) + '%'
      meter.append(fill)
      coverage.append(meter, node('p', 'quiet', value.toFixed(2) + '% observed in the selected log'))
    }
    report.append(coverage)
  }
  if (record.terms.quotes.length) {
    const citations = node('details')
    citations.append(node('summary', '', 'Read mandate citations'))
    for (const quote of record.terms.quotes) citations.append(node('blockquote', '', quote))
    report.append(citations)
  }
  const facts = node('details')
  facts.append(node('summary', '', 'Inspect evidence identifiers'),
    lineList([['Block hash', t.block_hash], ['Safe transaction hash', t.safe_tx_hash],
      ['Sender', t.safe], ['Recipient', t.recipient], ['Token contract', t.token],
      ['Ethereum log', t.log_index], ['Evidence SHA-256', record.evidence_sha256], ['Report SHA-256', record.digest],
      ...(p?.cid ? [['Proposal CID', p.cid], ['Proposal content SHA-256', p.content_sha256]] : [])]))
  report.append(facts)
  const links = node('div', 'links')
  if (p?.cid) {
    attachAction('Snapshot vote', snapshotLink(SPACE, p.id), links)
    attachAction('Signed IPFS message', ipfsLink(p.cid), links)
  }
  attachAction('Ethereum receipt', txLink(t.tx), links)
  attachAction('Safe execution', 'https://app.safe.global/transactions/tx?safe=eth:' + t.safe + '&id=multisig_' + t.safe + '_' + t.safe_tx_hash, links)
  const publicPayload = record.evidence.payload?.url
  if (publicPayload?.startsWith('https://github.com/balancer/multisig-ops/blob/')) {
    attachAction('Published payload', publicPayload, links)
  }
  attachAction('Finalized transaction', receiptURL(record.id), links)
  report.append(links)
  const actions = node('div', 'actions')
  const verify = button('Verify evidence', () => task(() => verifyEvidence(record), verify))
  const history = button('View history', () => navigate('records/' + record.id))
  actions.append(verify, button('Export JSON', () => save(record)))
  if (!challenge) actions.append(history)
  report.append(actions)
  if (challenge) report.append(challengeForm(record))
  return report
}

function renderRail() {
  const term = byId('case-search').value.toLowerCase().trim()
  const list = byId('case-list')
  const focused = list.contains(document.activeElement) ? document.activeElement.dataset.case : ''
  list.replaceChildren()
  let visible = 0
  cases.forEach((item, index) => {
    const search = [item.label, item.context, item.proposal.title, displayAmount(item.transfer)].join(' ').toLowerCase()
    if (!search.includes(term)) return
    visible++
    const el = node('button', 'case-item')
    el.type = 'button'
    el.dataset.case = item.id
    el.setAttribute('aria-pressed', String(selected.index === index))
    const record = heads.get(item.transfer.tx + ':' + item.transfer.log_index)
    const proposal = deskCandidate(item, record)
    const ref = proposal.title.match(/BIP-\d+/)?.[0] || 'Snapshot vote'
    const identity = node('span', 'case-identity')
    identity.append(node('span', 'case-number', ref), node('span', 'case-amount', displayAmount(item.transfer)))
    el.append(identity, node('span', 'case-title', item.label), node('span', 'case-meta', item.context))
    el.addEventListener('click', () => {
      selected.index = index
      selected.step = 0
      renderDesk()
      void task(refreshCurrent)
    })
    list.append(el)
  })
  byId('case-count').textContent = visible + ' of ' + cases.length + ' curated transfers'
  if (!visible) list.append(node('p', 'empty', 'No cases match your filter.'))
  if (focused) list.querySelector('[data-case="' + CSS.escape(focused) + '"]')?.focus({ preventScroll: true })
}
function deskCandidate(item, record) {
  if (record && item.counter_candidate && record.candidate === item.counter_candidate.id) return item.counter_candidate
  return item.proposal
}
function renderDesk() {
  renderRail()
  const item = cases[selected.index]
  const record = heads.get(item.transfer.tx + ':' + item.transfer.log_index)
  const proposal = deskCandidate(item, record)
  const detail = byId('case-detail')
  detail.replaceChildren()
  const header = node('div', 'case-kicker')
  const copy = node('div')
  copy.append(node('p', 'case-label', item.context), node('h2', '', item.label))
  header.append(copy, statusTag(record))
  const summary = lineList([
    ['Observed transfer', displayAmount(item.transfer)],
    ['Executed', dateLabel(item.transfer.timestamp)],
    ['Ethereum log', formatLog(item.transfer.log_index)],
  ])
  summary.classList.add('case-summary')
  detail.append(header, summary)
  const stages = [
    ['Governance vote', dateLabel(proposal.end)], ['Safe transfer', dateLabel(item.transfer.timestamp)],
    ['Assessment', record ? 'Revision ' + record.revision : 'Studionet'],
  ]
  const timeline = node('div', 'timeline')
  timeline.setAttribute('aria-label', 'Evidence timeline')
  for (const [index, stage] of stages.entries()) {
    const action = node('button')
    action.type = 'button'
    action.setAttribute('aria-pressed', String(index === selected.step))
    const point = node('span', 'timeline-point')
    point.setAttribute('aria-hidden', 'true')
    action.append(point, node('strong', '', stage[0]), node('span', 'timeline-date', stage[1]))
    action.addEventListener('click', () => { selected.step = index; renderDesk(); detail.querySelectorAll('.timeline button')[index]?.focus() })
    timeline.append(action)
  }
  detail.append(timeline)
  const inspector = node('div', 'inspector')
  if (selected.step === 0) {
    inspector.append(node('h3', '', proposal.title))
    inspector.append(node('p', 'quiet', 'Closed vote · Quorum ' + score(proposal.quorum)))
    voteChart(inspector, proposal)
    const links = node('div', 'links')
    attachAction('Read Snapshot proposal', snapshotLink(SPACE, proposal.id), links)
    attachAction('Inspect signed IPFS message', ipfsLink(proposal.ipfs), links)
    inspector.append(links)
  } else if (selected.step === 1) {
    inspector.append(node('h3', '', 'Executed treasury transfer'),
      lineList([['Amount', displayAmount(item.transfer)], ['Log index', item.transfer.log_index],
        ['DAO Safe', item.transfer.safe], ['Recipient', item.transfer.recipient]]))
    const links = node('div', 'links')
    attachAction('Open Ethereum transaction', txLink(item.transfer.tx), links)
    inspector.append(links)
    if (item.counter_candidate && item.counter_candidate.id !== record?.candidate) {
      inspector.append(node('p', 'hint', 'Another published candidate is available for this specific log.'),
        newLink('Read the alternative Snapshot proposal', snapshotLink(SPACE, item.counter_candidate.id)))
    }
  } else if (record) {
    inspector.append(node('h3', '', 'Finalized GenLayer record'), reportView(record))
  } else {
    inspector.append(node('h3', '', 'No finalized assessment loaded'),
      node('p', 'muted', 'The source case is available. Load its Studionet record or submit a new assessment.'))
  }
  detail.append(inspector)
  const commands = node('div', 'actions')
  commands.append(button('Inspect transfer', () => selectTransfer(item.transfer, item.candidate, true), 'dark'))
  if (record) commands.append(button('Open assessment', () => navigate('records/' + record.id)))
  else commands.append(button('Load finalized record', () => task(refreshCurrent)))
  detail.append(commands)
  if (record && selected.step !== 2) {
    const decision = node('div', 'decision-summary')
    decision.dataset.kind = record.verdict
    decision.append(node('h3', '', 'Assessment summary'), node('p', '', REASONS[record.reason] || LABELS[record.verdict]))
    detail.append(decision)
  }
}
function cacheRecord(record) {
  reports.set(record.id, record)
  const t = record.evidence.transfer
  const key = t.tx + ':' + t.log_index
  if (!heads.has(key) || heads.get(key).revision <= record.revision) heads.set(key, record)
  return record
}
async function getRecord(id, live = false) {
  if (!RECORD_ID.test(id)) throw new Error('Enter a 64-character assessment ID.')
  if (!live && reports.has(id)) return reports.get(id)
  if (!contract) throw new Error('The Studionet registry is unavailable.')
  const record = await read(contract, 'get_report', id)
  if (!record) throw new Error('No finalized assessment has this ID.')
  return cacheRecord(await checkedRecord(record))
}
async function refreshCurrent() {
  if (!contract) return
  const position = selected.index
  const { transfer } = cases[position]
  const record = await read(contract, 'get_case', transfer.tx, transfer.log_index)
  if (record) cacheRecord(await checkedRecord(record))
  if (position === selected.index) renderDesk()
}
async function verifyEvidence(record) {
  notice('Checking the finalized assessment and public source fingerprints…')
  const live = await getRecord(record.id, true)
  if (record.digest !== live.digest) throw new Error('The finalized record digest changed.')
  const t = live.evidence.transfer
  const indexed = await inspectTransaction(t.tx)
  if (!indexed.some(item => receiptAgrees(t, item))) throw new Error('The Ethereum log did not match the assessment.')
  const p = live.evidence.proposal
  if (p?.cid) {
    const source = await fetchProposal(p.id)
    const body = await hashSource(new TextEncoder().encode(source.body))
    if (p.cid !== source.ipfs || p.body_sha256 !== body) throw new Error('Snapshot evidence did not match the recorded fingerprint.')
  }
  const payload = live.evidence.payload
  if (payload && await payloadDigest(payload.url) !== payload.sha256) throw new Error('Published payload fingerprint changed.')
  notice('Finalized assessment, Ethereum transfer and available source fingerprints verified.')
}

function selectTransfer(transfer, candidate = '', inspect = false) {
  byId('tx').value = transfer.tx
  byId('log-index').value = String(transfer.log_index)
  byId('candidate').value = candidate
  byId('inspect-tx').value = transfer.tx
  navigate('treasury')
  if (inspect) void task(() => inspectEditor(transfer.tx))
}
async function inspectEditor(tx) {
  const target = byId('transfer-results')
  const request = ++inspection
  loading(target, 'Reading public Ethereum execution logs…')
  try {
    const list = await inspectTransaction(tx)
    if (request !== inspection) return
    target.replaceChildren()
    for (const t of list) {
      target.append(row(displayAmount(t), 'Log ' + t.log_index + ' · recipient ' + shorten(t.recipient),
        button('Select log', () => selectTransfer(t, byId('candidate').value), 'small secondary'),
        button('Find mandates', () => task(() => showSuggestions(t)), 'small secondary')))
    }
    if (!list.length) target.append(node('p', 'empty', 'No supported outgoing transfer logs found.'))
  } catch (error) {
    if (request === inspection) target.replaceChildren(node('p', 'empty', error.message || 'Public Ethereum data is unavailable.'))
    throw error
  } finally {
    if (request === inspection) settled(target)
  }
}

async function showSuggestions(transfer) {
  const target = byId('candidate-results')
  selectTransfer(transfer)
  loading(target, 'Finding Snapshot votes that reference this token and recipient…')
  try {
    const archived = cases.find(item => item.transfer.tx === transfer.tx && item.transfer.log_index === transfer.log_index)
    const linked = archived?.counter_candidate || archived?.proposal
    const suggestions = new Map()
    if (linked) suggestions.set(linked.id, { ...linked, label: 'Published case reference' })
    try {
      for (const proposal of await suggestProposals(transfer)) {
        if (!suggestions.has(proposal.id)) suggestions.set(proposal.id, { ...proposal, label: 'Address match for review' })
      }
    } catch (error) {
      if (!suggestions.size) throw error
    }
    target.replaceChildren()
    for (const source of suggestions.values()) {
      target.append(row(source.title, source.label + ' · ' + dateLabel(source.end),
        newLink('Snapshot', snapshotLink(SPACE, source.id)),
        button('Use candidate', () => selectTransfer(transfer, source.id), 'small secondary')))
    }
    if (!suggestions.size) target.append(node('p', 'empty', 'No address matches were found in the reviewed vote window. Supply another proposal or leave it blank.'))
  } catch (error) {
    target.replaceChildren(node('p', 'empty', 'Candidate discovery is temporarily unavailable. You can still supply a proposal ID.'))
    throw error
  } finally { settled(target) }
}
async function listSafe() {
  const target = byId('safe-results')
  loading(target, 'Loading indexed Safe executions…')
  try {
    const items = await safeTransactions()
    target.replaceChildren()
    for (const item of items) {
      target.append(row(shorten(item.transactionHash), dateLabel(item.executionDate) + ' · Safe nonce ' + item.nonce,
        newLink('Ethereum', txLink(item.transactionHash)),
        button('Inspect', () => {
          byId('inspect-tx').value = item.transactionHash
          void task(() => inspectEditor(item.transactionHash))
        }, 'small secondary')))
    }
    if (!items.length) target.append(node('p', 'empty', 'No executed transactions were returned for this Safe.'))
  } catch (error) {
    const paragraph = node('p', 'empty', 'Safe discovery is temporarily unavailable. A transaction hash can still be inspected directly.')
    paragraph.append(' ', newLink('Open Safe history', SAFE_LINK))
    target.replaceChildren(paragraph)
    throw error
  } finally { settled(target) }
}

async function listSpaces(name) {
  const target = byId('space-results')
  const request = ++spaceRequest
  loading(target, 'Searching public Snapshot spaces…')
  try {
    const matches = await findSpaces(name)
    if (request !== spaceRequest) return
    target.replaceChildren()
    for (const space of matches) {
      target.append(row(space.name || space.id, space.id + (space.id === SPACE ? ' · assessment profile available' : ' · governance browse'),
        newLink('Snapshot', snapshotLink(space.id)),
        button('Browse votes', () => task(() => listVotes(space.id, space.name || space.id)), 'small secondary')))
    }
    if (!matches.length) target.append(node('p', 'empty', 'No DAOs matched. Try their exact Snapshot space ID.'))
  } catch (error) {
    if (request === spaceRequest) target.replaceChildren(node('p', 'empty', 'Snapshot search unavailable. Try again shortly.'))
    throw error
  } finally { if (request === spaceRequest) settled(target) }
}
async function listVotes(space, name) {
  const target = byId('proposals')
  const request = ++governanceRequest
  Object.assign(selected, { space, name })
  byId('proposal-heading').textContent = name + ' proposals'
  loading(target, 'Loading closed Snapshot votes…')
  try {
    const list = await fetchProposals(space)
    if (request !== governanceRequest) return
    target.replaceChildren()
    for (const p of list) {
      const links = [newLink('Snapshot', snapshotLink(space, p.id))]
      if (space === SPACE) links.push(button('Use proposal', () => { byId('candidate').value = p.id; navigate('treasury') }, 'small secondary'))
      const wrapper = node('div')
      const heading = row(p.title, 'Closed ' + dateLabel(p.end) + ' · voting power ' + score(p.scores?.reduce((sum, n) => sum + Number(n), 0)), ...links)
      const detail = node('details', 'proposal-detail')
      detail.append(node('summary', '', 'Inspect vote and proposal text'))
      detail.addEventListener('toggle', () => {
        if (!detail.open || detail.dataset.loaded) return
        detail.dataset.loaded = 'true'
        const body = node('div', 'inspector')
        detail.append(body)
        voteChart(body, p)
        const status = node('p', 'quiet', 'Loading proposal text…')
        body.append(status)
        void fetchProposal(p.id).then(document => status.replaceWith(node('pre', 'proposal-text', document.body)))
          .catch(() => { status.textContent = 'The proposal text could not be loaded. Use the Snapshot link.' })
      })
      wrapper.append(heading, detail)
      target.append(wrapper)
    }
    if (!list.length) target.append(node('p', 'empty', 'No closed proposals were found.'))
  } catch (error) {
    if (request === governanceRequest) target.replaceChildren(node('p', 'empty', 'Snapshot did not return proposals.'))
    throw error
  } finally { if (request === governanceRequest) settled(target) }
}

function challengeForm(record) {
  const form = node('form', 'challenge-form')
  const label = node('label', 'field')
  const input = node('input')
  input.required = true
  input.maxLength = 66
  input.placeholder = '0x… Snapshot proposal ID'
  input.autocomplete = 'off'
  label.append(node('span', '', 'Counter-evidence proposal'), input)
  const submit = node('button', 'button dark', 'Request reassessment')
  submit.type = 'submit'
  const hint = node('p', 'hint', 'Use a different approved Balancer proposal with published evidence linking this exact transfer. History stays available.')
  form.append(label, submit)
  form.addEventListener('submit', event => {
    event.preventDefault()
    void task(async () => {
      const value = input.value.trim().toLowerCase()
      if (!FIELD_HASH.test(value) || value === record.candidate) throw new Error('Enter a different valid Snapshot proposal ID.')
      const t = record.evidence.transfer
      await runWrite('reassess', [record.id, value], t.tx, t.log_index)
    }, submit)
  })
  const area = node('div', 'report-block')
  area.append(node('h3', '', 'Challenge this assessment'), hint, form)
  return area
}
async function openRecord(id) {
  const request = ++recordRequest
  const detail = byId('record-detail')
  loading(detail, 'Reading assessment…')
  try {
    const record = await getRecord(id)
    const t = record.evidence.transfer
    if (contract) {
      try {
        const head = await read(contract, 'get_case', t.tx, t.log_index)
        if (head) cacheRecord(await checkedRecord(head))
      } catch { /* Finalized archived records remain available during RPC downtime. */ }
    }
    if (request !== recordRequest) return
    const newest = heads.get(t.tx + ':' + t.log_index) || record
    detail.replaceChildren(node('h2', '', record.evidence.proposal?.title || 'Treasury transfer assessment'),
      reportView(record, {challenge: newest.id === id}))
    const history = node('section', 'report-block')
    history.append(node('h3', '', 'Revision history'))
    let current = newest
    let count = 0
    while (current && count++ < 8) {
      const previous = current
      history.append(row('Revision ' + previous.revision + ' · ' + LABELS[previous.verdict], previous.id,
        ...(previous.id === id ? [] : [button('Open revision', () => navigate('records/' + previous.id), 'small secondary')])))
      const link = previous.previous ? await getRecord(previous.previous) : null
      if (link && (link.case !== previous.case || link.revision !== previous.revision - 1)) {
        throw new Error('The revision chain could not be verified.')
      }
      current = link
    }
    if (current) history.append(node('p', 'hint', 'Open an earlier revision to inspect its preceding record.'))
    if (request === recordRequest) detail.append(history)
  } catch (error) {
    if (request === recordRequest && !detail.querySelector('h2')) detail.replaceChildren(node('p', 'empty', error.message))
    throw error
  } finally { if (request === recordRequest) settled(detail) }
}
async function recentRecords() {
  const target = byId('record-list')
  loading(target, 'Loading finalized Studionet assessments…')
  try {
    if (!contract) throw new Error('The Studionet registry is unavailable.')
    const ids = await read(contract, 'recent', 12)
    const records = []
    for (let i = 0; i < ids.length; i += 3) records.push(...await Promise.all(ids.slice(i, i + 3).map(id => getRecord(id))))
    target.replaceChildren()
    for (const record of records) {
      target.append(row(record.evidence.proposal?.title || 'Treasury transfer assessment',
        LABELS[record.verdict] + ' · revision ' + record.revision + ' · ' + displayAmount(record.evidence.transfer),
        button('Open assessment', () => navigate('records/' + record.id), 'small secondary')))
    }
    if (!records.length) target.append(node('p', 'empty', 'The registry has no finalized assessments yet.'))
  } catch (error) {
    target.replaceChildren(node('p', 'empty', error.message || 'The Studionet registry is unavailable.'))
    throw error
  } finally { settled(target) }
}

async function connectWallet() {
  selected.account = await connect()
  const control = byId('wallet')
  control.textContent = shorten(selected.account)
  control.setAttribute('aria-label', 'Connected wallet ' + selected.account)
  notice('Wallet connected. Write requests use GenLayer Studionet.')
}
function storePending(next) {
  pending = next
  try {
    if (next) localStorage.setItem('mandatewatch-pending:' + contract, JSON.stringify(next))
    else localStorage.removeItem('mandatewatch-pending:' + contract)
  } catch { /* Session-only status if storage is disabled. */ }
  const bar = byId('pending')
  bar.hidden = !next
  if (next) {
    byId('pending-label').textContent = 'Studionet transaction submitted'
    byId('pending-tx').href = EXPLORER + '/tx/' + next.hash
  }
}
async function trackPending() {
  if (!pending || actionQueue) return actionQueue
  const tx = pending
  actionQueue = (async () => {
    const outcome = await observe(tx.hash, status => { byId('pending-label').textContent = 'Studionet · ' + status })
    if (!outcome.success) {
      storePending(null)
      throw new Error('No record was published. Transaction ended with ' + outcome.execution + '.')
    }
    const record = await read(contract, 'get_case', tx.tx, tx.log)
    if (!record) throw new Error('Finalized transaction is waiting for its read state. Use Check status to retry.')
    const verified = cacheRecord(await checkedRecord(record))
    storePending(null)
    notice('Finalized · ' + LABELS[verified.verdict])
    navigate('records/' + verified.id)
    renderDesk()
  })().finally(() => { actionQueue = null })
  return actionQueue
}
async function runWrite(method, args, tx, log) {
  if (!contract) throw new Error('The Studionet registry is unavailable.')
  if (selected.busy || pending) throw new Error('Check the current transaction before starting another.')
  selected.busy = true
  try {
    if (!selected.account) await connectWallet()
    notice('Checking the transaction and estimating the Studionet deposit…')
    const hash = await write(contract, selected.account, method, args, fee => notice(
      'Please confirm the quoted deposit in your wallet · ' + amount(fee.toString(), 18) + ' test GEN.'))
    storePending({hash, tx, log})
    await trackPending()
  } finally { selected.busy = false }
}

byId('case-search').addEventListener('input', renderRail)
byId('wallet').addEventListener('click', () => task(connectWallet, byId('wallet')))
byId('resume').addEventListener('click', () => task(trackPending, byId('resume')))
byId('safe-link').href = SAFE_LINK
byId('safe-refresh').addEventListener('click', () => task(listSafe, byId('safe-refresh')))
byId('record-refresh').addEventListener('click', () => task(recentRecords, byId('record-refresh')))
byId('proposals-refresh').addEventListener('click', () => task(() => listVotes(selected.space, selected.name), byId('proposals-refresh')))
byId('space-form').addEventListener('submit', event => {
  event.preventDefault()
  void task(() => listSpaces(byId('space-query').value))
})
byId('inspect-form').addEventListener('submit', event => {
  event.preventDefault()
  void task(() => inspectEditor(byId('inspect-tx').value.trim().toLowerCase()))
})
byId('record-form').addEventListener('submit', event => {
  event.preventDefault()
  const id = byId('record-id').value.trim().toLowerCase()
  if (!RECORD_ID.test(id)) { feedback(new Error('Enter a 64-character assessment ID.')); return }
  navigate('records/' + id)
})
byId('assess-form').addEventListener('submit', event => {
  event.preventDefault()
  void task(async () => {
    const [tx, log, candidate] = readInputs(byId('tx').value, byId('log-index').value, byId('candidate').value)
    if (!contract) throw new Error('The Studionet registry is unavailable.')
    const known = await read(contract, 'get_case', tx, log)
    if (known) {
      cacheRecord(await checkedRecord(known))
      notice('A finalized assessment already exists. Use its counter-evidence form to propose a revision.')
      navigate('records/' + known.id)
      return
    }
    await runWrite('assess', [SPACE, SAFE, tx, log, candidate], tx, log)
  }, byId('submit-assessment'))
})
if (globalThis.ethereum?.on) {
  globalThis.ethereum.on('accountsChanged', () => {
    selected.account = ''
    byId('wallet').textContent = 'Connect wallet'
    byId('wallet').setAttribute('aria-label', 'Connect wallet')
  })
}
if (contract) byId('hero-contract').href = EXPLORER + '/address/' + contract
try {
  const saved = JSON.parse(localStorage.getItem('mandatewatch-pending:' + contract) || 'null')
  if (FIELD_HASH.test(saved?.hash) && FIELD_HASH.test(saved?.tx) && Number.isInteger(saved?.log)) storePending(saved)
} catch { /* Ignore invalid local status. */ }

const bundled = await Promise.allSettled((proof.reports || []).map(checkedRecord))
for (const item of bundled) if (item.status === 'fulfilled') cacheRecord(item.value)
renderDesk()
route()
