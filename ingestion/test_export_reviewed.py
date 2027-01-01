import unittest

from export_reviewed import build_index


class ExportTests(unittest.TestCase):
    def test_order_and_empty(self):
        self.assertEqual(build_index([]), "export const reviewed = new Map([]);\n")
        module = build_index([("husdjur", "HUND"), ("husdjur", "KATT")])
        self.assertIn('["husdjur","HUND KATT"]', module)

    def test_offline_script_safety(self):
        module = build_index([("</script>", "ORD")])
        self.assertNotIn("<", module)
        self.assertIn(r"\u003c/script>", module)

    def test_reject_broken_entries(self):
        for row in [("", "ORD"), ("lång", "ABCDEFGHIJK"), ("djur", "R?V")]:
            with self.assertRaises(ValueError):
                build_index([row])


if __name__ == "__main__":
    unittest.main()
