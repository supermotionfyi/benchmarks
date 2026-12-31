#!/usr/bin/env python3
import argparse
import json
import os
import sys

DEMOS = ("arm", "svg-in-3d", "neon-triangle")


def load_json(path):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def write_json(path, data):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(data, handle, indent=2)
        handle.write("\n")


def collect(args):
    data = {"machine": args.machine, "demos": {}}
    if os.path.isfile(args.output):
        try:
            existing = load_json(args.output)
            if isinstance(existing.get("demos"), dict):
                data["demos"].update(existing["demos"])
        except (OSError, json.JSONDecodeError):
            pass
    missing = []
    for demo in DEMOS:
        path = os.path.join(args.repo_root, "demos", demo, "fframes", "build", "compile.json")
        try:
            raw = load_json(path)
            data["demos"][demo] = {
                "compile_s": float(raw["compile_s"]),
                "target_bytes": int(raw["target_bytes"]),
                "crates": int(raw["crates"]),
            }
        except (OSError, ValueError, KeyError, TypeError, json.JSONDecodeError):
            missing.append(demo)
    ordered = {"machine": args.machine, "demos": {demo: data["demos"][demo] for demo in DEMOS if demo in data["demos"]}}
    write_json(args.output, ordered)
    if missing:
        print(f"compile_data: missing compile.json for {', '.join(missing)}", file=sys.stderr)
    return 0


def report(args):
    data = load_json(args.input)
    machine = data.get("machine", "unknown")
    lines = [
        "# FFrames clean compile cost",
        "",
        f"Machine: `{machine}`.",
        "",
        "Clean `cargo build --release --locked` time and `build/target` size per demo, separate from render times. "
        "The `Compile (s)` column in `report.md` is only the no-change check that each FFrames render command runs, not the clean compile below. "
        "Super Motion, Remotion and HyperFrames have no compile step.",
        "",
        "| Demo | Clean compile (s) | build/target (bytes) | Crates |",
        "|---|---:|---:|---:|",
    ]
    for demo in DEMOS:
        entry = (data.get("demos") or {}).get(demo)
        if not entry:
            continue
        lines.append(f"| {demo} | {float(entry['compile_s']):.3f} | {int(entry['target_bytes'])} | {int(entry['crates'])} |")
    lines.extend(["", "Crates are the `[[package]]` entries in each demo's `Cargo.lock`.", ""])
    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    with open(args.output, "w", encoding="utf-8") as handle:
        handle.write("\n".join(lines))
    return 0


def summary(args):
    data = load_json(args.input)
    print(f"machine: {data.get('machine', 'unknown')}")
    for demo in DEMOS:
        entry = (data.get("demos") or {}).get(demo)
        if entry:
            print(
                f"{demo}: {float(entry['compile_s']):.3f} s clean compile, "
                f"{int(entry['target_bytes'])} bytes build/target, {int(entry['crates'])} crates"
            )
    return 0


def main():
    parser = argparse.ArgumentParser(prog="compile_data.py")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("collect")
    p.add_argument("--repo-root", required=True)
    p.add_argument("--output", required=True)
    p.add_argument("--machine", required=True)
    p.set_defaults(func=collect)
    p = sub.add_parser("report")
    p.add_argument("--input", required=True)
    p.add_argument("--output", required=True)
    p.set_defaults(func=report)
    p = sub.add_parser("summary")
    p.add_argument("--input", required=True)
    p.set_defaults(func=summary)
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
