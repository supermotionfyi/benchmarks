import contextlib
import io
import json
import os
import shutil
import sys
import tempfile
import unittest

TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
if TESTS_DIR not in sys.path:
    sys.path.insert(0, TESTS_DIR)

import harness_support as S

report = S.load_module("harness_report", "report.py")


class RebuildText(unittest.TestCase):
    def test_a_tool_without_a_touch_hook_has_no_compile_step(self):
        rebuilds = [{"scene": "title", "rebuild_s": None, "change": {"method": "none", "error": "no touch.sh in the tool folder"}}]
        self.assertEqual(report.rebuild_text(rebuilds), "no compile step")

    def test_a_failed_rebuild_is_not_called_no_compile_step(self):
        rebuilds = [{"scene": "title", "rebuild_s": None, "change": {"method": "none", "error": "touch.sh exit code 1"}}]
        self.assertIn("touch.sh exit code 1", report.rebuild_text(rebuilds))

    def test_a_measured_rebuild_shows_its_time(self):
        self.assertEqual(report.rebuild_text([{"scene": "title", "rebuild_s": 0.98, "change": {"method": "touch.sh"}}]), "title 0.98 s")


C = report.C
MIB = 1024 * 1024
MEDIUM = {"rc": "crf", "crf": "18.0", "ref": "3", "subme": "7", "trellis": "1", "me": "hex", "weightp": "2", "mixed_ref": "1", "mbtree": "1", "rc_lookahead": "40", "bframes": "3", "keyint": "250"}
FASTER = {**MEDIUM, "ref": "2", "subme": "4", "trellis": "0", "weightp": "1", "mixed_ref": "0", "rc_lookahead": "20"}


def record(tool, phase, status="ok", wall=10.0, pss=100 * MIB, rss=150 * MIB, compile_s=None, deviations=None, reason=None, cpu=20.0, track="default", sweep_entry=None):
    return {
        "job": f"{tool}__title__{track}",
        "tool": tool,
        "scene": "title",
        "track": track,
        "phase": phase,
        "status": status,
        "final": True,
        "reason": reason,
        "sweep_entry": sweep_entry,
        "clean": {"returncode": 0, "deleted": {"deleted_files": 1, "deleted_by_top_level": {".cache": 5 * MIB}, "deleted_examples": [".cache/x"]}, "log": f"results/raw/s/logs/{tool}__title__{track}__{phase}.clean.log"},
        "render": {
            "wall_s": wall,
            "cpu_total_s": cpu,
            "compile_s": compile_s,
            "compile_source": "harness-metric line in the render log" if compile_s else None,
            "log": f"results/raw/s/logs/{tool}__title__{track}__{phase}.render.log",
            "memory": {"available": True, "main_figure": "pss", "peak_pss_sum_bytes": pss, "peak_rss_sum_bytes": rss, "note": "note on memory"},
            "checks": [{"name": "profile", "severity": "warn", "expected": "High", "actual": "Main", "ok": not deviations}],
            "deviations": deviations or [],
            "ffprobe": {"streams": [{"codec_type": "video", "codec_name": "h264", "profile": "High" if not deviations else "Main"}]},
            "encoder_settings": {"options": FASTER if deviations else MEDIUM},
        },
        "deviations": deviations or [],
    }


def make_session(root, name="s", with_setup=True, with_compare=True, with_sweep=True):
    session = os.path.join(root, "results", "raw", name)
    jobs = [f"{tool}__title__default" for tool in ("a", "b", "c")] + ["a__title__tuned"]
    plan = {
        "session": name,
        "created": "2026-12-31T00:00:00+00:00",
        "seed": 42,
        "measured_runs": 5,
        "timeout_s": 1200,
        "sample_interval_ms": 50,
        "ffprobe_frame_count_method": "packets",
        "subreaper": True,
        "platform_supported": True,
        "memory_note": C.MEMORY_NOTE_PSS,
        "metric_protocol": "a line 'harness-metric: <name>=<seconds>'",
        "git_commit": "abc123",
        "machine": {"system": "Linux", "kernel": "6.8.0", "machine": "x86_64", "cpu_count": 8, "mem_total_bytes": 32 * 1024 ** 3, "os_release": {"PRETTY_NAME": "Ubuntu 24.04.1 LTS"}, "lscpu": {"Model name": "Fake CPU", "Core(s) per socket": "4"}, "nvidia_smi": ["Fake GPU, 550.54, 24576 MiB"]},
        "versions": {"ffmpeg": {"first_line": "ffmpeg version 6.1.1"}, "ffprobe": {"first_line": "ffprobe version 6.1.1"}, "others": {"node": {"output": "v20.18.0"}}, "git": {"dirty_tool_files": []}},
        "scenes": {"title": {"frames": 150}},
        "expected": {"fps": 30},
        "tools": {"a": {"hashes": {"render.sh": "0123456789abcdef"}, "lockfiles": ["package-lock.json"]}, "b": {"hashes": {}, "lockfiles": []}, "c": {"hashes": {}, "lockfiles": []}},
        "jobs": [{"id": job, "tool": job.split("__")[0], "scene": "title", "track": job.split("__")[2]} for job in jobs],
        "order": [{"phase": "cold", "job": job} for job in jobs] + [{"phase": f"run{i}", "job": job} for i in range(1, 6) for job in jobs],
        "resume_events": [{"started": "2026-12-31T01:00:00+00:00", "warnings": ["a: files changed since the plan was written: render.sh"]}],
    }
    C.write_json(os.path.join(session, "plan.json"), plan)
    runs = [
        record("a", "cold", wall=20.0, compile_s=2.0),
        *[record("a", f"run{i}", wall=wall, compile_s=2.0) for i, wall in enumerate([10.0, 12.0, 11.0, 13.0, 12.0], start=1)],
        record("b", "cold", wall=40.0, deviations=[{"name": "profile", "expected": "High", "actual": "Main"}]),
        record("b", "run1", wall=30.0, deviations=[{"name": "profile", "expected": "High", "actual": "Main"}]),
        record("b", "run2", status="timeout", reason="render exceeded the 1200 s limit and was killed", deviations=[{"name": "profile", "expected": "High", "actual": "Main"}]),
        record("b", "run3", status="invalid", reason="output check failed: frame_count"),
        record("b", "run4", wall=31.0),
        record("b", "run5", wall=32.0),
        *[record("c", phase, status="failed", reason="exit code 1") for phase in ["cold", "run1", "run2", "run3", "run4", "run5"]],
        record("a", "cold", wall=15.0, track="tuned", sweep_entry={"name": "4 workers", "status": "ok"}),
        *[record("a", f"run{i}", wall=9.0, track="tuned", sweep_entry={"name": "4 workers", "status": "ok"}) for i in range(1, 6)],
    ]
    for entry in runs:
        C.write_json(os.path.join(session, "runs", f"{entry['job']}__{entry['phase']}.json"), entry)
    if with_setup:
        C.write_json(
            os.path.join(session, "setup", "a.json"),
            {
                "tool": "a",
                "final": True,
                "install": {"status": "ok", "wall_s": 123.4, "disk_after": {"bytes": 500 * MIB, "categories": {"packages": 300 * MIB, "browsers": 100 * MIB, "toolchains": 50 * MIB, "build_output": 50 * MIB, "other": 0}}},
                "disk_tool_folder": {"bytes": 600 * MIB},
                "rebuild": [{"scene": "title", "rebuild_s": 7.5, "change": {"method": "touch.sh"}}],
            },
        )
    if with_compare:
        C.write_json(
            os.path.join(session, "compare", "compare.json"),
            {
                "drawtext": True,
                "ssim_limit": 0.95,
                "results": [
                    {
                        "scene": "title",
                        "track": "default",
                        "frames": C.comparison_frames(150),
                        "tools": {"a": {"phase": "cold"}, "b": {"phase": "cold"}, "c": None},
                        "sheet": {"path": "title__default.jpg", "ok": True},
                        "pairs": [
                            {"a": "a", "b": "b", "flagged": True, "frames_compared": 10, "below_limit": [17, 33], "ssim": {"mean": 0.91, "min": 0.9}, "psnr": {"mean": 30.1, "min": 29.0, "inf_frames": 0}, "reason": "b skips the shadow"},
                            {"a": "a", "b": "c", "skipped": "no output for c"},
                        ],
                    }
                ],
            },
        )
        open(os.path.join(session, "compare", "title__default.jpg"), "wb").write(b"\xff\xd8")
    if with_sweep:
        scenes = ["cards", "effects"]

        def entry(name, env, walls, valid=True):
            return {"name": name, "env": env, "note": None, "valid": valid, "total_s": sum(walls) if valid else None, "scenes": {scene: {"median_s": wall if valid else None, "walls_s": [wall, wall] if valid else [wall, None], "statuses": ["ok", "ok"] if valid else ["ok", "failed"]} for scene, wall in zip(scenes, walls)}}

        C.write_json(
            os.path.join(session, "sweep", "a.json"),
            {
                "tool": "a",
                "status": "ok",
                "repeats": 2,
                "scenes": scenes,
                "entries": [entry("4 workers", {"WORKERS": "4"}, [10.0, 10.0]), entry("8 workers", {"WORKERS": "8"}, [12.0, 13.0]), entry("gpu", {"GPU": "1"}, [5.0, 5.0], valid=False)],
                "winner": {"name": "4 workers", "env": {"WORKERS": "4"}, "total_s": 20.0, "tied_with": []},
                "final": True,
            },
        )
    return session


class ReportFromJson(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="harness-report-test-")
        self.addCleanup(shutil.rmtree, self.root)
        self.session = make_session(self.root)
        self.out = os.path.join(self.session, "report")

    def run_report(self, *extra):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = report.main([self.session, "--note", "a=compiled from source here", *extra])
        text = open(os.path.join(self.out, "report.md"), encoding="utf-8").read()
        return code, text, output.getvalue()

    def test_tables_show_cold_median_min_max_memory_and_failures(self):
        code, text, output = self.run_report()
        self.assertEqual(code, 1)
        self.assertIn("| a | — | 20.00 | 12.00 | 10.00 | 13.00 | 20.00 | 2.00 | 100.0 | 150.0 | 100.0 | ok |", text)
        self.assertIn("| a | 4 workers | 15.00 | 9.00 | 9.00 | 9.00 |", text)
        self.assertIn("| b | — | 40.00 | 31.00 | 30.00 | 32.00 |", text)
        self.assertIn("3/5 ok, 2 failed; 1 deviation(s) |", text)
        self.assertIn("| c | — | — | — | — | — |", text)
        self.assertIn("failed 5/5 |", text)
        self.assertIn("run2: timeout (render exceeded the 1200 s limit and was killed)", text)
        self.assertIn("run3: invalid (output check failed: frame_count)", text)
        self.assertIn("cold: failed (exit code 1)", text)
        self.assertIn("| profile | \"High\" | \"Main\" |", text)
        self.assertIn("| a | default | 12.00 | 2.00 | 10.00 | 1/1 scenes complete |", text)
        self.assertIn("| a | tuned | 9.00 | — | 9.00 | 1/1 scenes complete |", text)
        self.assertIn("| b | default | — | — | — | 0/1 scenes complete |", text)
        self.assertIn("| a: files changed since the plan was written: render.sh |", text)
        self.assertIn("Ubuntu 24.04.1 LTS 6.8.0 x86_64", text)
        self.assertIn("Fake GPU, 550.54, 24576 MiB", text)
        self.assertIn("node v20.18.0", text)
        self.assertIn("note on memory", text)

    def test_setup_and_picture_sections_render_from_json(self):
        code, text, output = self.run_report()
        self.assertIn("| s | a | 123.40 | ok | title 7.50 s | 300 | 100 | 50 | 50 | 500 | 600 | compiled from source here |", text)
        self.assertIn("[Contact sheet](../compare/title__default.jpg)", text)
        self.assertIn("| a | b | 0.910 | 0.900 | 30.10 | 29.00 | below 0.95 at frames 17, 33 | b skips the shadow |", text)
        self.assertIn("| a | c | — | — | — | — | skipped: no output for c |  |", text)
        self.assertIn("Seed", text)
        self.assertIn("- **run1**: a__title__default", text)

    def test_sweep_section_lists_every_entry_and_the_winner(self):
        code, text, output = self.run_report()
        self.assertIn("## Sweep", text)
        self.assertIn("| 4 workers | WORKERS=4 |  | 10.00 | 10.00 | 20.00 | yes | yes |", text)
        self.assertIn("| 8 workers | WORKERS=8 |  | 12.00 | 13.00 | 25.00 | yes |  |", text)
        self.assertIn("| gpu | GPU=1 |  | — | — | — | no (cards: ok, failed; effects: ok, failed) |  |", text)
        self.assertIn("Chosen for the tuned runs: **4 workers** (WORKERS=4).", text)
        self.assertIn("No sweep.json for: b, c.", text)
        self.assertIn("![sweep a](sweep__a.svg)", text)
        self.assertTrue(os.path.isfile(os.path.join(self.out, "sweep__a.svg")))

    def test_encoder_table_shows_the_real_x264_settings_and_preset(self):
        code, text, output = self.run_report()
        self.assertIn("| s | a | default | — | title | h264 | High | crf, 18.0 | medium | ref=3 subme=7 trellis=1 me=hex weightp=2 mixed_ref=1 mbtree=1 rc_lookahead=40 bframes=3 keyint=250 | none |", text)
        self.assertIn("| s | b | default | — | title | h264 | Main | crf, 18.0 | faster |", text)
        self.assertIn("| s | a | tuned | 4 workers | title |", text)

    def test_clean_section_lists_what_was_deleted(self):
        code, text, output = self.run_report()
        self.assertIn("| a | 1 | .cache 5.0 MiB | .cache/x |", text)

    def test_without_setup_compare_or_sweep_the_sections_say_so(self):
        session = make_session(self.root, "bare", with_setup=False, with_compare=False, with_sweep=False)
        out = os.path.join(session, "report")
        with contextlib.redirect_stdout(io.StringIO()):
            code = report.main([session])
        text = open(os.path.join(out, "report.md"), encoding="utf-8").read()
        self.assertEqual(code, 1)
        self.assertIn("No setup step recorded", text)
        self.assertIn("No comparison recorded", text)
        self.assertIn("No sweep recorded", text)

    def test_exit_code_is_zero_without_failures(self):
        session = os.path.join(self.root, "results", "raw", "clean")
        os.makedirs(os.path.join(session, "runs"))
        shutil.copyfile(os.path.join(self.session, "plan.json"), os.path.join(session, "plan.json"))
        for phase in ["cold", "run1", "run2", "run3", "run4", "run5"]:
            for tool in ("a", "b"):
                C.write_json(os.path.join(session, "runs", f"{tool}__title__default__{phase}.json"), record(tool, phase))
        with contextlib.redirect_stdout(io.StringIO()):
            code = report.main([session])
        self.assertEqual(code, 0)
        text = open(os.path.join(session, "report", "report.md"), encoding="utf-8").read()
        self.assertIn("No failed, invalid or timed-out runs", text)
        self.assertIn("No deviations", text)


class ReportCharts(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="harness-chart-test-")
        self.addCleanup(shutil.rmtree, self.root)
        self.session = make_session(self.root)
        self.out = os.path.join(self.session, "report")
        with contextlib.redirect_stdout(io.StringIO()):
            report.main([self.session])

    def svg(self, name):
        return open(os.path.join(self.out, name), encoding="utf-8").read()

    def test_charts_are_written_for_every_scene_and_metric_and_totals(self):
        for name in ("wall__title__default.svg", "memory__title__default.svg", "cpu__title__default.svg", "total__default.svg", "wall__title__tuned.svg", "total__tuned.svg", "sweep__a.svg"):
            self.assertTrue(os.path.isfile(os.path.join(self.out, name)), name)
        self.assertIn("![title / default: wall time per render](wall__title__default.svg)", open(os.path.join(self.out, "report.md"), encoding="utf-8").read())

    def test_axes_start_at_zero_and_bars_carry_whiskers_and_failures(self):
        svg = self.svg("wall__title__default.svg")
        self.assertIn('viewBox="0 0 900 440"', svg)
        self.assertIn('>0</text>', svg)
        self.assertIn(">50</text>", svg)
        self.assertNotIn(">-</text>", svg)
        self.assertEqual(svg.count('stroke="#111827" stroke-width="1.5"/>'), 2 * 3)
        self.assertIn(">12.00</text>", svg)
        self.assertIn(">20.00</text>", svg)
        self.assertIn('stroke="#B91C1C" stroke-width="2"/>', svg)
        self.assertIn(">2/5 failed</text>", svg)
        self.assertIn(">✗</text>", svg)
        self.assertIn(">5/5 failed</text>", svg)
        self.assertIn(">0/5 ok</text>", svg)
        y_axis = svg.index('stroke="#111827" stroke-width="1.2"/>')
        self.assertLess(y_axis, svg.index('fill-opacity="1"'))

    def test_memory_chart_uses_mib_and_states_the_figure(self):
        svg = self.svg("memory__title__default.svg")
        self.assertIn("PSS", svg)
        self.assertIn(">100.0</text>", svg)
        self.assertIn("MiB", svg)

    def test_totals_chart_marks_incomplete_tools(self):
        svg = self.svg("total__default.svg")
        self.assertIn(">12.00</text>", svg)
        self.assertIn(">incomplete</text>", svg)

    def test_no_charts_option_writes_no_svg(self):
        out = os.path.join(self.root, "nocharts")
        with contextlib.redirect_stdout(io.StringIO()):
            report.main([self.session, "--out", out, "--no-charts"])
        self.assertEqual([name for name in os.listdir(out) if name.endswith(".svg")], [])
        self.assertNotIn(".svg)", open(os.path.join(out, "report.md"), encoding="utf-8").read())

    def test_several_sessions_label_every_row_with_its_session(self):
        other = make_session(self.root, "t2")
        out = os.path.join(self.root, "both")
        with contextlib.redirect_stdout(io.StringIO()):
            report.main([self.session, other, "--out", out])
        text = open(os.path.join(out, "report.md"), encoding="utf-8").read()
        self.assertIn("| a (s) |", text)
        self.assertIn("| a (t2) |", text)
        self.assertIn("| s | c__title__default |", text)
        self.assertIn("| t2 | c__title__default |", text)

    def test_nice_step_picks_readable_ticks(self):
        self.assertEqual(report.nice_step(0.3), 0.5)
        self.assertEqual(report.nice_step(1.0), 1.0)
        self.assertEqual(report.nice_step(7.0), 10.0)
        self.assertEqual(report.nice_step(0), 1.0)


class PresetGuess(unittest.TestCase):
    def test_every_standard_preset_is_recognised_from_its_options(self):
        for name, options in C.X264_PRESETS.items():
            self.assertEqual(C.x264_preset_guess(options), name)
        self.assertIsNone(C.x264_preset_guess({"ref": "3"}))
        self.assertIsNone(C.x264_preset_guess({**C.X264_PRESETS["medium"], "ref": "4"}))


if __name__ == "__main__":
    unittest.main()