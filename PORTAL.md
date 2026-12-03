# MandateWatch · GenLayer Portal submission

## Submission fields

| Field | Value |
| --- | --- |
| Contribution type | Builder → Projects → Project |
| Project name | MandateWatch |
| Title | MandateWatch — DAO treasury accountability from vote to transfer |
| Category | DAO governance and treasury accountability |
| One-liner | Trace approved DAO treasury mandates to exact Ethereum Safe transfers and publish evidence-backed assessments on GenLayer. |
| GitHub | [TheFarLax/MandateWatch](https://github.com/TheFarLax/MandateWatch) |
| Hosted demo | [MandateWatch preview](https://mandatewatch.speedykayak32.chatgpt.site) · Access-restricted. Public reviewers can use the source, on-chain receipts, and local demo below. |
| Logo | [MandateWatch logo PNG](https://raw.githubusercontent.com/TheFarLax/MandateWatch/main/public/logo.png) |
| GenLayer network | Studionet, chain ID 61999 |
| Intelligent Contract | [`0x4BCc6acD31a028b486A4741e01eD4C339aF3d94a`](https://explorer-studio.genlayer.com/address/0x4BCc6acD31a028b486A4741e01eD4C339aF3d94a) |
| Deployment | [Finalized deployment transaction](https://explorer-studio.genlayer.com/tx/0x9a63508aecb0de54461d872c784ac3444dcb5d34f9fb74eabde3e2f2e2a90997) |
| Source | [Intelligent Contract](https://github.com/TheFarLax/MandateWatch/blob/main/contracts/mandate_watch.py) · [Source ZIP](https://github.com/TheFarLax/MandateWatch/raw/refs/heads/main/public/MandateWatch.zip) · [Verification manifest](https://github.com/TheFarLax/MandateWatch/blob/main/verification/studionet.json) |

## Description

DAO delegates and treasury reviewers need to know which governance decision authorized a specific payment. A single multisig batch may execute several budgets with the same token and payee. MandateWatch connects an exact Ethereum transfer log to closed Snapshot voting results, content-addressed proposal text, and the implementation payload published by the DAO.

GenLayer validators independently retrieve the evidence. The Intelligent Contract checks objective facts such as the Safe, transaction log, token, recipient, and amount. Validators interpret natural-language authorization, including whether an observed payment is one installment against a larger approved budget. The contract records a structured verdict with citations. Reviewers can submit counter-evidence to trigger a new assessment and inspect the earlier record.

The public-source workflow lets reviewers browse Snapshot governance and Ethereum receipts. On-chain assessments are scoped to Balancer DAO's documented Ethereum Mainnet Safe. Wallet writes publish assessment records on GenLayer Studionet. Treasury spending remains under the DAO's governance.

## Finalized evidence

| Case | Finding | On-chain evidence |
| --- | --- | --- |
| BIP-705 Grants Q4 top-up | Compliant. The receipt records 7,800 USDC and the published implementation identifies the same transfer. | [Assessment](https://explorer-studio.genlayer.com/tx/0x97890d582409893e8cd9a222bdb4d2d3e95feb194f7257e6ef41967e5f5e89a9) · [Ethereum transaction](https://etherscan.io/tx/0x92ad1b6f19590abba7c0cc781ae4ce787a82dc95f0d2618c629ddfa61eb715aa) |
| BIP-846 OpCo installment | Partially compliant. A 93,141.25 USDC installment was assessed against the approved 372,565 USDC total. | [Assessment](https://explorer-studio.genlayer.com/tx/0x02d01a531f2c9448c6cdc62c28709fe7f0db52e3375e9132eb96f9c0b0ed68cd) |
| Same Safe batch, different payload line | Insufficient evidence. The BIP-846 payload did not identify the other payment in the same batch. | [Assessment](https://explorer-studio.genlayer.com/tx/0x12a5176c244618b820f7caf859c7a3cc6da4900cb3554a80f22ee18f9c825185) |
| BIP-802 foundation funding | Compliant. The published specification identified a 237,600 USDC payment. | [Assessment](https://explorer-studio.genlayer.com/tx/0x9377b50e4d5650e1498b6e595d1f79614d7a1352b19e979ea247ab5ea625dde6) |
| BIP-705 BAL counter-evidence | Compliant after reassessment. The first submission omitted the proposal. The second supplied publicly verifiable authorization for the same 46,113 BAL leg. | [Original](https://explorer-studio.genlayer.com/tx/0x8f52cb829753a4cab67db11e84dd159ea256085e18f11d53fa511ad3eedaa918) · [Reassessment](https://explorer-studio.genlayer.com/tx/0x1984e8e1d23ffde14aedb6b4ea3cc3e82366a4aca49189b63be8aa0d1b321f9a) |

## How to review

1. Clone the public repository, run `npm ci` and `npm run dev`, and open the local URL printed by Vite. Reading finalized reports needs no wallet.
2. Select **Grants Q4 top-up** and follow the closed Snapshot vote to the Ethereum transfer and finalized assessment. Choose **Verify evidence** or **Export JSON** from the assessment view.
3. Compare **OpCo quarterly installment** with **OpCo product funding**. They share a token, recipient, and transaction hash, while the log indexes and corresponding implementation payloads differ.
4. Open the evidence above in the GenLayer Explorer. Run `npm run verify:live` to check deployed code and receipts against the release manifest.

## Scope and validation

The published records cover compliant, partially compliant, and insufficient-evidence outcomes. A missing proposal indicates the evidence is incomplete. The app relies on public Snapshot, IPFS, GitHub, and Ethereum endpoints, which may throttle requests. [Case studies](https://github.com/TheFarLax/MandateWatch/blob/main/docs/CASES.md) · [Deployment and limitations](https://github.com/TheFarLax/MandateWatch/blob/main/docs/DEPLOYMENT.md)
