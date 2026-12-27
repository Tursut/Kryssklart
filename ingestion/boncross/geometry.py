"""Find BonCross grids and small turn arrows in unrotated PDF coordinates."""

import itertools
from collections import Counter, defaultdict
from dataclasses import dataclass
from math import dist, floor
from statistics import median


@dataclass(frozen=True)
class Grid:
    left: float
    top: float
    dx: float
    dy: float
    columns: int
    rows: int

    def position(self, x, y):
        return (y - self.top) / self.dy, (x - self.left) / self.dx

    def contains(self, row, col):
        return 0 <= row < self.rows and 0 <= col < self.columns

    def box(self, row, col, height=1, width=1):
        x, y = self.left + col * self.dx, self.top + row * self.dy
        return [round(n, 3) for n in (x, y, x + width * self.dx, y + height * self.dy)]


def components(lines):
    """Connect short grid strokes. Their ends can stop just shy of a junction."""
    points = defaultdict(list)
    parent = list(range(len(lines)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i, (start, end) in enumerate(lines):
        for x, y in (start, end):
            a, b = floor(x), floor(y)
            for u in range(a - 1, a + 2):
                for v in range(b - 1, b + 2):
                    for j, p in points.get((u, v), ()):
                        if (
                            dist(p, (x, y)) < 0.4
                            and 0.75 < dist(*lines[j]) / dist(start, end) < 1.34
                        ):
                            parent[root(i)] = root(j)
            points[a, b].append((i, (x, y)))
    groups = defaultdict(list)
    for i, line in enumerate(lines):
        groups[root(i)].append(line)
    return groups.values()


def axis(coords):
    """Estimate pitch from repeated grid lines and refit across the whole axis."""
    groups = []
    for value in sorted(coords):
        if not groups or value - groups[-1][0] > 0.4:
            groups.append([])
        groups[-1].append(value)
    for fraction in (0, 0.22, 0.4):
        cutoff = fraction * max(map(len, groups), default=0)
        fit = fit_ticks([median(g) for g in groups if len(g) >= cutoff])
        if fit:
            return fit


def fit_ticks(ticks):
    if len(ticks) < 4:
        return
    pitch = median(b - a for a, b in itertools.pairwise(ticks))
    if pitch < 2:
        return
    count = round((ticks[-1] - ticks[0]) / pitch)
    if count < 3:
        return
    pitch = (ticks[-1] - ticks[0]) / count
    if all(abs((x - ticks[0]) / pitch - round((x - ticks[0]) / pitch)) < 0.08 for x in ticks):
        return ticks[0], pitch, count


def grids(lines):
    found = []
    for group in components(lines):
        # Picture frames and small inset borders can touch the lattice.
        pitch = median(dist(a, b) for a, b in group)
        group = [(a, b) for a, b in group if abs(dist(a, b) / pitch - 1) < 0.26]
        xs = axis(a[0] for a, b in group if a[0] == b[0])
        ys = axis(a[1] for a, b in group if a[1] == b[1])
        if xs and ys and 0.7 < xs[1] / ys[1] < 1.4:
            found.append(Grid(xs[0], ys[0], xs[1], ys[1], xs[2], ys[2]))
    return sorted(found, key=lambda g: (round(g.top, 1), g.left))


def turn(segments):
    # Three lines meet at the arrowhead, two at the elbow.
    points = []

    def snap(point):
        for other in points:
            if dist(point, other) < 0.03:
                return other
        points.append(point)
        return point

    segments = [(snap(a), snap(b)) for a, b in segments]
    degree = Counter(p for seg in segments for p in seg)
    if sorted(degree.values()) != [1, 1, 1, 2, 3]:
        return
    tip, elbow = [point for point, _ in degree.most_common(2)]
    tail = next(p for seg in segments if elbow in seg for p in seg if degree[p] == 1)
    if tip[1] == elbow[1] and tip[0] > elbow[0]:
        return tail, tip, "across"
    if tip[0] == elbow[0] and tip[1] > elbow[1]:
        return tail, tip, "down"


def vectors(page):
    lines, turns = [], []
    for path in page.get_drawings():
        items = path["items"]
        if len(items) == 1 and items[0][0] == "re":
            r = items[0][1]
            if 2 <= r.height < 40 and 0.7 < r.width / r.height < 1.4:
                edges = [tuple(p) for p in (r.tl, r.tr, r.br, r.bl, r.tl)]
                lines.extend(itertools.pairwise(edges))
            continue
        if path["type"] != "s" or len(items) not in (1, 4) or any(t[0] != "l" for t in items):
            continue
        segments = [(tuple(a), tuple(b)) for _, a, b in items]
        if len(segments) == 4:
            arrow = turn(segments)
            if arrow:
                turns.append(arrow)
        else:
            a, b = segments[0]
            if (a[0] == b[0] or a[1] == b[1]) and dist(a, b) >= 2:
                lines.append((a, b))
    return lines, turns


@dataclass(frozen=True)
class Spread(Grid):
    """Two aligned parts of one puzzle with a physical gutter in between."""

    seam: int
    gap: float

    def position(self, x, y):
        edge = self.left + self.seam * self.dx
        if edge + 0.05 * self.dx < x < edge + self.gap - 0.05 * self.dx:
            return -1, -1
        if x > edge + self.gap / 2:
            x -= self.gap
        return super().position(x, y)

    def box(self, row, col, height=1, width=1):
        box = super().box(row, col, height, width)
        if col >= self.seam:
            box[0] = round(box[0] + self.gap, 3)
        if col + width > self.seam:
            box[2] = round(box[2] + self.gap, 3)
        return box


def join_spreads(parts):
    """Only join near-aligned grids separated by less than a single cell."""
    remaining = sorted(parts, key=lambda g: g.left)
    while remaining:
        a = remaining.pop(0)
        for b in remaining:
            gap = b.left - a.left - a.columns * a.dx
            shift = (b.top - a.top) / a.dy
            if (
                0.2 < gap / a.dx < 0.95
                and abs(shift - round(shift)) < 0.08
                and abs(shift) <= 1.1
                and abs(a.rows - b.rows) <= 5
                and abs(a.dx / b.dx - 1) < 0.003
                and abs(a.dy / b.dy - 1) < 0.003
            ):
                remaining.remove(b)
                top = min(a.top, b.top)
                rows = max(
                    a.rows + round((a.top - top) / a.dy), b.rows + round((b.top - top) / a.dy)
                )
                yield Spread(a.left, top, a.dx, a.dy, a.columns + b.columns, rows, a.columns, gap)
                break
        else:
            yield a
