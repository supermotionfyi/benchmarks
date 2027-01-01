#!/usr/bin/env python3
"""Draw the README charts from the committed results.

python3 docs/charts.py          write docs/charts/*.svg and docs/charts/supermotion/charts.json
python3 docs/charts.py --check  fail if a committed chart or the JSON differs from the results

The animated charts are rendered from that JSON: python3 docs/charts/supermotion/render.py
"""
import json
import re
import sys
from pathlib import Path
from statistics import median
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "charts"
DATA = "supermotion/charts.json"
SCENES_RUN = "c84544c9ddb2-2026-12-31-1002"
DEMOS_RUN = "demos/c84544c9ddb2-2026-12-31-1524"
DEMOS_NEXT_RUN = "demos/c84544c9ddb2-2026-12-31-1934"
TOOLS = [("supermotion", "Super Motion"), ("fframes", "FFrames"), ("hyperframes", "HyperFrames"), ("remotion", "Remotion")]
SCENES = ["title", "cards", "effects", "footage", "long"]
DEMOS = ["arm", "svg-in-3d", "neon-triangle"]
FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif"
THEMES = {
    "light": dict(surface="#faf8ff", text="#1b1626", soft="#554e68", line="#d9d2ec", own="#5b2bd0", own_end="#8b5cf6", grey="#9c99a4", dark="#55515e", edge="#55515e"),
    "dark": dict(surface="#16161a", text="#f4f1ff", soft="#d3cfe4", line="#4a4658", own="#8b5cf6", own_end="#b9a0ff", grey="#92919a", dark="#59585f", edge="#a09fa9"),
}


def load(path):
    return json.loads((ROOT / "results" / path).read_text())


def jobs(run):
    found = {job["job"]: job for job in load(f"{run}/benchmark/report/summary.json")["jobs"]}
    for name, job in found.items():
        if job["failed"] and job["ok"] == 0:
            raise SystemExit(f"{run}: {name} has no finished run")
    return found


def row(tool, name, parts, value, note=""):
    return dict(own=tool == "supermotion", name=name, parts=parts, value=value, note=note)


def charts():
    scenes = jobs(SCENES_RUN)

    def tuned(tool):
        return {scene: scenes[f"{tool}__{scene}__tuned"] for scene in SCENES}

    logs = [(ROOT / f"results/setup-cost/pass{i}/setup/fframes__install.log").read_text() for i in (1, 2, 3)]
    first_compile = median(float(re.search(r"cargo build --release --locked took ([\d.]+) s", log)[1]) for log in logs)

    def bars(tool, render):
        compile_s = first_compile if tool == "fframes" else 0
        return ([("dark", compile_s)] if compile_s else []) + [("bar", render)], compile_s + render

    def render_s(job):
        return job["wall"]["median"] - ((job["compile"] or {}).get("median") or 0)

    time, memory, disk, by_scene = [], [], [], []
    split = load("setup-cost-supermotion/disk-split.json")["tools"]
    for tool, name in TOOLS:
        runs = tuned(tool)
        parts, total = bars(tool, sum(render_s(job) for job in runs.values()))
        time.append(row(tool, name, parts, f"{total:.2f} s", f"dark part: compile, {first_compile:.2f} s" if tool == "fframes" else "no compile step"))

        scene, most = max(((s, job["pss_mib"] / 1024) for s, job in runs.items()), key=lambda pair: pair[1])
        memory.append(row(tool, name, [("bar", most)], f"{most:.1f} GiB", f"in the {scene} scene"))

        size = split[tool]
        ffmpeg = (size["ffmpeg"] or 0) / 1e9
        own = (size["total"] - (size["ffmpeg"] or 0) - size["benchmark_assets"]) / 1e9
        disk.append(row(tool, name, [("bar", own)] + ([("hatch", ffmpeg)] if ffmpeg else []), f"{own:.2f} + {ffmpeg:.2f} GB" if ffmpeg else f"{own:.2f} GB", "tool + its FFmpeg" if ffmpeg else "uses the system's FFmpeg"))

    for scene in SCENES:
        rows = []
        for tool, name in TOOLS:
            parts, total = bars(tool, render_s(scenes[f"{tool}__{scene}__tuned"]))
            rows.append(row(tool, name, parts, f"{total:.2f} s"))
        by_scene.append((scene, rows))

    demos, demos_next = jobs(DEMOS_RUN), jobs(DEMOS_NEXT_RUN)
    compiled = load(f"{DEMOS_RUN}/fframes-compile.json")["demos"]
    first = []
    for demo in DEMOS:
        rows = []
        for tool, name in TOOLS:
            render = (demos_next if tool == "supermotion" else demos)[f"{tool}__{demo}__tuned"]["wall"]["median"]
            compile_s = compiled[demo]["compile_s"] if tool == "fframes" else 0
            rows.append(row(tool, name, ([("dark", compile_s)] if compile_s else []) + [("bar", render)], f"{compile_s + render:.2f} s"))
        first.append((demo, rows))

    return {
        "first": ("First render of three larger demos", "Dark part: FFrames' first compile. Super Motion: unreleased work. Shorter is faster.", first),
        "time": ("Time", "Five scenes added up, tuned settings. Dark part: FFrames' first compile. Shorter is faster.", [("", time)]),
        "memory": ("Peak memory", "The heaviest scene of each tool, tuned settings. Less is better.", [("", memory)]),
        "disk": ("Disk space", "The installed tool. Hatched: the FFmpeg it brings. Less is better.", [("", disk)]),
        "scenes": ("Time for each scene", "Tuned settings. Dark part: FFrames' first compile. Shorter is faster.", by_scene),
    }


def n(value):
    return f"{value:.3f}".rstrip("0").rstrip(".")


def wrap(about, narrow):
    words, lines = about.replace("Less is better", "Less\u00a0is\u00a0better").replace("Shorter is faster", "Shorter\u00a0is\u00a0faster").split(" "), [""]
    for word in words:
        if len(lines[-1]) + len(word) > (54 if narrow else 110):
            lines.append("")
        lines[-1] = f"{lines[-1]} {word}".strip()
    return lines


def data(made):
    out = {}
    for key, (title, about, groups) in made.items():
        rows = [dict(name=name, rows=[{**r, "parts": [dict(kind=kind, value=value) for kind, value in r["parts"]]} for r in rows]) for name, rows in groups]
        out[key] = dict(title=title, about=dict(desktop=wrap(about, False), phone=wrap(about, True)), groups=rows)
    return json.dumps(dict(themes=THEMES, charts=out), ensure_ascii=False, indent=1) + "\n"


def draw(key, chart, theme, narrow):
    title, about, groups = chart
    c = THEMES[theme]
    width, pad = (400, 18) if narrow else (840, 28)
    grouped = len(groups) > 1
    left = pad if narrow else pad + (128 if grouped else 212)
    room = width - pad - left - (0 if narrow else 122)
    scale = room / max(sum(v for _, v in r["parts"]) for _, rows in groups for r in rows)
    body, spoken = [], []

    def text(x, y, size, fill, words, weight=400, anchor="start"):
        end = f' text-anchor="{anchor}"' if anchor != "start" else ""
        body.append(f'<text x="{n(x)}" y="{n(y)}" font-size="{size}" font-weight="{weight}" fill="{fill}"{end}>{escape(words)}</text>')

    def bar(parts, own, y, height):
        x = left
        for index, (kind, value) in enumerate(parts):
            w = value * scale
            fill = {"dark": c["dark"], "hatch": "url(#hatch)"}.get(kind, "url(#own)" if own else c["grey"])
            body.append(f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{height}" fill="{fill}"/>')
            if kind == "hatch":
                body.append(f'<path d="M{n(x)} {n(y + 0.5)}H{n(x + w - 0.5)}V{n(y + height - 0.5)}H{n(x)}" fill="none" stroke="{c["edge"]}"/>')
            if index:
                body.append(f'<rect x="{n(x - 0.75)}" y="{n(y)}" width="1.5" height="{height}" fill="{c["surface"]}"/>')
            x += w
        return x

    y = pad + 20
    text(pad, y, 21, c["text"], title, 650)
    for line in wrap(about, narrow):
        y += 21
        text(pad, y, 14, c["soft"], line)
    y += 18

    for name, rows in groups:
        if name:
            y += 18
            text(pad, y, 15, c["text"], name, 650)
            y += 8
            spoken.append(f"{name}:")
        for r in rows:
            own = r["own"]
            ink, weight = (c["text"], 650) if own else (c["soft"], 400)
            if narrow:
                size = 15 if own else 14
                text(pad, y + 16, size, ink, r["name"], weight)
                text(width - pad, y + 16, size, ink, r["value"], weight, "end")
                if r["note"]:
                    text(pad + 104, y + 16, 12, c["soft"], r["note"])
                height = (16 if grouped else 26) if own else 10
                bar(r["parts"], own, y + 23, height)
                y += 23 + height + (8 if grouped else 12)
            else:
                height = (22 if grouped else 40) if own else (14 if grouped else 20)
                step = height + (6 if grouped else 22)
                middle = y + step / 2
                size = 15 if own else 14
                text(pad, middle + (-2 if r["note"] else 5), size, ink, r["name"], weight)
                if r["note"]:
                    text(pad, middle + 15, 12, c["soft"], r["note"])
                end = bar(r["parts"], own, middle - height / 2, height)
                text(end + 10, middle + 5, 18 if own and not grouped else size, ink, r["value"], weight)
                y += step
            spoken.append(f'{r["name"]} {r["value"]}' + (f' ({r["note"]})' if r["note"] else "") + ";")
        y += 12
    height = round(y + pad - 16)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}" role="img" aria-labelledby="t d" font-family="{FONT}">
<title id="t">{escape(title)}</title>
<desc id="d">{escape(about + " " + " ".join(spoken).rstrip(";") + ".")}</desc>
<defs>
<linearGradient id="own"><stop stop-color="{c["own"]}"/><stop offset="1" stop-color="{c["own_end"]}"/></linearGradient>
<pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="1.4" height="6" fill="{c["edge"]}"/></pattern>
</defs>
<rect x="0.5" y="0.5" width="{width - 1}" height="{height - 1}" rx="10" fill="{c["surface"]}" stroke="{c["line"]}"/>
{chr(10).join(body)}
</svg>
'''


def main():
    found = charts()
    made = {DATA: data(found)}
    for key, chart in found.items():
        for theme in THEMES:
            made[f"{key}-{theme}.svg"] = draw(key, chart, theme, False)
            made[f"{key}-{theme}-phone.svg"] = draw(key, chart, theme, True)
    if "--check" in sys.argv[1:]:
        old = {path.relative_to(OUT).as_posix(): path.read_text() for path in [*OUT.glob("*.svg"), OUT / DATA] if path.exists()}
        wrong = sorted(name for name in made.keys() | old.keys() if made.get(name) != old.get(name))
        if wrong:
            raise SystemExit("out of date, run python3 docs/charts.py: " + ", ".join(wrong))
        print(f"{len(made) - 1} charts and {DATA} match the results")
        return
    OUT.mkdir(parents=True, exist_ok=True)
    for name, text in made.items():
        (OUT / name).write_text(text)
    print(f"wrote {len(made) - 1} charts and {DATA}")


if __name__ == "__main__":
    main()
