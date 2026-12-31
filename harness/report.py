#!/usr/bin/env python3
from __future__ import annotations

import argparse
import html
import json
import math
import os
import sys

HARNESS_DIR = os.path.dirname(os.path.abspath(__file__))
if HARNESS_DIR not in sys.path:
    sys.path.insert(0, HARNESS_DIR)

import common as C

MIB = 1024 * 1024
DASH = "—"
CHART_WIDTH = 900
CHART_HEIGHT = 440
RED = "#B91C1C"
INK = "#111827"
GREY = "#6B7280"
GRID = "#E5E7EB"
METRIC_CHARTS = (
    ("wall", "wall", "wall time per render", "seconds"),
    ("memory", "memory", "peak memory per render", "MiB"),
    ("cpu", "cpu", "CPU time per render", "seconds"),
)


def load_session(directory: str) -> dict:
    session = C.Session(directory)
    setup_json = [
        name for name in (os.listdir(session.setup_dir) if os.path.isdir(session.setup_dir) else []) if name.endswith(".json") and name != "setup.json"
    ]
    compare_path = os.path.join(session.directory, "compare", "compare.json")
    sweep_json = [name for name in (os.listdir(session.sweep_dir) if os.path.isdir(session.sweep_dir) else []) if name.endswith(".json")]
    return {
        "name": session.name,
        "directory": session.directory,
        "plan": session.load_plan(),
        "records": session.final_records(),
        "setup_plan": C.read_json(session.setup_plan_path) if os.path.isfile(session.setup_plan_path) else None,
        "setup_results": {name[: -len(".json")]: C.read_json(os.path.join(session.setup_dir, name)) for name in sorted(setup_json)},
        "compare": C.read_json(compare_path) if os.path.isfile(compare_path) else None,
        "sweep_plan": C.read_json(session.sweep_plan_path) if os.path.isfile(session.sweep_plan_path) else None,
        "sweep_results": {name[: -len(".json")]: C.read_json(os.path.join(session.sweep_dir, name)) for name in sorted(sweep_json)},
    }


def fmt(value, digits=2) -> str:
    if value is None:
        return DASH
    if isinstance(value, str):
        return value
    return f"{value:.{digits}f}"


def mib(value) -> float | None:
    return None if value is None else value / MIB


def gig(value) -> str:
    return DASH if value is None else f"{value / (1024 ** 3):.1f}"


def cell(value) -> str:
    if value is None:
        return DASH
    return str(value).replace("|", "\\|").replace("\n", " ")


def looks_numeric(value) -> bool:
    try:
        float(str(value).replace(",", ""))
    except ValueError:
        return False
    return True


def table(headers, rows) -> str:
    alignment = []
    for index, header in enumerate(headers):
        column = [row[index] for row in rows if index < len(row) and str(row[index]) != DASH]
        alignment.append("---:" if index > 0 and column and all(looks_numeric(value) for value in column) else "---")
    lines = ["| " + " | ".join(cell(header) for header in headers) + " |", "|" + "|".join(alignment) + "|"]
    for row in rows:
        lines.append("| " + " | ".join(cell(value) for value in row) + " |")
    return "\n".join(lines) + "\n"


def values(records, path) -> list:
    out = []
    for record in records:
        current = record
        for key in path:
            current = current.get(key) if isinstance(current, dict) else None
        if current is not None:
            out.append(current)
    return out


def stats(records, path) -> dict:
    sample = values(records, path)
    if not sample:
        return {"median": None, "min": None, "max": None, "n": 0}
    return {"median": C.median(sample), "min": min(sample), "max": max(sample), "n": len(sample)}


def memory_main(record: dict) -> str | None:
    memory = (record.get("render") or {}).get("memory") or {}
    if not memory.get("available"):
        return None
    return "pss" if memory.get("main_figure") == "pss" else "rss"


def aggregate_job(session: dict, identifier: str, measured_phases: list[str]) -> dict:
    tool, scene, track = C.job_id_parts(identifier)
    cold = session["records"].get(f"{identifier}__{C.COLD_PHASE}")
    measured = [session["records"][f"{identifier}__{phase}"] for phase in measured_phases if f"{identifier}__{phase}" in session["records"]]
    ok = [record for record in measured if record["status"] == "ok"]
    failed = [record for record in measured if record["status"] != "ok"]
    cold_ok = cold is not None and cold["status"] == "ok"
    figures = {memory_main(record) for record in ok} - {None}
    main_figure = "pss" if figures == {"pss"} else ("rss" if figures else None)
    deviations = {}
    for record in ([cold] if cold else []) + measured:
        for check in record.get("deviations") or []:
            key = (check["name"], json.dumps(check["expected"], sort_keys=True, default=str), json.dumps(check["actual"], sort_keys=True, default=str))
            deviations.setdefault(key, []).append(record["phase"])
    cold_render = (cold or {}).get("render") or {}
    return {
        "session": session["name"],
        "tool": tool,
        "scene": scene,
        "track": track,
        "cold": cold,
        "cold_ok": cold_ok,
        "cold_wall_s": cold_render.get("wall_s") if cold_ok else None,
        "cold_cpu_s": cold_render.get("cpu_total_s") if cold_ok else None,
        "cold_memory_bytes": (cold_render.get("memory") or {}).get("peak_pss_sum_bytes" if main_figure == "pss" else "peak_rss_sum_bytes") if cold_ok and main_figure else None,
        "measured": measured,
        "ok": ok,
        "failed": failed,
        "wall": stats(ok, ["render", "wall_s"]),
        "cpu": stats(ok, ["render", "cpu_total_s"]),
        "compile": stats(ok, ["render", "compile_s"]),
        "compile_source": next((record["render"].get("compile_source") for record in ok if record["render"].get("compile_s") is not None), None),
        "memory_main": main_figure,
        "memory": stats(ok, ["render", "memory", "peak_pss_sum_bytes" if main_figure == "pss" else "peak_rss_sum_bytes"]),
        "pss": stats(ok, ["render", "memory", "peak_pss_sum_bytes"]),
        "rss": stats(ok, ["render", "memory", "peak_rss_sum_bytes"]),
        "memory_note": next((record["render"]["memory"].get("note") for record in ok if (record["render"].get("memory") or {}).get("available")), None),
        "deviations": deviations,
        "clean": next((record["clean"] for record in measured if record.get("clean") and (record["clean"].get("deleted") or {}).get("deleted_files")), None),
        "sweep_entry": next(((record.get("sweep_entry") or {}).get("name") for record in ([cold] if cold else []) + measured if (record.get("sweep_entry") or {}).get("name")), None),
    }


def failure_lines(session: dict, identifier: str) -> list[str]:
    lines = []
    for key, record in sorted(session["records"].items()):
        if not key.startswith(identifier + "__") or record["status"] == "ok":
            continue
        render_log = (record.get("render") or {}).get("log")
        clean_log = (record.get("clean") or {}).get("log")
        lines.append(f"{record.get('phase')}: {record['status']} ({record.get('reason') or DASH}); log {render_log or clean_log or DASH}")
    return lines


def result_text(agg: dict, measured_phases: list[str]) -> str:
    total, ok = len(measured_phases), len(agg["ok"])
    if ok == total:
        text = "ok"
    elif ok == 0:
        text = f"failed {total}/{total}"
    else:
        text = f"{ok}/{total} ok, {total - ok} failed"
    if agg["deviations"]:
        text += f"; {len(agg['deviations'])} deviation(s)"
    return text


def other_version(name: str, output: str | None) -> str:
    output = (output or "").strip()
    return output if output.lower().startswith(name.lower()) else f"{name} {output}".strip()


def machine_rows(plan: dict) -> list:
    machine = plan.get("machine") or {}
    versions = plan.get("versions") or {}
    os_release = machine.get("os_release") or {}
    lscpu = machine.get("lscpu") or {}
    cores = f", {lscpu['Core(s) per socket']} cores per socket" if lscpu.get("Core(s) per socket") else ""
    rows = [
        ("Session", f"{plan.get('session')} (created {plan.get('created')})"),
        ("System", f"{os_release.get('PRETTY_NAME') or machine.get('system') or DASH} {machine.get('kernel') or ''} {machine.get('machine') or ''}".strip()),
        ("CPU", f"{lscpu.get('Model name') or machine.get('cpu') or DASH}; {machine.get('cpu_count') or DASH} logical CPUs{cores}"),
        ("RAM", f"{gig(machine.get('mem_total_bytes'))} GiB"),
        ("CPU governor", machine.get("cpu_governor") or DASH),
        ("GPU and driver", "; ".join(machine.get("nvidia_smi") or machine.get("pci_display") or [DASH])),
        ("Kernel command line", machine.get("kernel_cmdline") or DASH),
        ("Python", machine.get("python") or DASH),
        ("ffmpeg", (versions.get("ffmpeg") or {}).get("first_line") or "not found"),
        ("ffprobe", (versions.get("ffprobe") or {}).get("first_line") or "not found"),
        ("Other versions", "; ".join(other_version(name, info.get("output")) for name, info in sorted((versions.get("others") or {}).items())) or DASH),
        ("Git commit", plan.get("git_commit") or DASH),
        ("Uncommitted tool files", ", ".join((versions.get("git") or {}).get("dirty_tool_files") or []) or "none"),
        ("Seed", plan.get("seed")),
        ("Order", "every job runs once per phase; the order inside a phase is shuffled from the seed (see Run order)"),
        ("Runs", f"1 cold + {plan.get('measured_runs')} measured"),
        ("Time limit per render", f"{plan.get('timeout_s')} s"),
        ("Memory sampling", f"every {plan.get('sample_interval_ms')} ms over the whole process tree; {plan.get('memory_note')}"),
        ("Orphaned children reaped by the harness", "yes" if plan.get("subreaper") else "no"),
        ("Frame count by ffprobe", plan.get("ffprobe_frame_count_method") or DASH),
        ("Platform supported", "yes" if plan.get("platform_supported") else "NO: memory was not measured"),
    ]
    for event in plan.get("resume_events") or []:
        rows.append((f"Resumed {event.get('started')}", "; ".join(event.get("warnings") or []) or "same machine, same tool files"))
    return rows


def tool_hash_rows(session: dict) -> list:
    return [
        (
            name,
            ", ".join(info.get("lockfiles") or []) or DASH,
            " ".join(f"{key}={(digest or '')[:10]}" for key, digest in sorted((info.get("hashes") or {}).items())),
        )
        for name, info in sorted((session["plan"].get("tools") or {}).items())
    ]


def encoder_rows(agg: dict) -> list:
    record = agg["cold"] if agg["cold_ok"] else (agg["ok"][0] if agg["ok"] else None)
    if not record:
        return []
    render = record["render"]
    video = C.video_stream(render.get("ffprobe") or {}) or {}
    options = (render.get("encoder_settings") or {}).get("options") or {}
    audio = C.audio_streams(render.get("ffprobe") or {})
    color = ", ".join(f"{key.replace('_', ' ')}={video.get(key) or DASH}" for key in ("color_space", "color_primaries", "color_transfer", "color_range"))
    rate_control = f"{options['rc']}, {options.get('crf', options.get('qp', '?'))}" if "rc" in options else DASH
    key_options = " ".join(f"{key}={options[key]}" for key in ("ref", "subme", "trellis", "me", "weightp", "mixed_ref", "mbtree", "rc_lookahead", "bframes", "keyint") if key in options) or DASH
    preset = C.x264_preset_guess(options) or (DASH if not options else "no standard preset matches")
    return [
        (
            agg["session"], agg["tool"], agg["track"], agg["sweep_entry"] or DASH, agg["scene"], video.get("codec_name") or DASH, video.get("profile") or DASH,
            rate_control, preset, key_options, audio[0].get("codec_name") if audio else "none", color,
            C.COLD_PHASE if agg["cold_ok"] else agg["ok"][0]["phase"],
        )
    ]

def sweep_tables(session: dict, out_dir: str, charts: bool) -> tuple[list[str], list[str]]:
    lines, written = [], []
    palette = C.tool_palette(sorted(session["sweep_results"]) + [""])
    for tool, result in sorted(session["sweep_results"].items()):
        lines.extend([f"### {tool}", ""])
        if result.get("status") == "invalid":
            lines.extend([f"sweep.json is invalid: {result.get('error')}", ""])
            continue
        scenes = result.get("scenes") or []
        winner = result.get("winner") or {}
        rows, groups = [], []
        for entry in result.get("entries", []):
            chosen = "yes" if winner.get("name") == entry["name"] else ""
            env = ", ".join(f"{key}={value}" for key, value in sorted(entry["env"].items())) or "(no env)"
            statuses = "; ".join(f"{scene}: {', '.join(entry['scenes'][scene]['statuses'])}" for scene in scenes if not entry["valid"])
            rows.append((entry["name"], env, entry.get("note") or "", *[fmt(entry["scenes"][scene]["median_s"]) for scene in scenes], fmt(entry["total_s"]), "yes" if entry["valid"] else f"no ({statuses})", chosen))
            groups.append(
                {
                    "label": entry["name"],
                    "bars": [{"value": entry["total_s"], "color": palette[tool], "label": fmt(entry["total_s"])}] if entry["valid"] else [{"failure_text": "invalid"}],
                    "failure_text": "" if entry["valid"] else "invalid",
                }
            )
        if charts and groups:
            filename = f"sweep__{tool}.svg"
            with open(os.path.join(out_dir, filename), "w", encoding="utf-8") as handle:
                handle.write(
                    svg_chart(
                        f"Sweep / {tool}",
                        f"total wall time over {', '.join(scenes)}, median of {result.get('repeats')} runs per scene; only valid entries can win",
                        "seconds",
                        groups,
                        [("total", palette[tool], 1.0)],
                    )
                )
            written.append(filename)
            lines.extend([f"![sweep {tool}]({filename})", ""])
        lines.append(table(["Entry", "Env", "Note", *[f"{scene} median (s)" for scene in scenes], "Total (s)", "Valid", "Chosen"], rows))
        if winner:
            winner_env = ", ".join(f"{key}={value}" for key, value in sorted(winner["env"].items())) or "no env"
            tied = f", tied with {', '.join(winner['tied_with'])}" if winner.get("tied_with") else ""
            lines.extend([f"Chosen for the tuned runs: **{winner['name']}** ({winner_env}){tied}.", ""])
        else:
            lines.extend(["No entry produced a valid file every time, so the tuned runs use the tool's own settings.", ""])
    tools = session["plan"].get("tools") or {}
    without = sorted(name for name in tools if name not in session["sweep_results"])
    if without:
        lines.extend(["No sweep.json for: " + ", ".join(without) + ".", ""])
    return lines, written

def rebuild_text(rebuilds: list) -> str:
    parts = []
    for item in rebuilds:
        if item.get("rebuild_s") is not None:
            parts.append(f"{item['scene']} {fmt(item['rebuild_s'])} s")
        elif (item["change"].get("error") or "").startswith("no touch.sh"):
            parts.append("no compile step")
        else:
            parts.append(f"{item['scene']} failed: {item['change'].get('error') or 'render failed'}")
    return "; ".join(parts) or DASH


def setup_rows(session: dict, notes: dict) -> list:
    rows = []
    for name, result in sorted(session["setup_results"].items()):
        if not result.get("final"):
            continue
        install = result.get("install") or {}
        disk = install.get("disk_after") or {}
        categories = disk.get("categories") or {}
        tool_disk = (result.get("disk_tool_folder") or {}).get("bytes")
        rebuilds = result.get("rebuild") or []
        rows.append(
            (
                session["name"], name, fmt(install.get("wall_s")), install.get("status") or DASH, rebuild_text(rebuilds),
                fmt(mib(categories.get("packages", 0)), 0), fmt(mib(categories.get("browsers", 0)), 0), fmt(mib(categories.get("toolchains", 0)), 0),
                fmt(mib(categories.get("build_output", 0)), 0), fmt(mib(disk.get("bytes")) if disk else None, 0), fmt(mib(tool_disk), 0), notes.get(name, ""),
            )
        )
    return rows


def clean_rows(aggs: list) -> list:
    rows, seen = [], set()
    for agg in aggs:
        if agg["tool"] in seen or not agg["clean"]:
            continue
        seen.add(agg["tool"])
        deleted = agg["clean"]["deleted"]
        top = ", ".join(f"{name} {size / MIB:.1f} MiB" for name, size in deleted["deleted_by_top_level"].items()) or "nothing"
        rows.append((agg["tool"], deleted["deleted_files"], top, ", ".join(deleted["deleted_examples"][:5])))
    return rows


def order_section(plan: dict) -> str:
    phases = {}
    for item in plan.get("order") or []:
        phases.setdefault(item["phase"], []).append(item["job"])
    return "\n".join(f"- **{phase}**: " + " → ".join(jobs) for phase, jobs in phases.items()) + "\n"


def nice_step(raw: float) -> float:
    if raw <= 0:
        return 1.0
    magnitude = 10 ** math.floor(math.log10(raw))
    for factor in (1, 2, 2.5, 5, 10):
        if raw <= factor * magnitude:
            return factor * magnitude
    return 10 * magnitude


def svg_text(x, y, text, size=12, anchor="start", color=INK, weight="normal", extra="") -> str:
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" text-anchor="{anchor}" fill="{color}" font-weight="{weight}" {extra}>{html.escape(str(text))}</text>'


def svg_chart(title: str, subtitle: str, ylabel: str, groups: list[dict], legend: list[tuple[str, str, float]]) -> str:
    left, right, top, bottom = 84, 30, 64, 100
    plot_w = CHART_WIDTH - left - right
    plot_h = CHART_HEIGHT - top - bottom
    highest = max([bar.get("max") or bar.get("value") or 0 for group in groups for bar in group["bars"]] + [0])
    step = nice_step(highest * 1.15 / 5) if highest > 0 else 1.0
    y_max = max(step, math.ceil(highest * 1.15 / step) * step)

    def y_of(value: float) -> float:
        return top + plot_h - (value / y_max) * plot_h

    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{CHART_WIDTH}" height="{CHART_HEIGHT}" viewBox="0 0 {CHART_WIDTH} {CHART_HEIGHT}" font-family="Inter, Helvetica, Arial, sans-serif">',
        f'<rect width="{CHART_WIDTH}" height="{CHART_HEIGHT}" fill="#ffffff"/>',
        svg_text(left, 26, title, 16, weight="bold"),
        svg_text(left, 46, subtitle, 12, color=GREY),
    ]
    for index in range(int(round(y_max / step)) + 1):
        value = index * step
        y = y_of(value)
        parts.append(f'<line x1="{left}" y1="{y:.1f}" x2="{left + plot_w}" y2="{y:.1f}" stroke="{GRID}" stroke-width="1"/>')
        parts.append(svg_text(left - 8, y + 4, f"{value:g}" if step >= 1 or value == 0 else f"{value:.1f}", 11, anchor="end", color=GREY))
    parts.append(f'<line x1="{left}" y1="{y_of(0):.1f}" x2="{left}" y2="{top}" stroke="{INK}" stroke-width="1.2"/>')
    parts.append(f'<line x1="{left}" y1="{y_of(0):.1f}" x2="{left + plot_w}" y2="{y_of(0):.1f}" stroke="{INK}" stroke-width="1.2"/>')
    parts.append(svg_text(18, top + plot_h / 2, ylabel, 12, anchor="middle", color=GREY, extra=f'transform="rotate(-90 18 {top + plot_h / 2:.1f})"'))
    legend_x = CHART_WIDTH - right - sum(14 + 7 * len(label) + 18 for label, _, _ in legend)
    for label, color, opacity in legend:
        parts.append(f'<rect x="{legend_x}" y="18" width="12" height="12" fill="{color}" fill-opacity="{opacity}"/>')
        parts.append(svg_text(legend_x + 17, 28, label, 11, color=GREY))
        legend_x += 14 + 7 * len(label) + 18
    group_w = plot_w / max(len(groups), 1)
    slots = max((len(group["bars"]) for group in groups), default=1) or 1
    bar_slot = group_w * 0.84 / slots
    bar_w = bar_slot * 0.86
    for group_index, group in enumerate(groups):
        group_x = left + group_index * group_w
        bars = group["bars"]
        start_x = group_x + (group_w - bar_slot * len(bars)) / 2
        for bar_index, bar in enumerate(bars):
            x = start_x + bar_index * bar_slot
            value = bar.get("value")
            center = x + bar_w / 2
            if value is None:
                if bar.get("failure_text"):
                    parts.append(svg_text(center, y_of(0) - 30, "✗", 18, anchor="middle", color=RED, weight="bold"))
                    parts.append(svg_text(center, y_of(0) - 12, bar["failure_text"], 10, anchor="middle", color=RED))
                continue
            top_y = y_of(value)
            parts.append(f'<rect x="{x:.1f}" y="{top_y:.1f}" width="{bar_w:.1f}" height="{y_of(0) - top_y:.1f}" fill="{bar.get("color", "#374151")}" fill-opacity="{bar.get("opacity", 1)}" stroke="{bar.get("stroke", "none")}" stroke-width="2"/>')
            label_y = top_y - 6
            if bar.get("min") is not None and bar.get("max") is not None:
                parts.append(f'<line x1="{center:.1f}" y1="{y_of(bar["max"]):.1f}" x2="{center:.1f}" y2="{y_of(bar["min"]):.1f}" stroke="{INK}" stroke-width="1.5"/>')
                for cap in (bar["max"], bar["min"]):
                    parts.append(f'<line x1="{center - 5:.1f}" y1="{y_of(cap):.1f}" x2="{center + 5:.1f}" y2="{y_of(cap):.1f}" stroke="{INK}" stroke-width="1.5"/>')
                label_y = y_of(bar["max"]) - 6
            parts.append(svg_text(center, label_y, bar.get("label", fmt(value)), 11, anchor="middle"))
        parts.append(svg_text(group_x + group_w / 2, y_of(0) + 22, group["label"], 12, anchor="middle", weight="bold"))
        if group.get("sublabel"):
            parts.append(svg_text(group_x + group_w / 2, y_of(0) + 38, group["sublabel"], 10, anchor="middle", color=GREY))
        if group.get("failure_text"):
            parts.append(svg_text(group_x + group_w / 2, y_of(0) + 56, group["failure_text"], 10, anchor="middle", color=RED))
    parts.append("</svg>")
    return "\n".join(parts)


def job_label(agg: dict, multi_session: bool) -> str:
    return f"{agg['tool']} ({agg['session']})" if multi_session else agg["tool"]


def scaled(value, metric: str) -> float | None:
    return mib(value) if metric == "memory" and value is not None else value


def metric_groups(aggs: list, metric: str, palette: dict, multi_session: bool, measured_count: int) -> list:
    groups = []
    for agg in aggs:
        stat = agg[metric]
        failed, total = len(agg["failed"]), len(agg["measured"])
        failure_text = f"{failed}/{total} failed" if failed else ""
        bars = []
        if stat["median"] is not None:
            digits = 1 if metric == "memory" else 2
            bars.append({"value": scaled(stat["median"], metric), "min": scaled(stat["min"], metric), "max": scaled(stat["max"], metric), "color": palette[agg["tool"]], "label": fmt(scaled(stat["median"], metric), digits)})
            cold = {"wall": agg["cold_wall_s"], "cpu": agg["cold_cpu_s"], "memory": agg["cold_memory_bytes"]}[metric]
            if cold is not None:
                bars.append({"value": scaled(cold, metric), "color": palette[agg["tool"]], "opacity": 0.45, "label": fmt(scaled(cold, metric), digits)})
            if failed:
                bars[0]["stroke"] = RED
        else:
            bars.append({"failure_text": failure_text})
        groups.append(
            {
                "label": job_label(agg, multi_session),
                "bars": bars,
                "sublabel": f"{len(agg['ok'])}/{total} ok" if failed else "",
                "failure_text": failure_text if stat["median"] is not None else "",
            }
        )
    return groups


def totals_rows(aggs: list, multi_session: bool) -> tuple[list, dict]:
    rows, groups = [], {}
    keys = []
    for agg in aggs:
        key = (agg["tool"], agg["track"], agg["session"] if multi_session else None)
        if key not in keys:
            keys.append(key)
    keys.sort()
    for tool, track, session_name in keys:
        selected = [agg for agg in aggs if agg["tool"] == tool and agg["track"] == track and (session_name is None or agg["session"] == session_name)]
        complete = [agg for agg in selected if agg["measured"] and len(agg["ok"]) == len(agg["measured"])]
        total = sum(agg["wall"]["median"] for agg in complete) if complete else None
        compile_total = sum(agg["compile"]["median"] or 0 for agg in complete) if complete else None
        has_compile = any(agg["compile"]["median"] for agg in complete)
        label = job_label({"tool": tool, "session": session_name}, multi_session)
        rows.append(
            (
                label, track, fmt(total), fmt(compile_total) if has_compile else DASH, fmt(total - compile_total) if total is not None else DASH,
                f"{len(complete)}/{len(selected)} scenes complete",
            )
        )
        groups.setdefault(track, []).append(
            {"label": label, "bars": [{"value": total, "color": "#374151", "label": fmt(total)}] if total is not None else [{"failure_text": "incomplete"}], "failure_text": "" if total is not None else "incomplete"}
        )
    return rows, groups


def compare_section(session: dict, out_dir: str) -> list[str]:
    lines = []
    for group in session["compare"]["results"]:
        lines.extend([f"### {group['scene']} / {group['track']}", ""])
        sheet_rel = os.path.relpath(os.path.join(session["directory"], "compare", group["sheet"]["path"]), out_dir)
        lines.extend([f"[Contact sheet]({sheet_rel}) (columns: {', '.join(group['tools'])}; frames {', '.join(str(f) for f in group['frames'])})", ""])
        rows = []
        for pair in group["pairs"]:
            if "skipped" in pair:
                rows.append((pair["a"], pair["b"], DASH, DASH, DASH, DASH, f"skipped: {pair['skipped']}", ""))
            elif "error" in pair:
                rows.append((pair["a"], pair["b"], DASH, DASH, DASH, DASH, f"error: {pair['error']}", ""))
            else:
                psnr_mean = fmt(pair["psnr"]["mean"]) if pair["psnr"]["mean"] is not None else ("inf" if pair["psnr"]["inf_frames"] else DASH)
                psnr_min = fmt(pair["psnr"]["min"]) if pair["psnr"]["min"] is not None else ("inf" if pair["psnr"]["inf_frames"] else DASH)
                below = ", ".join(str(frame) for frame in pair["below_limit"])
                verdict = f"below {C.SSIM_LIMIT} at frames {below}" if pair["flagged"] else "ok"
                rows.append((pair["a"], pair["b"], fmt(pair["ssim"]["mean"], 3), fmt(pair["ssim"]["min"], 3), psnr_mean, psnr_min, verdict, pair.get("reason") or ""))
        lines.append(table(["Tool A", "Tool B", "SSIM mean", "SSIM min", "PSNR mean (dB)", "PSNR min (dB)", "Verdict", "Reason"], rows))
    return lines


def build_report(sessions: list, out_dir: str, notes: dict, charts: bool = True) -> tuple[str, dict]:
    multi_session = len(sessions) > 1
    palette = C.tool_palette({name for session in sessions for name in (session["plan"].get("tools") or {})})
    measured_phases = C.phase_names(max((session["plan"].get("measured_runs", 5) for session in sessions), default=5))[1:]
    aggs = [dict(aggregate_job(session, job["id"], measured_phases), session=session["name"]) for session in sessions for job in session["plan"].get("jobs", [])]
    scene_frames = {}
    for session in sessions:
        for name, scene in (session["plan"].get("scenes") or {}).items():
            scene_frames.setdefault(name, scene["frames"])
    scenes = list(scene_frames)
    tracks = sorted({agg["track"] for agg in aggs})
    lines = ["# Render benchmark report", ""]
    lines.append("Generated by `harness/report.py` from the raw JSON only. Median, minimum and maximum are over the measured runs; the cold run is the first run after `clean.sh` and is shown on its own. Failures stay in the tables and the charts.")
    lines.append("")
    for session in sessions:
        lines.extend([f"## Setup and versions: {session['name']}", "", table(["What", "Value"], machine_rows(session["plan"]))])
        lines.append(table(["Tool", "Lockfile(s)", "File hashes (sha256, first 10 characters)"], tool_hash_rows(session)))
        if session["plan"].get("metric_protocol"):
            lines.extend([f"Metric protocol: {session['plan']['metric_protocol']}", ""])
    charts_written = []
    for track in tracks:
        lines.extend([f"## Track: {track}", ""])
        if track == C.ANY_ENCODER_TRACK:
            lines.extend(["This track may use any encoder and is reported apart from the default and tuned tracks.", ""])
        for scene in scenes:
            selected = [agg for agg in aggs if agg["track"] == track and agg["scene"] == scene]
            if not selected:
                continue
            lines.extend([f"### {scene} ({scene_frames[scene]} frames)", ""])
            memory_figure = next((agg["memory_main"] for agg in selected if agg["memory_main"]), None)
            if charts:
                for metric, slug, what, ylabel in METRIC_CHARTS:
                    subtitle = f"median of {len(measured_phases)} measured runs with min–max; translucent bar: cold run"
                    if metric == "memory":
                        subtitle += f"; {'PSS' if memory_figure == 'pss' else 'RSS'}" if memory_figure else "; not measured"
                    filename = f"{slug}__{scene}__{track}.svg"
                    svg = svg_chart(f"{scene} / {track}: {what}", subtitle, ylabel, metric_groups(selected, metric, palette, multi_session, len(measured_phases)), [("median (min–max)", INK, 1.0), ("cold run", INK, 0.45)])
                    with open(os.path.join(out_dir, filename), "w", encoding="utf-8") as handle:
                        handle.write(svg)
                    charts_written.append(filename)
                    lines.extend([f"![{scene} / {track}: {what}]({filename})", ""])
            rows = []
            for agg in selected:
                rows.append(
                    (
                        job_label(agg, multi_session), agg["sweep_entry"] or DASH, fmt(agg["cold_wall_s"]), fmt(agg["wall"]["median"]), fmt(agg["wall"]["min"]), fmt(agg["wall"]["max"]), fmt(agg["cpu"]["median"]),
                        fmt(agg["compile"]["median"]) + (" (observed)" if agg["compile_source"] and agg["compile_source"].startswith("rustc") else ""),
                        fmt(mib(agg["pss"]["median"]), 1), fmt(mib(agg["rss"]["median"]), 1), fmt(mib(agg["memory"]["median"]), 1) if agg["memory_main"] else DASH, result_text(agg, measured_phases),
                    )
                )
            lines.append(
                table(
                    ["Tool", "Sweep entry", "Cold (s)", "Median (s)", "Min (s)", "Max (s)", "CPU (s)", "Compile (s)", "Peak PSS (MiB)", "Peak RSS (MiB)", "Main memory (MiB)", "Result"],
                    rows,
                )
            )
            memory_note = next((agg["memory_note"] for agg in selected if agg["memory_note"]), None)
            if memory_note:
                lines.extend([memory_note, ""])
            if any(agg["compile_source"] for agg in selected):
                lines.extend(["Compile column: from `harness-metric` lines in the render log, or (observed) the time rustc and linker processes were alive in the tree, sampled every 50 ms.", ""])
        totals, groups = totals_rows(aggs, multi_session)
        lines.extend(["### Totals per tool (sum of medians over scenes with every measured run ok)", ""])
        if charts:
            filename = f"total__{track}.svg"
            svg = svg_chart(f"Total wall time / {track}", "sum of medians over complete scenes", "seconds", groups.get(track, []), [("total", "#374151", 1.0)])
            with open(os.path.join(out_dir, filename), "w", encoding="utf-8") as handle:
                handle.write(svg)
            charts_written.append(filename)
            lines.extend([f"![total {track}]({filename})", ""])
        lines.append(table(["Tool", "Track", "Total (s)", "Compile (s)", "Total without compile (s)", "Coverage"], [row for row in totals if row[1] == track]))
    lines.extend(["## Sweep", ""])
    if any(session["sweep_results"] for session in sessions):
        for session in sessions:
            if session["sweep_results"]:
                lines.extend([f"**{session['name']}**", ""])
                section, written = sweep_tables(session, out_dir, charts)
                charts_written.extend(written)
                lines.extend(section)
    else:
        lines.extend(["No sweep recorded (`run.py sweep`).", ""])
    lines.extend(["## Failures", ""])
    failure_rows = [(session["name"], job["id"], line) for session in sessions for job in session["plan"].get("jobs", []) for line in failure_lines(session, job["id"])]
    lines.append(table(["Session", "Job", "Failure"], failure_rows) if failure_rows else "No failed, invalid or timed-out runs.\n")
    lines.extend(["## Deviations from the expected output", ""])
    deviation_rows = [
        (agg["session"], C.job_id(agg["tool"], agg["scene"], agg["track"]), name, expected, actual, ", ".join(sorted(set(phases))))
        for agg in aggs
        for (name, expected, actual), phases in sorted(agg["deviations"].items())
    ]
    lines.append(table(["Session", "Job", "Check", "Expected", "Actual", "Runs"], deviation_rows) if deviation_rows else "No deviations.\n")
    lines.extend(["## Encoder settings read from the output files", ""])
    encoder = [row for agg in aggs for row in encoder_rows(agg)]
    lines.append(
        table(
            ["Session", "Tool", "Track", "Sweep entry", "Scene", "Video codec", "Profile", "Rate control", "x264 preset (from the options written into the file)", "Key x264 options", "Audio", "Colour tags", "Run"],
            encoder,
        )
        if encoder
        else "No output to inspect.\n"
    )
    lines.extend(
        [
            "The preset is read from the x264 options string that libx264 writes into every output: it is the preset whose number of reference frames, subpixel refinement, trellis, motion search, weighted prediction, mixed references, mb-tree and lookahead all match. 'no standard preset matches' means the tool set its own options.",
            "",
        ]
    )
    lines.extend(["## What each clean.sh deletes", ""])
    for session in sessions:
        clean = clean_rows([agg for agg in aggs if agg["session"] == session["name"]])
        lines.extend([f"**{session['name']}**", "", table(["Tool", "Files deleted", "By top-level folder", "Examples"], clean) if clean else "No clean.sh deleted anything before a measured run.\n"])
    lines.extend(["## Run order", ""])
    for session in sessions:
        lines.extend([f"**{session['name']}** (seed {session['plan'].get('seed')})", "", order_section(session["plan"])])
    lines.extend(["## Setup cost", ""])
    setup = [row for session in sessions for row in setup_rows(session, notes)]
    if setup:
        lines.append(
            table(
                ["Session", "Tool", "Install from empty folder (s)", "Install status", "Rebuild after one-line change (s)", "Packages (MiB)", "Browsers (MiB)", "Toolchains (MiB)", "Build output (MiB)", "Disk after install (MiB)", "Installed tool folder (MiB)", "Note"],
                setup,
            )
        )
        lines.append("Install time: `setup.sh` run in a temporary copy of the tool folder holding only the committed source files; it includes downloads and compilation. Disk categories are a heuristic from folder names. Rebuild: a render after `touch.sh <scene>` minus a warm render before it, both without `clean.sh`.")
        lines.append("")
    else:
        lines.extend(["No setup step recorded (`run.py setup`).", ""])
    lines.extend(["## Picture check (SSIM at the fixed frames)", ""])
    compared = [session for session in sessions if session["compare"]]
    if compared:
        for session in compared:
            lines.extend([f"**{session['name']}**", "", *compare_section(session, out_dir)])
    else:
        lines.extend(["No comparison recorded (`compare.py`).", ""])
    summary = {
        "sessions": [session["name"] for session in sessions],
        "jobs": [
            {
                "session": agg["session"],
                "job": C.job_id(agg["tool"], agg["scene"], agg["track"]),
                "cold_wall_s": agg["cold_wall_s"],
                "wall": agg["wall"],
                "cpu": agg["cpu"],
                "compile": agg["compile"],
                "memory_main": agg["memory_main"],
                "pss_mib": mib(agg["pss"]["median"]),
                "rss_mib": mib(agg["rss"]["median"]),
                "ok": len(agg["ok"]),
                "failed": len(agg["failed"]),
                "deviations": len(agg["deviations"]),
            }
            for agg in aggs
        ],
        "charts": charts_written,
    }
    return "\n".join(lines) + "\n", summary


def parse_notes(items) -> dict:
    return {tool.strip(): text.strip() for tool, _, text in (item.partition("=") for item in items or [])}


def main(argv=None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    parser = argparse.ArgumentParser(prog="report.py", description="Markdown tables and SVG charts from the session JSON only.")
    parser.add_argument("sessions", nargs="+", help="session folders written by run.py")
    parser.add_argument("--out", help="output folder (default: <first session>/report)")
    parser.add_argument("--note", action="append", default=[], help="tool=text for the setup table, repeatable")
    parser.add_argument("--no-charts", action="store_true")
    args = parser.parse_args(argv)
    try:
        sessions = [load_session(directory) for directory in args.sessions]
        out_dir = args.out or os.path.join(sessions[0]["directory"], "report")
        os.makedirs(out_dir, exist_ok=True)
        markdown, summary = build_report(sessions, out_dir, parse_notes(args.note), charts=not args.no_charts)
        with open(os.path.join(out_dir, "report.md"), "w", encoding="utf-8") as handle:
            handle.write(markdown)
        C.write_json(os.path.join(out_dir, "summary.json"), summary)
        print(f"report: {os.path.join(out_dir, 'report.md')} ({len(summary['charts'])} charts)")
        return 1 if any(job["failed"] for job in summary["jobs"]) else 0
    except (C.HarnessError, OSError, json.JSONDecodeError, KeyError) as exc:
        print(f"error: {exc!r}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())