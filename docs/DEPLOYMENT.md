# Deployment and verification

## Networks

Ethereum Mainnet provides historical treasury evidence. GenLayer Studionet holds the assessment registry. The application reads public data and never writes to the DAO's Safe.

| Item | Verified value |
| --- | --- |
| GenLayer chain ID | 61999 |
| Registry | `0x4BCc6acD31a028b486A4741e01eD4C339aF3d94a` |
| Registry source SHA-256 | `db6af8c5fa2a15170ab33010d49cb4cd97882342f2fae44c6b025bcf51f64c71` |
| Deployment | [Finalized transaction](https://explorer-studio.genlayer.com/tx/0x9a63508aecb0de54461d872c784ac3444dcb5d34f9fb74eabde3e2f2e2a90997) |
| Hosted application | [MandateWatch](https://mandatewatch.speedykayak32.chatgpt.site) |

[Contract explorer](https://explorer-studio.genlayer.com/address/0x4BCc6acD31a028b486A4741e01eD4C339aF3d94a) · [Open in GenLayer Studio](https://studio.genlayer.com/contracts?import-contract=0x4BCc6acD31a028b486A4741e01eD4C339aF3d94a)

## Finalized examples

- [BIP-705 USDC top-up · Compliant](https://explorer-studio.genlayer.com/tx/0x97890d582409893e8cd9a222bdb4d2d3e95feb194f7257e6ef41967e5f5e89a9)
- [BIP-846 installment · Partially compliant](https://explorer-studio.genlayer.com/tx/0x02d01a531f2c9448c6cdc62c28709fe7f0db52e3375e9132eb96f9c0b0ed68cd)
- [Same Safe batch, different payload line · Insufficient evidence](https://explorer-studio.genlayer.com/tx/0x12a5176c244618b820f7caf859c7a3cc6da4900cb3554a80f22ee18f9c825185)
- [BIP-802 foundation funding · Compliant](https://explorer-studio.genlayer.com/tx/0x9377b50e4d5650e1498b6e595d1f79614d7a1352b19e979ea247ab5ea625dde6)
- [BAL leg without a proposal · Insufficient evidence](https://explorer-studio.genlayer.com/tx/0x8f52cb829753a4cab67db11e84dd159ea256085e18f11d53fa511ad3eedaa918)
- [BAL leg with BIP-705 counter-evidence · Compliant](https://explorer-studio.genlayer.com/tx/0x1984e8e1d23ffde14aedb6b4ea3cc3e82366a4aca49189b63be8aa0d1b321f9a)

The browser wallet smoke test used an EIP-1193 test provider to sign with a disposable Studionet account and checked finality, rendered the resulting assessment, and exported the report. [Finalized wallet write](https://explorer-studio.genlayer.com/tx/0xb8f55d04506591b93a24934bc7099e3c3bf978f63ee410a0b7fd095869589bfe)

Each finalized record and its receipt are in [`verification/studionet.json`](../verification/studionet.json). The BAL revision links its predecessor by report ID. The manifest covers successfully finalized assessments, and source digests can be checked against the deployed code and cited public endpoints with `npm run verify:live`.

## Deploy and verify a new instance

Upload `contracts/mandate_watch.py` in GenLayer Studio, choose Studionet, and deploy with an empty constructor. To reproduce with GenLayerJS, use a fresh scratch directory outside the repository.

```sh
node --use-env-proxy scripts/studionet.mjs /absolute/path/to/private-state deploy
node --use-env-proxy scripts/studionet.mjs /absolute/path/to/private-state review grants-q4
python scripts/collect-proof.py /absolute/path/to/private-state
npm run build
npm run verify:live
```

The deployment script keeps generated test signer keys in the private state directory. It resumes existing transactions by hash. The proof collector accepts successful public receipts and omits private material.

## Observed network limitations

Public archival endpoints can reject, throttle or transiently disagree. This occurred during some live attempts, including the BIP-573 exercise and the attempt to put the BIP-847 counter-candidate on-chain. The BIP-847 example stays as a public research case. The separate BIP-705 counter-evidence revision is finalized and demonstrates the on-chain transition. The application retains the transaction hash while pending and surfaces failed execution for retry or review. Snapshot vote weights rely on indexed scoring.

The emitted app supports five decision categories. Released evidence presently includes compliant, partially compliant and insufficient evidence. Adverse branches such as a linked overpayment and conflicting operative terms are exercised with explicitly synthetic local decision fixtures.
