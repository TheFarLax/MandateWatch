"""Collect only finalized public receipts from the separately stored test state."""
from pathlib import Path
from hashlib import sha256
import json
import sys

source = Path(sys.argv[1])
project = Path(__file__).resolve().parents[1]
deployment = json.loads((source / "studionet.json").read_text())
sha = sha256((project / "contracts" / "mandate_watch.py").read_bytes()).hexdigest()
assert deployment["source_sha256"] == deployment["onchain_source_sha256"] == sha
transactions, reports = [], []
order = ("review-grants-q4", "review-operations-q3", "review-same-batch", "review-foundation",
         "review-grants-q2", "review-grants-bal", "challenge-same-batch", "challenge-grants-bal", "wallet")
for label in ("deployment", *order):
    path = source / (label + ".json")
    if not path.exists():
        continue
    tx = json.loads(path.read_text())
    if tx.get("status") != "FINALIZED" or tx.get("execution") != "FINISHED_WITH_RETURN":
        continue
    if tx["contract_address"].lower() != deployment["contract_address"].lower():
        continue
    summarized = {key: tx[key] for key in ("label", "author", "hash", "status", "execution", "contract_address", "explorer_url")}
    if label != "deployment":
        if not tx.get("record"):
            continue
        record = tx["record"]
        assert record["schema"] == "mandatewatch/1"
        summarized["record_id"] = record["id"]
        if all(previous["id"] != record["id"] for previous in reports):
            reports.append(record)
    transactions.append(summarized)
assert transactions[0]["label"] == "deployment"
proof = {key: deployment[key] for key in ("network", "chain_id", "source_sha256", "onchain_source_sha256",
                                          "contract_address", "explorer_url", "studio_url", "config")}
proof.update(transactions=transactions, reports=reports)
(project / "verification" / "studionet.json").write_text(json.dumps(proof, indent=2, ensure_ascii=False) + "\n")
for record in reports:
    print(record["id"], record["verdict"], record["reason"], record["evidence"]["transfer"]["log_index"])
