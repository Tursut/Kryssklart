"""Generate a candidate static module from the private, reviewed-only view."""

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path


def build_index(rows):
    index = defaultdict(list)
    for clue, answer in rows:
        if not clue.strip() or not re.fullmatch("[A-ZÅÄÖ]{1,10}", answer):
            raise ValueError("Unexpected value in eligible_pairs")
        index[clue].append(answer)
    entries = [[key, " ".join(words)] for key, words in index.items()]
    # The offline builder inlines this module inside an HTML script element.
    data = json.dumps(entries, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    return "export const reviewed = new Map(" + data + ");\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="New candidate file outside the repository")
    path = parser.parse_args().destination
    if Path(__file__).resolve().parents[1] in path.resolve().parents:
        parser.error("Review the snapshot outside the repository before importing it into Supabase")
    import psycopg

    with psycopg.connect() as conn:
        with conn.transaction():
            conn.execute("set transaction read only")
            rows = conn.execute('''select normalized_clue, answer
                from puzzle_import.eligible_pairs
                order by normalized_clue collate "C", puzzles desc, answer collate "C"''')
            module = build_index(rows)
    with path.open("x", encoding="utf-8") as out:
        out.write(module)


if __name__ == "__main__":
    main()
