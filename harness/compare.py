#!/usr/bin/env python3
from __future__ import annotations

import argparse
import itertools
import json
import os
import re
import shutil
import sys
import tempfile

HARNESS_DIR = os.path.dirname(os.path.abspath(__file__))
if HARNESS_DIR not in sys.path:
    sys.path.insert(0, HARNESS_DIR)

import common as C

SSIM_LINE = re.compile(r"^n:(\d+)\s+Y:([\d.]+)\s+U:([\d.]+)\s+V:([\d.]+)\s+All:([\d.]+)")
PSNR_LINE = re.compile(r"^n:(\d+)\s+mse_avg:([\d.e+-]+|inf)\s+mse_y:([\d.e+-]+|inf)\s+mse_u:([\d.e+-]+|inf)\s+mse_v:([\d.e+-]+|inf)\s+psnr_avg:([\d.]+|inf)\s+psnr_y:([\d.]+|inf)\s+psnr_u:([\d.]+|inf)\s+psnr_v:([\d.]+|inf)")
THUMB_WIDTH = 480
LABEL_FONT = os.path.join("assets", "fonts", "Inter-SemiBold.ttf")
FONT_SIZE = 20


def select_expression(frames) -> str:
    return "+".join(f"eq(n,{frame})" for frame in frames)


def parse_float(text: str) -> float | None:
    if text == "inf":
        return None
    return float(text)


def parse_ssim_stats(text: str) -> list[dict]:
    rows = []
    for line in text.splitlines():
        match = SSIM_LINE.match(line.strip())
        if match:
            rows.append({"n": int(match.group(1)), "y": float(match.group(2)), "u": float(match.group(3)), "v": float(match.group(4)), "all": float(match.group(5))})
    return rows


def parse_psnr_stats(text: str) -> list[dict]:
    rows = []
    for line in text.splitlines():
        match = PSNR_LINE.match(line.strip())
        if match:
            rows.append(
                {
                    "n": int(match.group(1)),
                    "mse_avg": parse_float(match.group(2)),
                    "psnr_avg": parse_float(match.group(6)),
                    "psnr_y": parse_float(match.group(7)),
                    "psnr_u": parse_float(match.group(8)),
                    "psnr_v": parse_float(match.group(9)),
                }
            )
    return rows


def mean(values) -> float | None:
    values = [value for value in values if value is not None]
    return round(sum(values) / len(values), 4) if values else None


def summarize(values):
    clean = [value for value in values if value is not None]
    return {
        "mean": mean(clean),
        "min": round(min(clean), 4) if clean else None,
        "max": round(max(clean), 4) if clean else None,
        "inf_frames": sum(1 for value in values if value is None),
    }


def ffmpeg_path() -> str:
    resolved = shutil.which("ffmpeg")
    if not resolved:
        raise C.HarnessError("ffmpeg is not installed or not on PATH")
    return resolved


def ffmpeg_supports_drawtext(ffmpeg: str) -> bool:
    result = C.command_output([ffmpeg, "-hide_banner", "-filters"], timeout=60)
    return result["returncode"] == 0 and re.search(r"\bdrawtext\b", result["stdout"]) is not None


def resolve_recorded_path(path: str, repo_root: str) -> str:
    if path.startswith("<repo>/"):
        path = path[len("<repo>/"):]
    return path if os.path.isabs(path) else os.path.join(repo_root, path)


def scene_fps(plan: dict, scene: str):
    scene_info = (plan.get("scenes") or {}).get(scene) or {}
    fps = scene_info.get("fps", (plan.get("expected") or {}).get("fps"))
    if isinstance(fps, float) and fps.is_integer():
        return int(fps)
    return fps


def choose_output(records: dict[str, dict], identifier: str) -> dict | None:
    phases = [C.COLD_PHASE] + list(C.MEASURED_RUN_NAMES)
    for phase in phases:
        record = records.get(f"{identifier}__{phase}")
        if not record or record.get("status") not in ("ok", "invalid"):
            continue
        output = (record.get("render") or {}).get("output") or {}
        if output.get("kept") and output.get("exists"):
            return {"phase": phase, "status": record["status"], "output": output}
    return None


def counted_frames(path: str, timeout: float) -> int | None:
    try:
        return C.frame_count(C.video_stream(C.ffprobe_json(path, timeout=timeout)))
    except C.HarnessError:
        return None


def pair_metrics(ffmpeg: str, first: str, second: str, frames: list[int], fps, workdir: str, timeout: float) -> dict:
    expression = select_expression(frames)
    frames_first = counted_frames(first, timeout)
    frames_second = counted_frames(second, timeout)
    ssim_log = os.path.join(workdir, "ssim.log")
    psnr_log = os.path.join(workdir, "psnr.log")
    for path in (ssim_log, psnr_log):
        if os.path.exists(path):
            os.remove(path)
    graph = (
        f"[0:v]select='{expression}',settb=1/{fps},setpts=N[a];"
        f"[1:v]select='{expression}',settb=1/{fps},setpts=N[b];"
        "[a]split[a1][a2];[b]split[b1][b2];"
        f"[a1][b1]ssim=shortest=1:stats_file={ssim_log}[s];"
        f"[a2][b2]psnr=shortest=1:stats_file={psnr_log}[p]"
    )
    argv = [ffmpeg, "-v", "error", "-y", "-i", first, "-i", second, "-filter_complex", graph, "-map", "[s]", "-map", "[p]", "-fps_mode", "passthrough", "-f", "null", "-"]
    result = C.command_output(argv, timeout=timeout)
    ssim_rows = parse_ssim_stats(C.read_text(ssim_log) or "")
    psnr_rows = parse_psnr_stats(C.read_text(psnr_log) or "")
    if result["returncode"] != 0 and not ssim_rows:
        return {"error": result["stderr"].strip()[-1500:], "frames_compared": 0}
    per_frame = []
    for index, frame in enumerate(frames):
        ssim = ssim_rows[index]["all"] if index < len(ssim_rows) else None
        psnr = psnr_rows[index]["psnr_avg"] if index < len(psnr_rows) else None
        per_frame.append({"frame": frame, "ssim": ssim, "psnr": psnr})
    ssim_values = [row["ssim"] for row in per_frame]
    psnr_values = [row["psnr"] for row in per_frame]
    ssim_summary = summarize(ssim_values)
    length_mismatch = frames_first != frames_second or (frames_first is not None and frames_first < len(frames))
    return {
        "frames_compared": len(ssim_rows),
        "frames_in_outputs": [frames_first, frames_second],
        "length_mismatch": length_mismatch,
        "per_frame": per_frame,
        "ssim": ssim_summary,
        "psnr": summarize(psnr_values),
        "below_limit": [row["frame"] for row in per_frame if row["ssim"] is not None and row["ssim"] < C.SSIM_LIMIT],
        "flagged": bool(ssim_summary["mean"] is None or ssim_summary["mean"] < C.SSIM_LIMIT or len(ssim_rows) < len(frames) or length_mismatch),
        "ffmpeg_ok": result["returncode"] == 0,
    }


def extract_frames(ffmpeg: str, path: str, frames: list[int], pattern: str, fmt: str, timeout: float) -> int:
    expression = select_expression(frames)
    argv = [ffmpeg, "-v", "error", "-y", "-i", path, "-vf", f"select='{expression}'", "-fps_mode", "passthrough", "-frames:v", str(len(frames))]
    if fmt == "jpg":
        argv += ["-q:v", "2"]
    argv.append(pattern)
    result = C.command_output(argv, timeout=timeout)
    if result["returncode"] != 0:
        return 0
    return len([name for name in os.listdir(os.path.dirname(pattern)) if name.startswith(os.path.basename(pattern).split("%")[0])])


def make_placeholder(ffmpeg: str, path: str, width: int, height: int, timeout: float = 60.0) -> bool:
    result = C.command_output([ffmpeg, "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c=0x1c1c1c:s={width}x{height}:d=1", "-frames:v", "1", path], timeout=timeout)
    return result["returncode"] == 0


def escape_filter_path(path: str) -> str:
    return path.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")


def cell_filter(index: int, width: int, height: int, labels: list[tuple[str, str]], fontfile: str | None) -> str:
    chain = [f"[{index}:v]scale={width}:{height}:flags=bicubic"]
    font = f"fontfile={escape_filter_path(fontfile)}:" if fontfile else ""
    for text, position in labels:
        chain.append(f"drawtext={font}text='{text}':{position}:fontsize={FONT_SIZE}:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=6")
    return ",".join(chain) + f"[c{index}]"


def build_sheet(ffmpeg: str, cells: list[list[str | None]], labels: list[list[tuple[str, str]]], width: int, height: int, columns: int, fontfile: str | None, output: str, fmt: str, workdir: str, timeout: float, with_labels: bool = True) -> dict:
    placeholder = os.path.join(workdir, "placeholder.png")
    make_placeholder(ffmpeg, placeholder, width, height)
    inputs = []
    filters = []
    flat = [cell for row in cells for cell in row]
    flat_labels = [label for row in labels for label in row]
    for index, cell in enumerate(flat):
        inputs += ["-i", cell if cell else placeholder]
        cell_labels = flat_labels[index] if with_labels else []
        filters.append(cell_filter(index, width, height, cell_labels, fontfile))
    layout = "|".join(f"{(index % columns) * width}_{(index // columns) * height}" for index in range(len(flat)))
    filters.append("".join(f"[c{index}]" for index in range(len(flat))) + f"xstack=inputs={len(flat)}:layout={layout}[out]")
    argv = [ffmpeg, "-v", "error", "-y", *inputs, "-filter_complex", ";".join(filters), "-map", "[out]", "-frames:v", "1"]
    if fmt == "jpg":
        argv += ["-q:v", "2"]
    argv.append(output)
    result = C.command_output(argv, timeout=timeout)
    return {"ok": result["returncode"] == 0, "error": None if result["returncode"] == 0 else result["stderr"].strip()[-1500:]}


def compare_group(ffmpeg: str, scene: str, track: str, fps: int, frames_expected: int, tools: dict[str, dict], out_dir: str, args, drawtext: bool, fontfile: str | None, repo_root: str, reasons: dict) -> dict:
    frames = C.comparison_frames(frames_expected)
    group_dir = os.path.join(out_dir, "frames")
    os.makedirs(group_dir, exist_ok=True)
    width = args.thumb_width
    height = max(2, round(width * 9 / 16))
    extracted = {}
    for name, entry in tools.items():
        if entry is None:
            extracted[name] = []
            continue
        pattern = os.path.join(group_dir, f"{scene}__{track}__{name}__%02d.{args.format}")
        for stale in os.listdir(group_dir):
            if stale.startswith(f"{scene}__{track}__{name}__"):
                os.remove(os.path.join(group_dir, stale))
        count = extract_frames(ffmpeg, entry["path"], frames, pattern, args.format, args.timeout)
        extracted[name] = [os.path.join(group_dir, f"{scene}__{track}__{name}__{index + 1:02d}.{args.format}") if index < count else None for index in range(len(frames))]
    cells = []
    labels = []
    for row, frame in enumerate(frames):
        cells.append([extracted[name][row] if extracted[name] else None for name in tools])
        row_labels = []
        for column, name in enumerate(tools):
            if extracted[name] and extracted[name][row]:
                cell_labels = []
                if row == 0:
                    cell_labels.append((name, "x=8:y=8"))
                if column == 0:
                    cell_labels.append((f"frame {frame}", "x=8:y=h-text_h-8"))
                row_labels.append(cell_labels)
            else:
                status = "no output" if tools[name] is None else "missing frame"
                row_labels.append([(status, "x=(w-text_w)/2:y=(h-text_h)/2")])
        labels.append(row_labels)
    sheet_path = os.path.join(out_dir, f"{scene}__{track}.{args.format}")
    sheet = {"ok": False, "error": "ffmpeg has no drawtext filter", "labels": False}
    if drawtext:
        sheet = {**build_sheet(ffmpeg, cells, labels, width, height, len(tools), fontfile, sheet_path, args.format, args.workdir, args.timeout), "labels": True}
    if not sheet["ok"]:
        unlabeled = build_sheet(ffmpeg, cells, labels, width, height, len(tools), None, sheet_path, args.format, args.workdir, args.timeout, with_labels=False)
        sheet = {**unlabeled, "labels": False, "labeled_error": sheet.get("error")} if unlabeled["ok"] else {**sheet, "labels": False}
    pairs = []
    for first, second in itertools.combinations(sorted(tools), 2):
        if tools[first] is None or tools[second] is None:
            pairs.append({"a": first, "b": second, "skipped": "no output for " + ", ".join(name for name in (first, second) if tools[name] is None)})
            continue
        metrics = pair_metrics(ffmpeg, tools[first]["path"], tools[second]["path"], frames, fps, args.workdir, args.timeout)
        if "error" in metrics:
            pairs.append({"a": first, "b": second, "error": metrics["error"], "flagged": True})
            continue
        key = f"{scene}/{track}/{first}/{second}"
        key_reverse = f"{scene}/{track}/{second}/{first}"
        metrics["reason"] = reasons.get(key, reasons.get(key_reverse))
        metrics["a"], metrics["b"] = first, second
        pairs.append(metrics)
    return {
        "scene": scene,
        "track": track,
        "frames": frames,
        "tools": {name: None if entry is None else {"path": C.display_path(entry["path"], repo_root), "phase": entry["phase"], "status": entry["status"], "sha256": entry["output"].get("sha256"), "frames": entry.get("frames")} for name, entry in tools.items()},
        "pairs": pairs,
        "sheet": {"path": os.path.basename(sheet_path), "labels": bool(drawtext), **(sheet or {})},
        "thumb": {"width": width, "height": height},
    }


def format_value(value, digits=3) -> str:
    return "-" if value is None else f"{value:.{digits}f}"


def format_psnr(summary: dict, key: str, digits=2) -> str:
    if summary[key] is None:
        return "inf" if summary["inf_frames"] else "-"
    return f"{summary[key]:.{digits}f}"


def render_markdown(results: list[dict], plan_summary: dict) -> str:
    lines = [f"# Picture comparison at {C.COMPARISON_FRAME_COUNT} fixed frames", ""]
    lines.append(plan_summary["intro"])
    lines.append("")
    for group in results:
        lines.append(f"## {group['scene']} / {group['track']}")
        lines.append("")
        lines.append(f"Frames: {', '.join(str(frame) for frame in group['frames'])}. Columns: {', '.join(group['tools'])}.")
        lines.append("")
        if group["sheet"].get("ok"):
            lines.append(f"![{group['scene']} {group['track']}]({group['sheet']['path']})")
        else:
            lines.append(f"Contact sheet could not be built: {group['sheet'].get('error')}")
        lines.append("")
        lines.append("| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |")
        lines.append("|---|---|---:|---:|---:|---:|---:|---|---|")
        for pair in group["pairs"]:
            if "skipped" in pair:
                lines.append(f"| {pair['a']} | {pair['b']} | - | - | - | - | - | skipped: {pair['skipped']} | |")
                continue
            if "error" in pair:
                lines.append(f"| {pair['a']} | {pair['b']} | 0 | - | - | - | - | ERROR: {pair['error'].splitlines()[-1] if pair['error'] else ''} | |")
                continue
            flag = "yes" if pair["flagged"] else ""
            if pair.get("length_mismatch"):
                flag += f" (outputs have {pair['frames_in_outputs'][0]} and {pair['frames_in_outputs'][1]} frames)"
            if pair["below_limit"]:
                flag += f" (frames {', '.join(str(f) for f in pair['below_limit'])})"
            psnr_mean = format_psnr(pair["psnr"], "mean")
            psnr_min = format_psnr(pair["psnr"], "min")
            lines.append(
                f"| {pair['a']} | {pair['b']} | {pair['frames_compared']} | {format_value(pair['ssim']['mean'])} | {format_value(pair['ssim']['min'])} | {psnr_mean} | {psnr_min} | {flag} | {pair.get('reason') or ''} |"
            )
        lines.append("")
        outputs = [f"{name}: " + ("no kept output" if entry is None else f"run {entry['phase']}, {entry['status']}") for name, entry in group["tools"].items()]
        lines.append("Outputs used: " + "; ".join(outputs))
        lines.append("")
    return "\n".join(lines)


def load_reasons(path: str | None) -> dict:
    if not path:
        return {}
    return C.read_json(path)


def main(argv=None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    parser = argparse.ArgumentParser(prog="compare.py", description="SSIM and PSNR between every pair of tools at the fixed frames, plus a contact sheet per scene.")
    parser.add_argument("session", nargs="?", help="a session folder written by run.py measure")
    parser.add_argument("--repo-root", help="repository root (default: the folder that contains harness/)")
    parser.add_argument("--out", help="output folder (default: <session>/compare)")
    parser.add_argument("--scenes", help="comma separated scene names")
    parser.add_argument("--tracks", help="comma separated tracks")
    parser.add_argument("--tools", help="comma separated tool names in column order")
    parser.add_argument("--file", action="append", default=[], help="tool=path.mp4 for a manual comparison (repeatable)")
    parser.add_argument("--scene-name", default="manual")
    parser.add_argument("--track-name", default="default")
    parser.add_argument("--frames-expected", type=int, default=150)
    parser.add_argument("--fps", type=int, default=C.DEFAULT_FPS)
    parser.add_argument("--thumb-width", type=int, default=THUMB_WIDTH)
    parser.add_argument("--format", choices=("jpg", "png"), default="jpg")
    parser.add_argument("--keep-frames", action="store_true")
    parser.add_argument("--reasons", help="JSON file mapping 'scene/track/toolA/toolB' to the published reason for a low SSIM")
    parser.add_argument("--timeout", type=float, default=600.0)
    args = parser.parse_args(argv)
    repo_root = os.path.abspath(args.repo_root) if args.repo_root else os.path.dirname(HARNESS_DIR)
    ffmpeg = ffmpeg_path()
    drawtext = ffmpeg_supports_drawtext(ffmpeg)
    fontfile = os.path.join(repo_root, LABEL_FONT) if os.path.isfile(os.path.join(repo_root, LABEL_FONT)) else None
    reasons = load_reasons(args.reasons)
    args.workdir = tempfile.mkdtemp(prefix="harness-compare-")
    try:
        if args.file:
            out_dir = args.out or os.path.join(os.getcwd(), "compare")
            os.makedirs(out_dir, exist_ok=True)
            tools = {}
            for item in args.file:
                name, _, path = item.partition("=")
                tools[name] = {"path": path, "phase": "given", "status": "given", "output": {}} if path and os.path.isfile(path) else None
            results = [compare_group(ffmpeg, args.scene_name, args.track_name, args.fps, args.frames_expected, tools, out_dir, args, drawtext, fontfile, repo_root, reasons)]
            summary = {"intro": f"Manual comparison of {len(tools)} files at {args.frames_expected} expected frames."}
        else:
            if not args.session:
                parser.error("give a session folder or --file tool=path.mp4")
            session = C.Session(args.session)
            plan = session.load_plan()
            records = session.final_records()
            out_dir = args.out or os.path.join(session.directory, "compare")
            os.makedirs(out_dir, exist_ok=True)
            scenes = C.split_list(args.scenes) or sorted(plan["scenes"])
            tracks = C.split_list(args.tracks) or plan["tracks"]
            names = C.split_list(args.tools) or sorted(plan["tools"])
            results = []
            for track in tracks:
                for scene in scenes:
                    tools = {}
                    for name in names:
                        chosen = choose_output(records, C.job_id(name, scene, track))
                        if chosen is None:
                            tools[name] = None
                            continue
                        path = resolve_recorded_path(chosen["output"]["path"], repo_root)
                        if not os.path.isfile(path):
                            tools[name] = None
                            continue
                        try:
                            info = C.ffprobe_json(path, timeout=args.timeout)
                            frames_actual = C.frame_count(C.video_stream(info))
                        except C.HarnessError:
                            frames_actual = None
                        tools[name] = {**chosen, "path": path, "frames": frames_actual}
                    results.append(compare_group(ffmpeg, scene, track, scene_fps(plan, scene), plan["scenes"][scene]["frames"], tools, out_dir, args, drawtext, fontfile, repo_root, reasons))
            summary = {"intro": f"Session {session.name}, seed {plan['seed']}. Every pair at the fixed frames; SSIM below {C.SSIM_LIMIT} is looked into by eye."}
        if not args.keep_frames:
            shutil.rmtree(os.path.join(out_dir, "frames"), ignore_errors=True)
        flagged = sum(1 for group in results for pair in group["pairs"] if pair.get("flagged") or "skipped" in pair or "error" in pair)
        document = {"results": results, "flagged_pairs": flagged, "ssim_limit": C.SSIM_LIMIT, "drawtext": drawtext}
        C.write_json(os.path.join(out_dir, "compare.json"), document)
        markdown = render_markdown(results, summary)
        with open(os.path.join(out_dir, "compare.md"), "w", encoding="utf-8") as handle:
            handle.write(markdown)
        print(markdown)
        print(f"written to {out_dir}", file=sys.stderr)
        return 1 if flagged else 0
    except C.HarnessError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    finally:
        shutil.rmtree(args.workdir, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())