# Treasury risk screening

## Review workflow

Open **Risk screen**. Choose a pending Safe service hash, an Ethereum receipt and log index, or the explicitly labelled counterfactual replay mode. A nominated proposal is treated as a lead. The registry independently discovers applicable Balancer Snapshot evidence. Review the warning, candidate proposals, ledger and literal authorization clauses before making a signing decision. Copy the permanent report link or export JSON with the record fingerprint. The separate legacy review desk continues to read the first registry and its historical cases. The browser retries failed indexed inspections against finalized Ethereum RPC receipts.

## What is independently checked

- A historical candidate is pinned to a successful Safe execution and outgoing ERC-20 log. A pending candidate uses the public Safe Transaction Service. Validators recompute its Safe hash through an Ethereum `eth_call` at a recent finalized block and read the Safe nonce. The service can retain queued transactions whose nonce is already consumed. The screen supports direct ERC-20 transfers and bounded MultiSend Call Only decoding. Unsupported calls and uninspected legs hold the advisory decision.
- Snapshot supports dated, closed-proposal queries. Its public schema did not accept a body substring filter in the feasibility probe. The contract scans up to two pages of 45 full proposal bodies in a fixed 90-day window and checks exact token and recipient addresses. It examines separate proposals that refer to a relevant BIP and use amendment or replacement language. Up to six relevant candidates are fetched by ID; the verified CIDv1 bytes must match the authoritative fields. Discovery records its window, candidate IDs and limits. Governance outside that window, missing documents and unrecognized references can still matter.
- The ledger queries outgoing and incoming events separately for public archive compatibility. It scans matching Ethereum logs from the proposed vote snapshot block to the selected block, with a bounded archive range. It checks native log identity and deduplicates by transaction hash and log index. The exact selected historical log is counted once. Other matching amounts are attributed only where one reviewed payload matches. Unattributed payments are shown separately. Refund candidates stay uncredited until a reviewer establishes their purpose. The matching amount is an attribution lead, since two payments can have identical parameters.
- GenLayer independently reproduces the scoped external evidence. Validators interpret the verified proposal for fixed payments, caps or installments using literal citations. Deterministic checks then compare the candidate and matching spend to the quoted limit. Unsupported sources, conflicting candidates, unresolved nonce and insufficient budget history remain review reasons. The receipt has no equivalent of an Ethereum spending approval.

The beta is limited to the documented Balancer Safe, whole raw amounts, supported tokens, and public information. USD conversion, indirect delegation, payments from other Safes, reimbursements and arbitrary modules need reviewer verification. Explicit ISO expiry language is checked when found. Unstructured terms, other schedules and informal restrictions need review. Snapshot vote weights rely on publicly indexed final results. An archive provider may reject a bounded historical query or the validators may disagree. A held or undetermined result is a reason to seek evidence, with no allegation against the DAO.

## Reproduce the cases

- **BIP-705 replay.** The actual Grants payment at log 288 was 7,800 USDC. Counterfactual replay adds one more identical payment to the real matching history. The projected amount is 15,600 USDC against the one-off quoted authorization. No duplicate payment is alleged. [Ethereum receipt](https://etherscan.io/tx/0x92ad1b6f19590abba7c0cc781ae4ce787a82dc95f0d2618c629ddfa61eb715aa) · [Snapshot decision](https://snapshot.box/#/s:balancer.eth/proposal/0xafca9352e403cf6ddb5a1f99f2ba2f364f5facf7c60ce93415aae1516576f55c)
- **OpCo shared batch.** One Ethereum execution shows 80,490 USDC and 93,141.25 USDC to the same payee. Ethereum also returns a third 122,500 USDC log with the same token and recipient in that block. Review a single candidate against independently discovered mandates and check which amounts can be attributed. [Ethereum receipt](https://etherscan.io/tx/0x1abd666016169e708ad1df70ec72c9911717c7e2c09dae82028fcfb065086d52)
- **Public Safe queue.** The service exposes a BAL transfer under an old nonce. Inspect the pinned report before assuming a service record marked pending remains executable. [Safe transaction service record](https://api.safe.global/tx-service/eth/api/v1/multisig-transactions/0x1349d60ed3170625c62f1c2398dee48d163e59ad78f37c71a12c95b930ae8aff/)

## Adoption and feedback

Start with Balancer delegates and independent treasury reviewers who already compare Snapshot records against Safe batches. Trial the tool on upcoming signing sessions and ask reviewers which warnings changed the next step. Use the site's GitHub issue link to report a missing mandate, confusing finding or public data error with the report ID and public sources. Never paste private signing information or DAO documents. The app emits no hosted visitor analytics. Reviewers can record locally which warnings prompted verification and add adjudicated examples to a voluntary public issue. Usage, users and outcomes have not been measured.

## References

- [Safe Transaction Service API](https://docs.safe.global/core-api/api-safe-transaction-service)
- [Ethereum JSON-RPC](https://ethereum.org/en/developers/apis/json-rpc/#eth_getlogs)
- [Snapshot API](https://docs.snapshot.box/tools/api)
- [GenLayer web access](https://docs.genlayer.com/developers/intelligent-contracts/features/web-access)
- [GenLayer equivalence](https://docs.genlayer.com/developers/intelligent-contracts/equivalence-principle)

## Deployment and testing

The current risk deployment is on Studionet. Three case transactions finalized. Recheck the deployed code bytes and report fingerprints with `node --use-env-proxy scripts/verify-risk.mjs`. The earlier risk test deployment exposed an archive provider that rejected combined incoming/outgoing topic arrays. The release uses separate queries and reproduced the real ledger before finalizing the replay result. The original single-transfer registry stays accessible. [Current evidence manifest](../verification/risk.json) · [Portal and case links](../public/PORTAL.md)

The direct contract tests cover duplicate log rejection, separate refund accounting, Safe call bounds, conflicting model evidence and simple fixture inputs. Two legacy transaction index entries come from archived public Blockscout responses because the live index intermittently returned HTTP 500. The underlying Ethereum transfer identities were independently checked during the live risk transactions.
