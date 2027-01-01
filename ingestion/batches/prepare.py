"""Validate private extraction folders before opening a database connection."""

import hashlib
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = ROOT / "contracts/clue-observation.v1.schema.json"
VALIDATOR = Draft202012Validator(json.loads(SCHEMA.read_text(encoding="utf-8")))


def encode(data):
    return json.dumps(
        data, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False
    )


def normalize(clue):
    text = unicodedata.normalize("NFC", clue).lower()
    return " ".join(text.lstrip(' ”"“«»').rstrip(' ”"“«»?!.,').split())


def identity(row):
    slot = row["slot"]
    return row["puzzle_id"], slot["row"], slot["column"], slot["direction"]


def read_lines(path):
    with path.open(encoding="utf-8") as f:
        for line in f:
            yield json.loads(line)


def document(folder):
    report = json.loads((folder / "report.json").read_text(encoding="utf-8"))
    source, edition = report["source_id"], report["issue_id"]
    if (
        not source.strip()
        or not edition.strip()
        or not re.fullmatch("[a-f0-9]{64}", report["sha256"])
    ):
        raise ValueError("Invalid source, edition or PDF digest")
    if sum(1 for _ in read_lines(folder / "skipped.jsonl")) != report["skipped"]:
        raise ValueError("Missing exclusion records")
    traces = {}
    for trace in read_lines(folder / "evidence.jsonl"):
        key = identity(trace)
        if key in traces or trace["source_id"] != source:
            raise ValueError("Repeated or mismatched evidence")
        traces[key] = trace
    groups = defaultdict(list)
    versions = set()
    for pos, row in enumerate(read_lines(folder / "observations.jsonl"), 1):
        if not VALIDATOR.is_valid(row):
            raise ValueError(f"Invalid v1 record at line {pos}")
        pid, r, c, direction = key = identity(row)
        trace = traces.pop(key, None)
        if (
            row["source_id"] != source
            or not pid.startswith(edition + "/")
            or not trace
            or row["length"] != len(row["answer"])
            or row["normalized_clue"] != normalize(row["clue"])
            or row["review"] != "pending"
            or row["rights"] != "unknown"
        ):
            raise ValueError(f"Inconsistent or pre-approved record at line {pos}")
        versions.add(row["parser_version"])
        evidence = {
            k: v
            for k, v in trace.items()
            if k not in ("source_id", "puzzle_id", "slot", "grid_box")
        }
        groups[pid].append(
            [r, c, direction, row["clue"], row["normalized_clue"], row["answer"], evidence]
        )
    if traces or sum(map(len, groups.values())) != report["candidates"] or len(versions) != 1:
        raise ValueError("Incomplete extraction or mixed parser versions")
    grids = []
    for pid, rows in sorted(groups.items()):
        rows.sort()
        # Exclude compression, absolute page coordinates, casing and editorial IDs.
        layout = [row[:3] + row[4:6] for row in rows]
        if len(rows) < 3:
            # One repeated clue is not sufficient to identify a repeated crossword.
            layout.append([source, pid])
        fingerprint = hashlib.sha256(encode(layout).encode()).hexdigest()
        grids.append({"local": pid, "fingerprint": fingerprint, "rows": rows})
    return {
        "source": source,
        "edition": edition,
        "sha256": report["sha256"],
        "parser": versions.pop(),
        "skipped": report["skipped"],
        "grids": grids,
    }


def prepare(folders):
    docs = {}
    for folder in folders:
        doc = document(folder)
        previous = docs.setdefault(doc["sha256"], doc)
        if previous != doc:
            raise ValueError("Two versions of the same PDF in this batch require review")
    count = sum(len(grid["rows"]) for doc in docs.values() for grid in doc["grids"])
    if count == 0:
        raise ValueError("Empty batch")
    return {"count": count, "documents": [docs[k] for k in sorted(docs)]}
