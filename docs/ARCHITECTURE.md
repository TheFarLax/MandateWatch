# Architecture and security

## Components

| Layer | Responsibility |
| --- | --- |
| Browser | DAO and proposal discovery, Safe history, Ethereum log inspection, candidate suggestions, evidence visualization, wallet signing, downloads and finality tracking. |
| Snapshot and IPFS | Closed-vote metadata and immutable proposal message bytes. The stored body hash identifies the exact interpreted proposal. |
| Ethereum archive RPC and indexed data | Selects the exact outgoing ERC-20 event. Checks the emitting token, Safe success event, block identity, amount and recipient. |
| Balancer multisig-ops | Supplies pinned implementation payloads when the launch registry has a verified locator. Multiple proposals in a batch can involve the same two addresses. |
| GenLayer Studionet | Independently re-fetches evidence, interprets approval language, applies verdict rules and stores immutable reports with a current case head. |

The app serves a static build with no privileged backend, project API key, key custody or role that can edit verdicts. Browser writes use the selected EIP-1193 account and a quoted Studionet fee. Reads use finalized state.

## Evidence and decision

1. **Identify a transfer.** A case is the registered DAO space, authorized Safe address, Ethereum transaction hash and block log index. Only supported tokens and direct successful Safe executions qualify. Contract independence comes from external retrieval and exact canonical comparison, with an archive RPC for the receipt and a separate index confirmation check. Dynamic confirmation counts and provider response wrappers stay outside the fingerprint.
2. **Establish approval.** Compare the Snapshot Hub proposal against the CIDv1 SHA-256 bytes, author, message hash, choices, body and voting window. Require a supported final weighted/basic vote and a positive score reaching the published quorum and above the opposing score. This conservative gate can leave some valid votes outside the assessment profile. It does not independently replay vote weights, signatures or every DAO-specific voting rule.
3. **Check implementation.** Read the associated immutable public file where the reviewed registry supplies a locator. Check chain, source Safe, token, recipient and raw amount. An unrelated log leaves an evidentiary gap. A generic text-only match is a consistency finding for the selected fields, and does not establish unique execution attribution.
4. **Interpret the mandate.** Models independently extract an exact amount, cap, staged total, conflicting terms or a missing link. The contract accepts allowlisted outcomes and exact literal citations, checks amounts, addresses and relevant cadence language, and compares the canonical term type and base-unit amount. Different valid quotations can support the same term.
5. **Derive and commit.** Deterministic rules apply the terms to the selected token amount. A linked amount above a clear limit can yield non-compliant. A matching staged payment smaller than the stated total gives partial coverage. A case without evidence remains insufficient. A conflict in operative terms can be ambiguous. Source failure or validator disagreement leaves state unchanged.
6. **Reassess.** A challenge nominates different public proposal evidence for the same immutable transfer. The expected report ID must still be the case head. The new candidate must establish a unique published payload match or name the execution, and the authorization decision must reach an evidentiary verdict. Repeated candidates, stale heads and insufficient counter-evidence are rejected. A successful revision points to its prior report.

## Security model

- Every outgoing request has a fixed origin. User inputs are bounded identities, never arbitrary URLs. Responses have size limits. Unsupported assets, nonmatching log addresses and malformed token quantities cannot create a record.
- Proposal and execution content is untrusted data, delivered within a structured prompt. Literal quotation containment, fixed decision enums, numeric and address checks and independent validator agreement constrain the model. This reduces prompt injection risk while leaving model error and upstream integrity as residual risks.
- Ledger state is append-only and the history is verifiable with canonical SHA-256 digests. Vote eligibility and payment matching rely on the declared reviewed Balancer profile rather than DAO self-claims.
- The frontend renders all external text using text nodes. It preserves big integer quantities for display and validates evidence-link hosts. It neither requests Ethereum approvals nor sends treasury funds.
- A document can prove approved conditions without proving off-chain invoices, delegation or future compliance. Reviews may find a matching transfer while other conditions remain outside the case. The product cannot detect unrecorded arrangements.

## Treasury risk update

[Independent discovery, pending Safe identity and ledger scope](RISK-SCREEN.md).

## Roadmap

Add reviewed DAO profiles with explicit vote and Safe-authority rules. Extend support to timed streams, L2 settlement, DAO modules and cumulative spending with deduplication. Improve portability with a separate signed-vote replay verifier and additional independent archival sources. Support structured counter-evidence for an amendment, competing approved mandates, delivery records and recipient-level accounting.
