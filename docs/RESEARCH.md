# Research and design decisions

## The reconciliation problem

An approved vote, an implementation payload and an executed transfer answer three different questions. A voter can approve a quarterly budget, a Safe can execute several mandates in one batch, and the same token and recipient can appear on different lines. Even a successful execution does not reveal whether an invoice was delivered or whether the recipients used the funds as promised. The initial workflow serves delegates, treasury operations, DAO reporting teams and independent reviewers reconciling a public approval to a concrete payment.

Balancer is a useful launch profile because it describes Snapshot voting, publishes a Mainnet DAO Safe, and publishes transaction-builder payloads. BIP-846 and BIP-847 actually share a transaction, token and OpCo destination. Logs 117 and 81 carry different amounts and purposes. A hash-only, recipient-only or generic AI approach confuses these payments. BIP-705 and BIP-573 document separate BAL and USDC top-ups. BIP-802 distinguishes foundation funding from other payments batched by the same Safe. [Balancer governance process](https://docs.balancer.fi/concepts/governance/process.html) · [Balancer Safe registry](https://github.com/balancer/multisig-ops/blob/a2364b0380315e90dfcfe6e9d9ba9d986f6248a2/multisigs.md) · [BIP-846](https://forum.balancer.fi/t/bip-846-funding-for-the-balancer-opco-admin-ops-year-4/6582)

## Related tools

| Product | Role in a real workflow | MandateWatch boundary |
| --- | --- | --- |
| Snapshot | Publishes proposals, choices, voting scores and their content IDs. | Read the vote and immutable proposal. Determine whether its terms describe this Ethereum log. |
| Safe | Tracks multisig approvals, batches, executions and transfer indexing. | Use Safe for discovery and use the Ethereum receipt for success, token, sender, destination, amount and log identity. |
| Tally | Shows governance and execution for supported Governor contracts. | Focus on evidence-bound reconciliation of off-chain voting and a separately executed Safe payment. |
| GenLayer ecosystem | Uses Intelligent Contracts for externally evidenced decisions including arbitration and market resolution. | Use an immutable, inspectable signed-proposal and Safe evidence bundle and append-only reassessments. |

[Snapshot API](https://docs.snapshot.box/tools/api) · [Safe Transaction Service](https://docs.safe.global/core-api/transaction-service-overview) · [Tally documentation](https://docs.tally.xyz/) · [GenLayer ecosystem](https://www.genlayer.com/ecosystem)

## Public infrastructure probes

- Snapshot Hub GET/POST GraphQL read queries returned real proposals and publicly searchable spaces. The documented anonymous limit is 100 requests per minute. The app searches on demand and caches repeated reads. Closed, final votes with a known choice mapping and quorum are eligible for the launch assessment profile.
- Safe's current Mainnet API returned an account and executed batches without a key. Some repeated historical queries returned HTTP 429. Safe is a discovery source and its availability does not gate consensus. Explorer and direct transaction inputs remain available.
- Ethereum historical receipts returned through dRPC, MEV Blocker and Blockscout's Ethereum RPC. Some other free public endpoints returned null for the same old hashes. Blockscout's Mainnet API supplies independently indexed transaction metadata, a confirmation floor and the public cross-check. The contract uses fixed endpoints and historical evidence within explicit size bounds.
- Snapshot's gateway returned byte-addressed CIDv1 raw JSON for all launch votes. The generic ipfs.io gateway sometimes returned HTTP 403. Every accepted CID is decoded and verified against the downloaded bytes. The signed envelope is cross-checked with the Hub record's hash, author, message and voting window. The app does not replay Snapshot votes or recover the EIP-712 signer in GenVM.
- The GenLayer network and SDK references were checked against the installed tooling and latest npm metadata. Studionet provides the hosted GenVM and test GEN required by this contract. The underlying treasury activity remains Ethereum Mainnet. The frontend uses an EIP-1193 signer only for GenLayer writes.

[GenLayer networks](https://docs.genlayer.com/developers/networks) · [GenLayerJS](https://docs.genlayer.com/api-references/genlayer-js) · [Equivalence Principle](https://docs.genlayer.com/developers/intelligent-contracts/equivalence-principle) · [GenVM web access](https://docs.genlayer.com/developers/intelligent-contracts/features/web-access) · [Safe API keys and limits](https://docs.safe.global/core-api/how-to-use-api-keys) · [Ethereum JSON-RPC](https://ethereum.org/en/developers/apis/json-rpc/) · [IPFS content addressing](https://docs.ipfs.tech/concepts/content-addressing/)

## Launch scope and design changes

The launch registry covers Balancer's documented Mainnet DAO Safe and known token contracts. Governance browsing supports other public Snapshot spaces. Adding an assessed DAO requires reviewing its vote rules, Safe provenance and tokens. Membership in a Snapshot space or a vanity label alone establishes no treasury authority.

Assess one executed ERC-20 log at a time. The UI and contract distinguish a published payload that matches the observed transfer from a textual candidate. Missing or unrelated evidence yields insufficient evidence. A mismatch without an explicit execution link is not a violation. The launch registry pins official implementation files where their lineage is documented. GenLayer validators retrieve and match actual bytes and logs on demand.

The contract has an exact evidence phase and a separate interpretation phase. Validators compare canonical term type and base-unit amount and independently check literal citations. Contract code derives verdicts from those terms and Ethereum facts. The app links each report to independent sources and provides a challenge path with a new same-DAO candidate while retaining earlier records.
