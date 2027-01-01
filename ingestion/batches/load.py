"""Inspect a delivery by default. Write only with --commit and a configured libpq connection."""

import argparse
import json
from pathlib import Path

from prepare import encode, prepare


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folders", nargs="+", type=Path)
    parser.add_argument("--commit", action="store_true")
    args = parser.parse_args()
    payload = prepare(args.folders)
    print(
        json.dumps(
            {
                "files": len(payload["documents"]),
                "observations": payload["count"],
                "duplicate_files": len(args.folders) - len(payload["documents"]),
            }
        )
    )
    if args.commit:
        import psycopg

        with psycopg.connect() as conn:
            result = conn.execute(
                "select * from puzzle_import.ingest(%s::jsonb)", (encode(payload),)
            ).fetchone()
        print(json.dumps(dict(zip(("batch", "received", "added", "replay"), result, strict=True))))


if __name__ == "__main__":
    main()
