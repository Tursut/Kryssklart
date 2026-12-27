import json
import tempfile
import unittest
from pathlib import Path

from prepare import prepare


class PreparationTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def sample(self, name="one", digest="a", edition="01", **changes):
        path = self.root / name
        path.mkdir()
        report = {
            "sha256": digest * 64,
            "issue_id": edition,
            "source_id": "demo",
            "candidates": 3,
            "skipped": 0,
        }
        (path / "report.json").write_text(json.dumps(report))
        (path / "skipped.jsonl").touch()
        with (
            (path / "observations.jsonl").open("w") as obs,
            (path / "evidence.jsonl").open("w") as evidence,
        ):
            for index in range(3):
                slot = {"row": index + 1, "column": 1, "direction": "across"}
                base = {"source_id": "demo", "puzzle_id": edition + "/p1/g1", "slot": slot}
                row = dict(
                    **base,
                    version=1,
                    clue="Över ån?",
                    normalized_clue="över ån",
                    answer="BRO",
                    length=3,
                    parser_version="test",
                    review="pending",
                    rights="unknown",
                )
                row.update(changes)
                print(json.dumps(row), file=obs)
                print(json.dumps(dict(**base, flags=[])), file=evidence)
        return path

    def test_duplicates_and_recompression(self):
        one = self.sample()
        two = self.sample("copy")
        three = self.sample("reprint", "b", "02")
        self.assertEqual(prepare([two, one]), prepare([one]))
        docs = prepare([three, one])["documents"]
        self.assertEqual(docs[0]["grids"][0]["fingerprint"], docs[1]["grids"][0]["fingerprint"])

    def test_bad_rows_and_permissions(self):
        for key, value in [
            ("length", 2),
            ("review", "verified"),
            ("rights", "public_index"),
            ("normalized_clue", "other"),
            ("answer", "abc"),
        ]:
            with self.subTest(key), self.assertRaises(ValueError):
                prepare([self.sample(name=key, **{key: value})])

    def test_missing_trace(self):
        path = self.sample()
        (path / "evidence.jsonl").write_text("")
        with self.assertRaises(ValueError):
            prepare([path])


if __name__ == "__main__":
    unittest.main()
