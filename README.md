# MandateWatch

MandateWatch helps DAO delegates, treasury teams and independent reviewers trace a public governance mandate to one executed Ethereum Safe payment. It combines Snapshot, content-addressed proposal records, published Safe payloads, Ethereum receipts and GenLayer consensus. A report includes the vote, selected log, available implementation evidence, validated citations and revision history.

**Hosted application** [MandateWatch](https://thefarlax.github.io/MandateWatch/)
**GenLayer registry** [Studionet contract](https://explorer-studio.genlayer.com/address/0x4BCc6acD31a028b486A4741e01eD4C339aF3d94a)
**Deployment** [Finalized Studio transaction](https://explorer-studio.genlayer.com/tx/0x9a63508aecb0de54461d872c784ac3444dcb5d34f9fb74eabde3e2f2e2a90997)

## Screen a proposed payment

Open **Risk screen** for the public Safe queue, cumulative evidence, and shareable advisory reports. [Workflow and replay examples](docs/RISK-SCREEN.md) · [Changelog](CHANGELOG.md)

## Review a real payment

1. Open **Review desk** and select **Grants Q4 top-up**. Move between **Governance vote**, **Safe transfer** and **Assessment**. Compare the closed vote with log 288 from the Ethereum receipt.
2. Under **Assessment**, use **Verify evidence** to compare the committed report with available public sources. **Export JSON** includes the record, Studionet chain ID and contract address.
3. Compare **OpCo quarterly installment** with **OpCo product funding**. Their token and recipient appear together in the same batch. Their distinct log indexes and published payloads show why they require different proposal candidates.
4. Open **Governance** to search public Snapshot spaces and inspect votes. Open **Treasury** to load executed Safe transactions or inspect an Ethereum transaction hash. **Find mandates** surfaces published case references and recent closed proposals that mention the recipient and token. Candidate matching is a lead for review.
5. For a new Balancer assessment, select the exact outgoing log, attach a Snapshot proposal if known, then submit with a funded EIP-1193 wallet on Studionet. A pending transaction exposes its explorer link and **Check status**. Existing cases open their finalized record.
6. From the latest report, submit counter-evidence using a different Balancer proposal with a published transfer match or an explicit transaction reference. Reassessment keeps the previous verdict accessible. The network can decline a write if validators cannot agree or reach the sources.

## Run locally

Use Node.js 22.12 or newer, Python 3.12, and Chromium for the browser test.

```sh
npm ci
npm run dev
npm test
npm run build
npm run test:browser

python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
genvm-lint check contracts/mandate_watch.py
python -m pytest tests -q
```

The Python tests fetch live public evidence and use the direct GenVM harness with simulated language-model answers. For browser tests, set `CHROMIUM_PATH` when Chromium is installed outside `/usr/bin/chromium`. Verify the released evidence with `npm run verify:live`. When HTTPS requires inherited proxy variables, use Node.js 24 with `node --use-env-proxy scripts/verify-live.mjs`.

## Brand assets

The source package includes the redesigned 512 px logo in `public/logo.png`, the 96 px app and browser icon in `public/brand.png`, and the two responsive WebP sizes of the review-desk artwork.

## Project documentation

- [Research, comparable tools and API probes](docs/RESEARCH.md)
- [Architecture, consensus and security](docs/ARCHITECTURE.md)
- [Real-world case studies and review exercises](docs/CASES.md)
- [Deployment, verification and release limitations](docs/DEPLOYMENT.md)
- [GenLayer Portal submission](public/PORTAL.md)

This release reads governance across Snapshot and assesses the documented Balancer Ethereum DAO Safe. The scoped results are evidence records for reviewers. Treasury decisions and downstream spending remain governed by the DAO.
