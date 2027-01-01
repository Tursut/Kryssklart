"""Local PDF to pending Kryssklart observations. No remote services."""

import argparse
import hashlib
import json
import sys
import tempfile
from pathlib import Path

import pymupdf

from reader import normalize, read_page


def extract(path, source_id, issue_id):
    """Use a stable editorial identifier, never the compressed file hash, for slots."""
    records, evidence, problems, pages = [], [], [], []
    with path.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    with pymupdf.open(path) as doc:
        if not doc.is_pdf or doc.needs_pass:
            raise ValueError("Expected an unlocked PDF")
        for page in doc:
            number = page.number + 1
            accepted = 0
            grids = sorted(read_page(page), key=lambda pair: (round(pair[0].top, 1), pair[0].left))
            for grid, parsed in grids:
                area = grid.box(0, 0, grid.rows, grid.columns)
                if not parsed or not parsed[0]:
                    problems.append(
                        {"page": number, "grid_box": area, "reason": "unsupported_grid"}
                    )
                    continue
                accepted += 1
                puzzle_id = f"{issue_id}/p{number}/g{accepted}"
                base = {"source_id": source_id, "puzzle_id": puzzle_id}
                context = dict(**base, page=number, grid_box=area)
                matches, skipped = parsed
                for problem in skipped:
                    problems.append(dict(**context, **problem))
                for slot, clue, answer, trace in matches:
                    records.append(
                        dict(
                            version=1,
                            **base,
                            slot=slot,
                            clue=clue,
                            normalized_clue=normalize(clue),
                            answer=answer,
                            length=len(answer),
                            parser_version="boncross-1",
                            review="pending",
                            rights="unknown",
                        )
                    )
                    evidence.append(dict(**context, slot=slot, **trace))
            if not accepted:
                problems.append({"page": number, "reason": "no_supported_puzzles"})
            pages.append({"page": number, "detected_regions": len(grids), "parsed_grids": accepted})
    report = {
        "source_id": source_id,
        "issue_id": issue_id,
        "sha256": digest,
        "pages": pages,
        "candidates": len(records),
        "skipped": len(problems),
    }
    return records, evidence, problems, report


def write_results(dest, result):
    records, evidence, problems, report = result
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        raise FileExistsError("Choose a new output directory")
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        stage = Path(tmp) / "results"
        stage.mkdir(mode=0o700)
        for name, rows in [
            ("observations", records),
            ("evidence", evidence),
            ("skipped", problems),
        ]:
            with (stage / f"{name}.jsonl").open("w", encoding="utf-8") as f:
                for row in rows:
                    print(json.dumps(row, ensure_ascii=False), file=f)
        (stage / "report.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        stage.rename(dest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("--source", required=True, help="Stable publication ID")
    parser.add_argument("--issue", required=True, help="Stable edition ID within the publication")
    parser.add_argument(
        "--out", required=True, type=Path, help="New private directory outside the checkout"
    )
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    if root in args.out.resolve().parents or args.out.resolve() == root:
        parser.error("Write private results outside the repository")
    if not args.source.strip() or not args.issue.strip():
        parser.error("Both identifiers must be nonempty")
    try:
        result = extract(args.pdf, args.source.strip(), args.issue.strip())
        write_results(args.out, result)
    except (OSError, ValueError, RuntimeError) as err:
        print(f"Extraction failed: {err}", file=sys.stderr)
        return 1
    print(json.dumps(result[-1], ensure_ascii=False))
    return 0 if result[0] else 2


if __name__ == "__main__":
    sys.exit(main())
