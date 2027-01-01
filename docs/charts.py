#!/usr/bin/env python3
"""Draw the README charts from the committed results.

python3 docs/charts.py          write docs/charts/*.svg
python3 docs/charts.py --check  fail if a committed chart differs from the results
"""
import json
import re
import sys
from pathlib import Path
from statistics import median
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "charts"
SCENES_RUN = "c84544c9ddb2-2026-12-31-1002"
DEMOS_RUN = "demos/c84544c9ddb2-2026-12-31-1524"
DEMOS_NEXT_RUN = "demos/c84544c9ddb2-2026-12-31-1934"
TOOLS = [("supermotion", "Super Motion"), ("fframes", "FFrames"), ("hyperframes", "HyperFrames"), ("remotion", "Remotion")]
SCENES = ["title", "cards", "effects", "footage", "long"]
DEMOS = ["arm", "svg-in-3d", "neon-triangle"]
PORTS = "fframes-demos/2027-01-01.json"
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

    time, memory, disk, by_scene, by_demo = [], [], [], [], []
    split = load("setup-cost-supermotion/disk-split.json")["tools"]
    for tool, name in TOOLS:
        runs = tuned(tool)
        total = sum(job["wall"]["median"] for job in runs.values())
        compile_s = sum((job["compile"] or {}).get("median") or 0 for job in runs.values())
        parts = [("dark", compile_s), ("bar", total - compile_s)] if compile_s else [("bar", total)]
        time.append(row(tool, name, parts, f"{total:.2f} s", f"dark part: compile check, {compile_s:.2f} s" if compile_s else ""))

        scene, most = max(((s, job["pss_mib"] / 1024) for s, job in runs.items()), key=lambda pair: pair[1])
        memory.append(row(tool, name, [("bar", most)], f"{most:.1f} GiB", f"in the {scene} scene"))

        size = split[tool]
        ffmpeg = (size["ffmpeg"] or 0) / 1e9
        own = (size["total"] - (size["ffmpeg"] or 0) - size["benchmark_assets"]) / 1e9
        disk.append(row(tool, name, [("bar", own)] + ([("hatch", ffmpeg)] if ffmpeg else []), f"{own:.2f} + {ffmpeg:.2f} GB" if ffmpeg else f"{own:.2f} GB", "tool + its FFmpeg" if ffmpeg else "uses the system's FFmpeg"))

    for scene in SCENES:
        rows = [(tool, name, scenes[f"{tool}__{scene}__tuned"]["wall"]["median"]) for tool, name in TOOLS]
        best = min(s for _, _, s in rows)
        by_scene.append((scene, [row(tool, name, [("bar", s)], f"{s:.2f} s" + (", fastest" if s == best else "")) for tool, name, s in rows]))

    demos, demos_next = jobs(DEMOS_RUN), jobs(DEMOS_NEXT_RUN)
    for demo in DEMOS:
        rows = [(tool, name, (demos_next if tool == "supermotion" else demos)[f"{tool}__{demo}__tuned"]["wall"]["median"]) for tool, name in TOOLS]
        by_demo.append((demo, [row(tool, name, [("bar", s)], f"{s:.2f} s") for tool, name, s in rows]))

    setup = []
    for tool, name in TOOLS:
        folder = "setup-cost-supermotion" if tool == "supermotion" else "setup-cost"
        seconds = median(load(f"{folder}/pass{i}/setup.json")["results"][tool]["install_wall_s"] for i in (1, 2, 3))
        setup.append(row(tool, name, [("bar", seconds)], f"{seconds:.1f} s", "first compile included" if tool == "fframes" else "no compile step"))

    logs = [(ROOT / f"results/setup-cost/pass{i}/setup/fframes__install.log").read_text() for i in (1, 2, 3)]
    first_compile = median(float(re.search(r"cargo build --release --locked took ([\d.]+) s", log)[1]) for log in logs)
    start = []
    for (tool, name), install in zip(TOOLS, setup):
        seconds = install["parts"][0][1] + sum(job["wall"]["median"] for job in tuned(tool).values())
        compile_s = first_compile if tool == "fframes" else 0
        start.append(row(tool, name, ([("dark", compile_s)] if compile_s else []) + [("bar", seconds - compile_s)], f"{seconds:.1f} s", f"dark part: compile, {compile_s:.1f} s" if compile_s else "no compile step"))

    compiled = load(f"{DEMOS_RUN}/fframes-compile.json")["demos"]
    first = []
    for demo in DEMOS:
        rows = []
        for tool, name in TOOLS:
            render = (demos_next if tool == "supermotion" else demos)[f"{tool}__{demo}__tuned"]["wall"]["median"]
            compile_s = compiled[demo]["compile_s"] if tool == "fframes" else 0
            rows.append(row(tool, name, ([("dark", compile_s)] if compile_s else []) + [("bar", render)], f"{compile_s + render:.2f} s"))
        first.append((demo, rows))

    ports = []
    for machine in load(PORTS)["machines"].values():
        own, compile_s, render = (sum(demo[key] for demo in machine["demos"].values()) for key in ("supermotion_s", "fframes_compile_s", "fframes_render_s"))
        ports.append((machine["label"], [row("supermotion", "Super Motion", [("bar", own)], f"{own:.1f} s"), row("fframes", "FFrames", [("dark", compile_s), ("bar", render)], f"{compile_s + render:.1f} s")]))

    return {
        "setup": ("Ready for the first render", "Installing into an empty folder, downloads included. Shorter is faster.", [("", setup)]),
        "first": ("First render of three larger demos", "Dark part: FFrames compiling the demo. The others have no compile step. Super Motion: unreleased work. Shorter is faster.", first),
        "ports": ("All 22 demos added up", "Dark part: FFrames compiling after an edit. One run each. Super Motion: unreleased work. Shorter is faster.", ports),
        "start": ("From nothing to five finished videos", "Install, compile and render, measured separately and added up. Shorter is faster.", [("", start)]),
        "time": ("Time", "Five scenes added up, tuned. FFrames' first compile of 87 s is not in its bar. Shorter is faster.", [("", time)]),
        "memory": ("Peak memory", "The heaviest scene of each tool, tuned settings. Less is better.", [("", memory)]),
        "disk": ("Disk space", "The installed tool. Hatched: the FFmpeg it brings. Less is better.", [("", disk)]),
        "scenes": ("Render time for each scene", "Tuned. FFrames' first compile is not in these bars. Shorter is faster.", by_scene),
        "demos": ("Every later render of the same demos", "Nothing to compile any more. Tuned, x264 medium. Super Motion: unreleased work. Shorter is faster.", by_demo),
    }


def n(value):
    return f"{value:.3f}".rstrip("0").rstrip(".")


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
    words, lines = about.replace("Less is better", "Less\u00a0is\u00a0better").replace("Shorter is faster", "Shorter\u00a0is\u00a0faster").split(" "), [""]
    for word in words:
        if len(lines[-1]) + len(word) > (54 if narrow else 110):
            lines.append("")
        lines[-1] = f"{lines[-1]} {word}".strip()
    for line in lines:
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
    made = {}
    for key, chart in charts().items():
        for theme in THEMES:
            made[f"{key}-{theme}.svg"] = draw(key, chart, theme, False)
            made[f"{key}-{theme}-phone.svg"] = draw(key, chart, theme, True)
    if "--check" in sys.argv[1:]:
        old = {path.name: path.read_text() for path in OUT.glob("*.svg")}
        wrong = sorted(name for name in made.keys() | old.keys() if made.get(name) != old.get(name))
        if wrong:
            raise SystemExit("out of date, run python3 docs/charts.py: " + ", ".join(wrong))
        print(f"{len(made)} charts match the results")
        return
    OUT.mkdir(parents=True, exist_ok=True)
    for name, svg in made.items():
        (OUT / name).write_text(svg)
    print(f"wrote {len(made)} charts")


if __name__ == "__main__":
    main()
