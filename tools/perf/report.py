#!/usr/bin/env python3
"""A one-page, shareable HTML report (graphs, no internet needed) from a k6 JSON result file.

    python3 tools/perf/report.py tools/perf/results/checkout-<time>.json [report.html]

Only timings and counts go into the report: no addresses, account names or order numbers.
"""
import html
import json
import sys
from collections import defaultdict
from datetime import datetime

STEPS = [("cart", "Add to cart", 1.5), ("summary", "Review order", 3.0), ("place", "Place order", 5.0),
         ("home", "Home page", 1.2), ("search", "Search", 1.2), ("product", "Product page", 1.2)]
TARGET = {key: limit for key, _, limit in STEPS}


def pct(values, q):
    if not values:
        return 0.0
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(len(ordered) * q))]


def read(path):
    data = {"placed": [], "failed": 0, "order": [], "steps": defaultdict(list), "errors": 0, "requests": [], "users": 0,
            "first": None, "last": None,
            "vus": [], "place": [], "timed": [], "failures": [], "reasons": defaultdict(int)}
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            row = json.loads(line)
            if row.get("type") != "Point":
                continue
            metric, value = row["metric"], row["data"]["value"]
            tags = row["data"].get("tags") or {}
            # "2026-12-29T04:00:00.123456789+01:00": whole seconds are enough, and the offset is the same on every row.
            at = datetime.strptime(row["data"]["time"][:19], "%Y-%m-%dT%H:%M:%S")
            data["first"] = min(data["first"] or at, at)
            data["last"] = max(data["last"] or at, at)
            if metric == "orders_placed":
                data["placed"].append(at)
            elif metric == "orders_failed":
                data["failed"] += int(value)
                data["failures"].append(at)
                data["reasons"][tags.get("reason", "not recorded")] += int(value)
            elif metric == "order_time":
                data["order"].append((at, value / 1000))
            elif metric == "vus":
                data["users"] = max(data["users"], int(value))
                data["vus"].append((at, int(value)))
            elif metric == "http_req_duration" and tags.get("step"):
                data["steps"][tags["step"]].append(value / 1000)
                data["requests"].append((at, value / 1000))
                data["timed"].append((at, tags["step"], value / 1000))
                if tags["step"] == "place":
                    data["place"].append((at, value / 1000))
                status = tags.get("status", "200")
                if status == "0" or status >= "400":
                    data["errors"] += 1
    return data


def chart(points, title, unit, note):
    """A single line over time (seconds since the start), as inline SVG."""
    if not points:
        return ""
    width, height, left, right, top, bottom = 760, 250, 52, 16, 14, 34
    xmax = max(x for x, _ in points) or 1
    peak = max(y for _, y in points) or 1
    ymax = peak * 1.15

    def sx(x):
        return left + (width - left - right) * x / xmax

    def sy(y):
        return height - bottom - (height - top - bottom) * y / ymax

    grid = "".join(
        f'<line x1="{left}" x2="{width - right}" y1="{sy(ymax * i / 4):.1f}" y2="{sy(ymax * i / 4):.1f}" class="grid"/>'
        f'<text x="{left - 8}" y="{sy(ymax * i / 4) + 4:.1f}" text-anchor="end">{ymax * i / 4:.{1 if ymax < 10 else 0}f}</text>'
        for i in range(5))
    ticks = "".join(
        f'<text x="{sx(xmax * i / 4):.1f}" y="{height - 14}" text-anchor="middle">{int(xmax * i / 4 // 60)}:{int(xmax * i / 4 % 60):02d}</text>'
        for i in range(5))
    line = " ".join(f"{sx(x):.1f},{sy(y):.1f}" for x, y in points)
    dots = "".join(f'<circle cx="{sx(x):.1f}" cy="{sy(y):.1f}" r="3"><title>{y:.1f} {unit} at {int(x)}s</title></circle>'
                   for x, y in points) if len(points) <= 80 else ""
    return (f'<section><h2>{html.escape(title)}</h2><p class="note">{html.escape(note)}</p>'
            f'<svg viewBox="0 0 {width} {height}" role="img" aria-label="{html.escape(title)}">{grid}{ticks}'
            f'<polyline points="{line}"/>{dots}</svg></section>')


def buckets(samples, start, size, combine):
    grouped = defaultdict(list)
    for at, value in samples:
        grouped[int((at - start).total_seconds() // size)].append(value)
    return [(i * size, combine(grouped.get(i, []))) for i in range(max(grouped) + 1)] if grouped else []


def levels(data):
    """For a stepped run: the figures at each number of shoppers that was held for a while (ramps are left out)."""
    held = defaultdict(set)
    for at, users in data["vus"]:
        held[users].add(at)
    held = {users: seconds for users, seconds in held.items() if users and len(seconds) >= 30}
    if len(held) < 2:
        return ""
    if not data["placed"] and not data["failures"]:
        return browsing_levels(data, held)
    rows = ""
    for users, seconds in sorted(held.items()):
        placed = sum(1 for at in data["placed"] if at in seconds)
        failed = sum(1 for at in data["failures"] if at in seconds)
        times = [v for at, v in data["place"] if at in seconds]
        rows += (f"<tr><th>{users}</th><td>{placed * 60 / len(seconds):,.0f}</td><td>{pct(times, 0.5):.1f} s</td>"
                 f"<td>{pct(times, 0.95):.1f} s</td><td>{failed:,}</td></tr>")
    return ('<section><h2>By number of shoppers</h2><p class="note">The system is at its limit where orders per minute stop rising, '
            'the time to place one climbs steeply, or orders start to fail.</p><table><tr><th>Shoppers</th><td>Orders per minute</td>'
            f'<td>Place order, typical</td><td>Slowest 5%</td><td>Failed</td></tr>{rows}</table></section>')


def browsing_levels(data, held):
    """A browsing run places no orders: what matters at each level is the request rate and how slow each page got."""
    pages = [(key, name) for key, name, _ in STEPS if any(step == key for _, step, _ in data["timed"])]
    rows = ""
    for users, seconds in sorted(held.items()):
        inside = [(step, v) for at, step, v in data["timed"] if at in seconds]
        cells = "".join(f"<td>{pct([v for step, v in inside if step == key], 0.95):.2f} s</td>" for key, _ in pages)
        rows += f"<tr><th>{users}</th><td>{len(inside) / len(seconds):,.1f}</td>{cells}</tr>"
    heads = "".join(f"<td>{name}, slowest 5%</td>" for _, name in pages)
    return ('<section><h2>By number of shoppers</h2><p class="note">The system is at its limit where requests per second stop '
            f'rising or a page gets much slower.</p><table><tr><th>Shoppers</th><td>Requests per second</td>{heads}</tr>{rows}</table></section>')


def reasons(data):
    rows = "".join(f"<tr><td>{html.escape(reason)}</td><td>{count:,}</td></tr>"
                   for reason, count in sorted(data["reasons"].items(), key=lambda kv: -kv[1]) if reason != "not recorded")
    return f"<section><h2>Why attempts failed</h2><table><tr><td>Reason</td><td>Times</td></tr>{rows}</table></section>" if rows else ""


def build(data):
    start = data["first"]
    seconds = max(1.0, (data["last"] - start).total_seconds())
    size = max(2, int(seconds // 40) or 2)
    placed, failed = len(data["placed"]), data["failed"]
    orders = placed + failed > 0
    requests = len(data["requests"])
    users = data["users"] or "—"
    if orders:
        times = [v for _, v in data["order"]]
        tiles = [(f"{placed:,}", "orders placed"), (f"{100 * placed / (placed + failed):.1f}%", "of attempts succeeded"),
                 (str(users), "shoppers at the same time"), (f"{placed / seconds * 60:,.0f}", "orders per minute"),
                 (f"{pct(times, 0.5):.1f} s", "typical time to order"), (f"{pct(times, 0.95):.1f} s", "95 of 100 orders within")]
        total, count = [], 0
        for x, n in buckets([(at, 1) for at in data["placed"]], start, size, len):
            count += n
            total.append((x, count))
        charts = chart(total, "Orders placed", "orders", "Running total. A steady slope means the pace held up.")
        charts += chart([(x, y) for x, y in buckets(data["order"], start, size, lambda v: pct(v, 0.5) if v else None) if y is not None],
                        "Time to place an order (seconds)", "s", "From adding to cart to a confirmed, paid order. Flat is good.")
    else:
        ok = 100 * (requests - data["errors"]) / max(1, requests)
        everything = [v for _, v in data["requests"]]
        tiles = [(f"{requests:,}", "page requests"), (f"{ok:.1f}%", "succeeded"), (str(users), "shoppers at the same time"),
                 (f"{requests / seconds:,.1f}", "requests per second"), (f"{pct(everything, 0.95):.2f} s", "95 of 100 answered within")]
        charts = chart(buckets(data["requests"], start, size, lambda v: len(v) / size), "Requests per second", "per second", "Load put on the site.")
        charts += chart([(x, y) for x, y in buckets(data["requests"], start, size, lambda v: pct(v, 0.95) if v else None) if y is not None],
                        "Response time, 95th percentile (seconds)", "s", "95 of 100 requests were answered at least this fast.")
    rows = ""
    for key, name, limit in STEPS:
        values = data["steps"].get(key)
        # A step asked for only once or twice (a lookup before the run starts) says nothing about its speed.
        if not values or len(values) < 5:
            continue
        typical, slow = pct(values, 0.5), pct(values, 0.95)
        rows += (f"<tr><th>{name}</th><td>{typical:.2f} s</td><td>{slow:.2f} s</td><td>{limit:g} s</td>"
                 f"<td><div class='bar'><i class='{'' if slow <= limit else 'over'}' style='width:{min(100, 100 * slow / limit):.0f}%'></i></div></td>"
                 f"<td>{'Within target' if slow <= limit else 'Over target'}</td></tr>")
    cards = "".join(f"<div><b>{v}</b><span>{label}</span></div>" for v, label in tiles)
    failures = f"{failed:,} order attempt(s) failed." if orders else f"{data['errors']:,} request(s) failed."
    return f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Load test report</title><style>
body{{font:15px/1.5 -apple-system,Segoe UI,Roboto,sans-serif;color:#171717;max-width:820px;margin:0 auto;padding:24px}}
h1{{margin:0;font-size:24px}} h2{{font-size:17px;margin:28px 0 2px}} .note{{margin:0 0 8px;color:#666;font-size:13px}}
.tiles{{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:18px}}
.tiles div{{border:1px solid #e5e5e5;border-radius:10px;padding:14px}} .tiles b{{display:block;font-size:28px}} .tiles span{{color:#666;font-size:13px}}
svg{{width:100%;height:auto}} svg text{{font-size:12px;fill:#666}} .grid{{stroke:#e8e8e8}}
polyline{{fill:none;stroke:#1a6b4a;stroke-width:2}} circle{{fill:#1a6b4a}}
table{{border-collapse:collapse;width:100%;font-size:14px}} th,td{{text-align:left;padding:7px 8px;border-bottom:1px solid #eee}}
.bar{{width:120px;height:8px;background:#eee;border-radius:4px}} .bar i{{display:block;height:8px;border-radius:4px;background:#1a6b4a}} .bar i.over{{background:#b42318}}
@media(max-width:560px){{.tiles{{grid-template-columns:1fr 1fr}}}}
</style>
<h1>{'Checkout' if orders else 'Browsing'} load test</h1>
<p class="note">{start:%d %B %Y, %H:%M} · lasted {int(seconds // 60)} min {int(seconds % 60)} s · test environment (UAT), test payments · {failures}</p>
<div class="tiles">{cards}</div>
{levels(data)}
{reasons(data)}
{charts}
<section><h2>Speed of each step</h2><p class="note">"Slowest 5%" is the time 95 of 100 requests beat. Targets are the team's starting targets.</p>
<table><tr><th>Step</th><td>Typical</td><td>Slowest 5%</td><td>Target</td><td></td><td></td></tr>{rows}</table></section>
<p class="note">These figures come from the UAT environment, which is smaller than production. They show how the system behaved at this load,
not the most production can take. Scripted shoppers do not pause to read, as real people do.</p></html>
"""


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    source = sys.argv[1]
    target = sys.argv[2] if len(sys.argv) > 2 else source.rsplit(".", 1)[0] + ".html"
    data = read(source)
    if data["first"] is None:
        sys.exit("No measurements in that file.")
    with open(target, "w", encoding="utf-8") as fh:
        fh.write(build(data))
    print(f"Report: {target}")


if __name__ == "__main__":
    main()
