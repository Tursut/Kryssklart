"""Completely synthetic native PDF fixtures, generated in temporary storage."""

import tempfile
import unittest
from pathlib import Path

import pymupdf

from extract import extract, write_results
from geometry import Grid, Spread, join_spreads, turn
from reader import arrow_sources, join_lines, normalize


def puzzle(page, x=20, bad=False):
    # Rename two standard fonts in a test PDF. No publisher assets required.
    for font, name in [("helv", "BonCross-Sol"), ("cour", "BonCross-KeyCondenced")]:
        ref = page.insert_font(fontname=font)
        page.parent.xref_set_key(ref, "BaseFont", "/" + name)

    def label(r, c, text, key=False, offset=0):
        font, size = ("cour", 4) if key else ("helv", 11)
        width = pymupdf.get_text_length(text, fontname=font, fontsize=size)
        page.insert_text(
            (x + c * 24 + 12 - width / 2, 32 + r * 24 + size * 0.35 + offset),
            text,
            fontname=font,
            fontsize=size,
        )

    for r in range(4):
        for c in range(4):
            page.draw_rect((x + c * 24, 20 + r * 24, x + c * 24 + 24, 44 + r * 24))
    label(0, 0, "VÄG", True, -5)
    label(0, 0, "DJUR", True, 5)
    page.draw_line((x, 32), (x + 24, 32))
    label(2, 0, "LJUD", True)
    for j, char in enumerate("LED"):
        label(0, j + 1, char)
    for j, char in enumerate("RÄV"):
        label(1, j, char, key=(j == 1))
    for j, char in enumerate("Ö?A" if bad else "ÖRA"):
        label(2, j + 1, char)
    shape = page.new_shape()
    shape.draw_polyline([(x + 3, 44), (x + 3, 47), (x + 8, 47)])
    shape.draw_polyline([(x + 6, 46), (x + 8, 47), (x + 6, 48)])
    shape.finish(closePath=False)
    shape.commit()


class ExtractionTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "sample.pdf"

    def create_pdf(self, count=1, **options):
        with pymupdf.open() as doc:
            for i in range(count):
                puzzle(doc.new_page(), **options)
            doc.save(self.path)
        return extract(self.path, "synthetic", "edition")

    def test_native_split_and_turn(self):
        records, traces, _, _ = self.create_pdf()
        self.assertEqual(
            [(a["clue"], a["answer"]) for a in records],
            [("VÄG", "LED"), ("DJUR", "RÄV"), ("LJUD", "ÖRA")],
        )
        self.assertEqual(records[1]["slot"], {"row": 2, "column": 1, "direction": "across"})
        self.assertTrue(traces[1]["turned"])
        self.assertIn("small_letter", traces[1]["flags"])
        for record in records:
            self.assertEqual(record["review"], "pending")
            self.assertEqual(record["rights"], "unknown")
            self.assertEqual(record["length"], len(record["answer"]))

    def test_same_word_distinct_puzzles_and_replay(self):
        result = self.create_pdf(count=2)
        self.assertEqual(result, extract(self.path, "synthetic", "edition"))
        self.assertEqual(len(result[0]), 6)
        self.assertEqual(len({r["puzzle_id"] for r in result[0]}), 2)
        out = self.path.parent / "output"
        write_results(out, result)
        self.assertEqual(
            len((out / "observations.jsonl").read_text(encoding="utf-8").splitlines()), 6
        )
        with self.assertRaises(FileExistsError):
            write_results(out, result)

    def test_invalid_letter_never_completes_an_answer(self):
        records, _, problems, _ = self.create_pdf(bad=True)
        self.assertFalse(any(r["clue"] == "LJUD" for r in records))
        self.assertIn("unreadable_cell", [p["reason"] for p in problems])

    def test_unsupported_and_corrupt(self):
        with pymupdf.open() as doc:
            doc.new_page()
            doc.save(self.path)
        records, _, problems, _ = extract(self.path, "demo", "01")
        self.assertFalse(records)
        self.assertEqual(problems[0]["reason"], "no_supported_puzzles")
        self.path.write_bytes(b"broken")
        with self.assertRaises((RuntimeError, ValueError)):
            extract(self.path, "demo", "01")

    def test_direction_and_internal_bend(self):
        arrow = turn(
            [((10, 1), (12, 1)), ((12, 1), (12, 3)), ((11, 2), (12, 3)), ((12, 3), (13, 2))]
        )
        sources, bends = arrow_sources(
            Grid(0, 0, 10, 10, 5, 5), [arrow, ((16, 1), (19, 3), "down")]
        )
        self.assertEqual(sources[((0, 1), "down")], {(0, 0)})
        self.assertIn(((0, 1), "across"), bends)

    def test_spread(self):
        grids = [Grid(x, 0, 10, 10, 4, 4) for x in (0, 45, 120)]
        a, b = join_spreads(grids)
        self.assertIsInstance(a, Spread)
        self.assertEqual(a.position(50, 5), (0.5, 4.5))
        self.assertEqual(a.box(0, 3, 1, 2), [30, 0, 55, 10])
        self.assertEqual(b, grids[2])

    def test_bent_answer_is_not_truncated(self):
        with pymupdf.open() as doc:
            page = doc.new_page()
            puzzle(page)
            shape = page.new_shape()
            shape.draw_polyline([(108, 23), (112, 23), (112, 28)])
            shape.draw_polyline([(111, 26), (112, 28), (113, 26)])
            shape.finish(closePath=False)
            shape.commit()
            doc.save(self.path)
        records, _, problems, _ = extract(self.path, "demo", "01")
        self.assertNotIn("LED", [r["answer"] for r in records])
        self.assertIn("possible_bent_answer", [p["reason"] for p in problems])

    def test_two_puzzles_on_same_page(self):
        with pymupdf.open() as doc:
            page = doc.new_page()
            puzzle(page)
            puzzle(page, x=200)
            doc.save(self.path)
        records, _, _, _ = extract(self.path, "demo", "01")
        self.assertEqual(len(records), 6)
        self.assertEqual(len({r["puzzle_id"] for r in records}), 2)

    def test_normalization(self):
        self.assertEqual(normalize("”ÖVER  ÅN?”"), "över ån")
        self.assertEqual(join_lines(["SOM", "FÖR-", "SVANN"]), "SOM FÖRSVANN")
        self.assertEqual(join_lines(["EU-", "LAND"]), "EU-LAND")


if __name__ == "__main__":
    unittest.main()
