import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { createClient, isSuccessful } from 'genlayer-js'
import { studionet } from 'genlayer-js/chains'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { checkedRecord } from '../src/model.mjs'

const directory = process.argv[2]
assert.ok(directory, 'Supply a directory outside the project for the public proof')
const evidence = JSON.parse(await readFile('verification/studionet.json', 'utf8'))
const {contract_address: contract} = evidence
assert.ok(contract)
const address = '0x92ad1b6f19590abba7c0cc781ae4ce787a82dc95f0d2618c629ddfa61eb715aa'
const index = 297
const account = privateKeyToAccount(generatePrivateKey())
const client = createClient({chain:studionet})
let id = 0
let broadcast
async function rpc(method, params = []) {
  const response = await fetch('https://studio.genlayer.com/api', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params}),
    signal:AbortSignal.timeout(30000),
  })
  const data = await response.json()
  if (data.error) throw new Error(data.error.message)
  return data.result
}
await rpc('sim_fundAccount', [account.address, '0x' + (20n * 10n ** 18n).toString(16)])
const app = await preview({preview:{host:'127.0.0.1',port:0}})
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
try {
  const page = await browser.newPage({acceptDownloads:true})
  await page.exposeFunction('studioWallet', async ({method,params=[]}) => {
    if (['eth_accounts','eth_requestAccounts'].includes(method)) return [account.address]
    if (method === 'eth_chainId') return '0xf22f'
    if (method === 'eth_sendTransaction') {
      const [request] = params
      assert.equal(request.from.toLowerCase(), account.address.toLowerCase())
      assert.ok(BigInt(request.value) > 0n)
      const nonce = request.nonce ?? await rpc('eth_getTransactionCount',[account.address,'pending'])
      const price = request.gasPrice || await rpc('eth_gasPrice')
      const raw = await account.signTransaction({type:'legacy',chainId:61999,to:request.to,data:request.data,
        value:BigInt(request.value),gas:BigInt(request.gas),gasPrice:BigInt(price),nonce:Number(BigInt(nonce))})
      broadcast = await rpc('eth_sendRawTransaction',[raw])
      console.log('Wallet broadcast', broadcast)
      return broadcast
    }
    return rpc(method,params)
  })
  await page.addInitScript(() => { window.ethereum = {request:window.studioWallet} })
  await page.goto('http://127.0.0.1:' + app.httpServer.address().port + '/#treasury')
  await page.getByRole('button',{name:'Connect wallet'}).click()
  await page.getByLabel(/Connected wallet 0x/).waitFor()
  await page.locator('#tx').fill(address)
  await page.locator('#log-index').fill(String(index))
  await page.getByRole('button',{name:'Submit assessment'}).click()
  await page.waitForFunction(() => {
    const status = document.getElementById('notice')
    return status.dataset.tone === 'error' || status.textContent.startsWith('Finalized')
  },null,{timeout:210000})
  assert.match(await page.locator('#notice').textContent(), /Finalized/)
  assert.match(broadcast, /^0x[0-9a-f]{64}$/)
  const receipt = await client.getTransaction({hash:broadcast})
  assert.equal(receipt.statusName,'FINALIZED')
  assert.ok(isSuccessful(receipt))
  await page.getByRole('heading',{name:'Revision history'}).waitFor({timeout:25000})
  const downloading = page.waitForEvent('download')
  await page.getByRole('button',{name:'Export JSON'}).click()
  const envelope = JSON.parse(await readFile(await (await downloading).path(),'utf8'))
  const record = await checkedRecord(envelope.record)
  assert.equal(record.evidence.transfer.tx,address)
  assert.equal(record.evidence.transfer.log_index,index)
  assert.equal(record.reason,'NO_CANDIDATE')
  assert.equal(record.reviewer,account.address.toLowerCase())
  await writeFile(resolve(directory,'wallet.json'),JSON.stringify({
    label:'wallet',author:account.address.toLowerCase(),hash:broadcast,status:receipt.statusName,execution:receipt.txExecutionResultName,
    contract_address:contract,explorer_url:'https://explorer-studio.genlayer.com/tx/' + broadcast,
    signing:'EIP-1193 browser flow with a disposable Studionet signer',record
  },null,2)+'\n')
  console.log('Browser wallet write finalized, displayed and exported', record.id)
} finally { await browser.close(); await app.close() }
