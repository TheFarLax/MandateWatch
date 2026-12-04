# MandateWatch · GenLayer Portal submission

**Title** MandateWatch — DAO treasury risk screening before signing

**Category** DAO governance and treasury accountability

**One-liner** Check the public Safe queue, discover applicable mandates, and warn when a proposed payment would exceed or duplicate a documented authorization.

## Description

MandateWatch helps treasury signers and DAO delegates verify a proposed payment against evidence they did not select themselves. It checks public Safe requests against Ethereum, searches original Balancer Snapshot proposals, verifies their signed-message content against IPFS identifiers, and inspects historical ERC-20 transfers. When a batch contains several transfers with the same token and recipient, the report separates matching, other-mandate, and unattributed amounts. Inbound transfers are shown without automatically crediting them to the budget.

GenLayer validators independently retrieve the scoped evidence and interpret operative authorization language, including distinctions between one-off payments and installments. The Intelligent Contract publishes a fingerprinted advisory assessment with the payment ledger, exact cited clauses, warnings, and an append-only challenge trail. Signers retain control over external transactions. The live release covers the documented Balancer Ethereum Safe.

## Verified demonstrations

- **Counterfactual BIP-705 replay.** The real 7,800 USDC payment was counted once. A simulated repeat projected 15,600 USDC against the quoted 7,800 USDC one-off authorization. The finalized report flags a possible duplicate and projected overspend. The simulation adds no actual Ethereum transaction. [Report](https://thefarlax.github.io/MandateWatch/#risk/f1f9ed2e504377cc67fd564d6672bdde85c1c1e58e23c6071afb8b022d65d03d) · [Explorer](https://explorer-studio.genlayer.com/tx/0xa56ebdfa2bc685d9a49ea192bd690e75e3a491a875df5c9ff35579e13dc97157)
- **Real OpCo batch.** With BIP-847 nominated for log 117 as a review exercise, the contract independently identified BIP-846 as the better evidenced match. It surfaced three same-pair transfer logs and left the 122,500 USDC line unattributed. The receipt makes no allegation of misuse. [Report](https://thefarlax.github.io/MandateWatch/#risk/0c0662b63e5aaf446f9c91f5ada6d52f4edc8b40fda416398b27ed26c5b16fa5) · [Explorer](https://explorer-studio.genlayer.com/tx/0x0a2b01156dd7f8eb4f04ae41c4bb081040c107fb6c73c52450c85992e28b5789)
- **Real public Safe queue.** An observed service record remained marked pending despite an old nonce. The on-chain advisory held after checking the Safe hash and nonce at a finalized Ethereum block. [Report](https://thefarlax.github.io/MandateWatch/#risk/7e3640f13445687f047710b20637ed11af0d7aa9766f67e6da56e4197e38a91e) · [Explorer](https://explorer-studio.genlayer.com/tx/0xf57839862a92db0bbe330e165ff43011df95813398f55d7114d19e55cc95786c)

Open **Risk screen** and choose one of the published reports. Inspect the scope, the deduplicated transfer logs, and the verified source links. No wallet is required to read or share a finalized report.

## Links

- [GitHub Pages](https://thefarlax.github.io/MandateWatch/) · [GitHub repository](https://github.com/TheFarLax/MandateWatch) · [Logo](https://thefarlax.github.io/MandateWatch/logo.png)
- [Risk registry on Studionet, chain 61999](https://explorer-studio.genlayer.com/address/0x53c76Cf3E3C3d27B339722501da13d1eC75DcE47) · [Finalized deployment](https://explorer-studio.genlayer.com/tx/0x94c59fe0e186824ef76a435611277d21a62050aea3835cf8fd6a26c72d787993)
- [Risk workflow and limits](https://github.com/TheFarLax/MandateWatch/blob/main/docs/RISK-SCREEN.md) · [Evidence manifest](https://github.com/TheFarLax/MandateWatch/blob/main/verification/risk.json) · [Original assessment registry](https://explorer-studio.genlayer.com/address/0x4BCc6acD31a028b486A4741e01eD4C339aF3d94a)
