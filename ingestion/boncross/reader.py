"""Decode native BonCross cells. All internal cell indices are zero-based."""

import re
import unicodedata
from collections import defaultdict
from math import floor

import pymupdf

from geometry import Spread, grids, join_spreads, vectors

STEPS = {"across": (0, 1), "down": (1, 0)}
LETTER = re.compile("[A-ZÅÄÖ]")


def normalize(text):
    text = unicodedata.normalize("NFC", text).lower()
    return " ".join(text.lstrip(' ”"“«»').rstrip(' ”"“«»?!.,').split())


def join_lines(parts):
    # Preserve short hyphenated initialisms. Retain the source lines for review.
    result = ""
    for part in parts:
        if result.endswith("-") and part[0].isalpha():
            token = result.split()[-1][:-1]
            if token not in {"USA", "EU", "FN", "TV", "IT", "VD", "VM", "SM", "OS"}:
                result = result[:-1]
            result += part
        else:
            result = (result + " " + part).strip()
    return result


def characters(raw):
    for block in raw["blocks"]:
        for line in block.get("lines", []):
            for span in line["spans"]:
                font = span["font"]
                if "BonCross-Sol" in font:
                    kind = "letter"
                elif "BonCross-KeyConde" in font:
                    kind = "key"
                else:
                    continue
                glyphs = span["chars"]
                visible = [c["bbox"] for c in glyphs if c["c"].strip()]
                if not visible:
                    continue
                span_x = (visible[0][0], visible[-1][2])
                for char in glyphs:
                    if kind == "letter" and char["c"].isspace():
                        continue
                    x, y, u, v = char["bbox"]
                    yield (x + u) / 2, (y + v) / 2, kind, char["c"], span_x


def dividers(grid, lines):
    cuts = {}
    for (x, y), (u, v) in lines:
        if y != v or not 0.9 < abs(x - u) / grid.dx < 1.1:
            continue
        row, col = grid.position((x + u) / 2, y)
        if grid.contains(row, col) and 0.2 < row % 1 < 0.8 and 0.4 < col % 1 < 0.6:
            cuts[floor(row), floor(col)] = row % 1
    return cuts


def cells(grid, chars, cuts):
    contents = defaultdict(list)
    wide = set()
    for x, y, kind, char, (left, right) in chars:
        row, col = grid.position(x, y)
        if grid.contains(row, col):
            pos = floor(row), floor(col)
            if kind == "key" and char.strip():
                first = floor(grid.position(left + 0.06 * grid.dx, y)[1])
                last = floor(grid.position(right - 0.06 * grid.dx, y)[1])
                if 0 <= first < last < grid.columns and last == first + 1:
                    wide.add((pos[0], first))
            contents[pos].append((row % 1, col, kind, char))
    aliases = {}
    for r, c in sorted(wide):
        pos, other = (r, c), (r, c + 1)
        if pos not in contents or other not in contents or pos in cuts or other in cuts:
            continue
        if all(item[2] == "key" for item in contents[pos] + contents[other]):
            contents[pos].extend(contents.pop(other))
            aliases[other] = pos
    letters, clues, supplied, invalid = {}, {}, set(), set()
    for pos, items in contents.items():
        visible = [item for item in items if item[-1].strip()]
        if not visible:
            continue
        if len(visible) == 1 and pos not in cuts:
            y, x, kind, symbol = visible[0]
            if LETTER.fullmatch(symbol.upper()) and abs(x % 1 - 0.5) < 0.22 and abs(y - 0.5) < 0.24:
                letters[pos] = symbol.upper()
                if kind == "key":
                    supplied.add(pos)
                continue
        if any(kind == "letter" or "\ufffd" in c for _, _, kind, c in visible):
            invalid.add(pos)
            continue
        cut = cuts.get(pos, 1)
        parts = [[] for _ in range(2 if pos in cuts else 1)]
        for y, x, _, c in sorted(items):
            part = parts[int(y >= cut)]
            if not part or y - part[-1][0][0] > 0.065:
                part.append([])
            part[-1].append((y, x, c))
        texts = []
        for part in parts:
            rows = [
                "".join(t[2] for t in sorted(line, key=lambda t: t[1])).strip() for line in part
            ]
            texts.append([s for s in rows if s])
        if all(texts):
            clues[pos] = texts
        else:
            invalid.add(pos)
    return letters, clues, supplied, invalid, aliases


def arrow_sources(grid, turns):
    sources = defaultdict(set)
    bends = set()
    for tail, tip, direction in turns:
        r, c = grid.position(*tip)
        if not grid.contains(r, c):
            continue
        y, x = grid.position(*tail)
        # Extrapolate slightly beyond a side or corner to find the source cell.
        src = floor(y + 0.2 * (y - r)), floor(x + 0.2 * (x - c))
        dest = floor(r), floor(c)
        if src == dest:
            bends.add((dest, "across" if direction == "down" else "down"))
        elif max(abs(src[0] - dest[0]), abs(src[1] - dest[1])) == 1:
            sources[dest, direction].add(src)
    return sources, bends


def runs(letters, clues, arrows, invalid, aliases):
    by_clue = defaultdict(list)
    for r, c in sorted(letters):
        for direction, (dr, dc) in STEPS.items():
            previous = r - dr, c - dc
            if previous in letters:
                continue
            start = (r, c), direction
            explicit = arrows.get(start)
            if explicit and len(explicit) != 1:
                continue
            src = next(iter(explicit)) if explicit else previous
            src = aliases.get(src, src)
            if src not in clues:
                continue
            path = []
            at = r, c
            while at in letters:
                path.append(at)
                at = at[0] + dr, at[1] + dc
            if at not in invalid:
                by_clue[src].append((path, direction, bool(explicit)))
    return by_clue


def match_grid(grid, chars, lines, turns):
    cuts = dividers(grid, lines)
    letters, clues, supplied, invalid, aliases = cells(grid, chars, cuts)
    if len(invalid) > 0.12 * grid.rows * grid.columns:
        return
    if (
        len(letters) - len(supplied) < 3
        or sum(
            any(ch.isalpha() for part in parts for s in part for ch in s)
            for parts in clues.values()
        )
        < 2
    ):
        return
    arrows, bends = arrow_sources(grid, turns)
    choices = runs(letters, clues, arrows, invalid, aliases)
    matches, skipped = [], []

    def skip(pos, why):
        skipped.append(
            {"row": pos[0] + 1, "column": pos[1] + 1, "reason": why, "lines": clues.get(pos, [])}
        )

    for pos in sorted(invalid):
        skip(pos, "unreadable_cell")
    for pos, parts in sorted(clues.items()):
        r, c = pos
        slots = choices[pos]
        # Singletons at perpendicular crossings need not be real entries.
        if len(slots) > len(parts):
            longer = [s for s in slots if len(s[0]) > 1 or s[2]]
            if len(longer) == len(parts):
                slots = longer
        if len(slots) != len(parts):
            skip(pos, "ambiguous_starts" if slots else "missing_start")
            continue
        # The upper compartment normally points right, or to the upper start.
        slots.sort(key=lambda s: (s[0][0][0], -s[0][0][1], s[1]))
        for i, (rows, (path, direction, turned)) in enumerate(zip(parts, slots)):
            if any((cell, direction) in bends for cell in path):
                skip(pos, "possible_bent_answer")
                continue
            clue = join_lines(rows)
            if not normalize(clue) or not any(ch.isalpha() for ch in clue):
                skip(pos, "non_text_clue")
                continue
            answer = "".join(letters[cell] for cell in path)
            y, x = path[0]
            flags = []
            if isinstance(grid, Spread) and min(c, x) < grid.seam <= max(c, path[-1][1]):
                flags.append("gutter")
            width = 2 if pos in aliases.values() else 1
            if width == 2:
                flags.append("wide_clue")
            if supplied.intersection(path):
                flags.append("small_letter")
            if len(answer) == 1:
                flags.append("singleton")
            if len(answer) > 10:
                flags.append("long_answer")
            if any(line.endswith("-") for line in rows[:-1]):
                flags.append("hyphen")
            if turned and len(parts) == 2:
                flags.append("split_turn")
            cut = cuts.get(pos, 1)
            evidence = {
                "lines": rows,
                "clue_row": r + 1,
                "clue_column": c + 1,
                "compartment": ["upper", "lower"][i] if len(parts) == 2 else "full",
                "clue_box": grid.box(r if not i else r + cut, c, cut if not i else 1 - cut, width),
                "answer_box": grid.box(y, x, path[-1][0] - y + 1, path[-1][1] - x + 1),
                "turned": turned,
                "flags": flags,
            }
            matches.append(
                ({"row": y + 1, "column": x + 1, "direction": direction}, clue, answer, evidence)
            )
    # Some layouts reuse one set of clues for two grids. Do not assign
    # their rows by proximity when most cells cannot be mapped uniquely.
    if len(skipped) > max(4, len(clues) * 0.35):
        return
    return matches, skipped


def read_page(page):
    lines, turns = vectors(page)
    # Clipped copies on facing pages otherwise double the visible letters.
    flags = pymupdf.TEXT_MEDIABOX_CLIP | pymupdf.TEXT_INHIBIT_SPACES
    chars = list(characters(page.get_text("rawdict", flags=flags)))
    for grid in join_spreads(grids(lines)):
        yield grid, match_grid(grid, chars, lines, turns)
