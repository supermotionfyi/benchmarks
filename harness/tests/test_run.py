import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from unittest import mock

TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
if TESTS_DIR not in sys.path:
    sys.path.insert(0, TESTS_DIR)

import harness_support as S

run = S.load_module("harness_run", "run.py")
C = run.C


def measure(repo_root, name, extra=()):
    results = os.path.join(repo_root, "results", "raw")
    argv = ["measure", "--repo-root", repo_root, "--results-dir", results, "--name", name, "--tracks", "default", *extra]
    output = io.StringIO()
    with contextlib.redirect_stdout(output):
        code = run.main(argv)
    return code, os.path.join(results, name), output.getvalue()


def load_records(session):
    records = {}
    for entry in os.listdir(os.path.join(session, "runs")):
        with open(os.path.join(session, "runs", entry), encoding="utf-8") as handle:
            records[entry[: -len(".json")]] = json.load(handle)
    return records


class OneAtATime(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root)

    def write_stat(self, busy, idle):
        S.write_file(os.path.join(self.root, "stat"), f"cpu {busy} 0 0 {idle} 0 0 0 0 0 0\n")

    def test_second_benchmark_is_refused_until_the_first_ends(self):
        lock = os.path.join(self.root, "lock")
        with run.only_one_benchmark(lock):
            with self.assertRaisesRegex(C.HarnessError, "already running"):
                with run.only_one_benchmark(lock):
                    self.fail("two benchmarks at once")
        with run.only_one_benchmark(lock):
            pass

    def test_busy_machine_stops_the_run_and_a_quiet_one_does_not(self):
        original = (run.time.sleep, run.gpu_busy_percent)
        self.addCleanup(lambda: (setattr(run.time, "sleep", original[0]), setattr(run, "gpu_busy_percent", original[1])))
        run.gpu_busy_percent = lambda: None
        self.write_stat(100, 100)
        run.time.sleep = lambda _: self.write_stat(180, 120)
        with self.assertRaisesRegex(C.HarnessError, "not quiet"):
            run.wait_until_quiet(self.root, timeout_s=0)
        self.write_stat(100, 100)
        run.time.sleep = lambda _: self.write_stat(101, 199)
        self.assertEqual(run.wait_until_quiet(self.root, timeout_s=0)["cpu_busy_share"], 0.01)

    def test_machine_without_proc_stat_is_not_checked(self):
        self.assertIsNone(run.wait_until_quiet(self.root))


class PlanAndScenes(unittest.TestCase):
    def test_plan_order_is_seeded_and_covers_every_job_once_per_phase(self):
        jobs = ["a__title__default", "b__title__default", "c__title__default"]
        first = C.planned_order(jobs, 7, 2)
        second = C.planned_order(jobs, 7, 2)
        self.assertEqual(first, second)
        self.assertNotEqual(first, C.planned_order(jobs, 8, 2))
        self.assertEqual([item["phase"] for item in first], ["cold"] * 3 + ["run1"] * 3 + ["run2"] * 3)
        for phase in ("cold", "run1", "run2"):
            self.assertEqual(sorted(item["job"] for item in first if item["phase"] == phase), sorted(jobs))

    def test_real_scene_files_parse_into_frames_and_audio(self):
        scenes = C.parse_scenes(os.path.join(os.path.dirname(S.HARNESS_DIR), "scenes"))
        self.assertEqual({name: scene["frames"] for name, scene in scenes.items()}, {"cards": 150, "effects": 150, "footage": 300, "long": 1800, "title": 150})
        self.assertIs(scenes["long"]["audio"], True)
        self.assertIs(scenes["footage"]["audio"], False)
        self.assertEqual((scenes["title"]["width"], scenes["title"]["height"], scenes["title"]["fps"]), (1920, 1080, 30))

    def test_scene_files_can_override_common_size_and_fps(self):
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root)
        S.write_file(os.path.join(root, "COMMON.md"), "# Shared\n\n1920x1080, 30 fps.\n")
        S.write_file(os.path.join(root, "slow.md"), "# slow: 12 frames\n\n- 1920x1080, 60 fps.\n- Silent.\n")
        S.write_file(os.path.join(root, "small.md"), "# small: 8 frames\n\n- 640x360, 24 fps.\n- Audio: tone.\n")
        scenes = C.parse_scenes(root)
        self.assertEqual((scenes["slow"]["width"], scenes["slow"]["height"], scenes["slow"]["fps"]), (1920, 1080, 60))
        self.assertEqual((scenes["small"]["width"], scenes["small"]["height"], scenes["small"]["fps"]), (640, 360, 24))

    def test_scene_file_without_frame_count_is_an_error(self):
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root)
        S.write_file(os.path.join(root, "COMMON.md"), "64x36, 30 fps.\n")
        S.write_file(os.path.join(root, "odd.md"), "# odd: some frames\n")
        with self.assertRaises(C.HarnessError):
            C.parse_scenes(root)

    def test_comparison_frames_follow_the_methodology_formula(self):
        self.assertEqual(C.comparison_frames(150), [0, 17, 33, 50, 66, 83, 99, 116, 132, 149])
        self.assertEqual(C.comparison_frames(300), [0, 33, 66, 100, 133, 166, 199, 233, 266, 299])
        self.assertEqual(C.comparison_frames(1800)[0], 0)
        self.assertEqual(C.comparison_frames(1800)[-1], 1799)
        self.assertEqual(C.comparison_frames(3), [0, 1, 2])


class FakeProcMemory(unittest.TestCase):
    def setUp(self):
        self.proc = tempfile.mkdtemp(prefix="fake-proc-")
        self.addCleanup(shutil.rmtree, self.proc)
        S.write_fake_proc(
            self.proc,
            [
                {"pid": 1, "ppid": 0, "comm": "init", "rss_pages": 10},
                {"pid": 2, "ppid": 1, "comm": "harness", "rss_pages": 10, "pss_kb": 10},
                {"pid": 100, "ppid": 2, "comm": "render.sh", "rss_pages": 100, "pss_kb": 400, "starttime": 5},
                {"pid": 101, "ppid": 100, "comm": "node", "rss_pages": 500, "pss_kb": 2000, "starttime": 6},
                {"pid": 102, "ppid": 101, "comm": "chrome", "rss_pages": 300, "pss_kb": "denied", "starttime": 7},
                {"pid": 103, "ppid": 100, "comm": "node", "state": "Z", "rss_pages": 0, "starttime": 8},
                {"pid": 104, "ppid": 2, "comm": "esbuild", "rss_pages": 50, "pss_kb": 100, "starttime": 9},
                {"pid": 200, "ppid": 1, "comm": "unrelated", "rss_pages": 9999, "pss_kb": 9999},
                {"pid": 201, "ppid": 200, "comm": "also-unrelated", "rss_pages": 9999, "pss_kb": 9999},
            ],
        )
        # root can read a mode 0 file, so the denied process is refused here instead
        denied = os.path.join(self.proc, "102", "smaps_rollup")
        real_open = os.open

        def refuse_denied(path, *args, **kwargs):
            if path == denied and os.path.exists(denied):
                raise PermissionError(13, "Permission denied", path)
            return real_open(path, *args, **kwargs)

        patcher = mock.patch.object(run.os, "open", refuse_denied)
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_process_tree_follows_ancestry_and_reparented_orphans(self):
        processes = run.list_processes(self.proc)
        tree = run.process_tree(processes, root_pid=100, owner_pid=2)
        self.assertEqual(sorted(tree), [100, 101, 102, 103, 104])

    def test_sample_sums_rss_and_pss_over_the_tree_and_counts_denied_pss(self):
        sampler = run.MemorySampler(root_pid=100, owner_pid=2, proc_root=self.proc)
        sampler.started_at = time.monotonic()
        sampler.take_sample()
        elapsed, rss, pss, live, pss_read, pss_missing, pss_denied, pss_error = sampler.samples[0]
        page = sampler.page_size
        self.assertEqual(rss, (100 + 500 + 300 + 0 + 50) * page)
        self.assertEqual(pss, (400 + 2000 + 100) * 1024)
        self.assertEqual(live, 4)
        self.assertEqual((pss_read, pss_missing, pss_denied, pss_error), (3, 0, 1, 0))

    def test_summary_reports_peaks_observed_processes_and_unreadable_pss(self):
        sampler = run.MemorySampler(root_pid=100, owner_pid=2, proc_root=self.proc, interval_s=0.01)
        sampler.start()
        time.sleep(0.12)
        sampler.stop()
        summary = sampler.summary()
        self.assertTrue(summary["available"])
        self.assertGreater(summary["samples"], 3)
        self.assertEqual(summary["peak_rss_sum_bytes"], 950 * sampler.page_size)
        self.assertEqual(summary["peak_pss_sum_bytes"], 2500 * 1024)
        self.assertEqual(summary["pss_read_errors"]["denied"] > 0, True)
        self.assertIn("lower bound", summary["note"])
        self.assertEqual(summary["observed_processes"]["node"]["processes"], 2)
        self.assertEqual(summary["max_live_processes"], 4)
        self.assertIn("Shared pages", summary["note"] + C.MEMORY_NOTE_RSS)

    def test_summary_without_pss_falls_back_to_rss_with_the_shared_pages_note(self):
        for pid in (100, 101, 102, 104):
            os.remove(os.path.join(self.proc, str(pid), "smaps_rollup"))
        sampler = run.MemorySampler(root_pid=100, owner_pid=2, proc_root=self.proc)
        sampler.started_at = time.monotonic()
        sampler.take_sample()
        summary = sampler.summary()
        self.assertEqual(summary["main_figure"], "rss")
        self.assertFalse(summary["pss_available"])
        self.assertIsNone(summary["peak_pss_sum_bytes"])
        self.assertIn("count once per process", summary["note"])

    def test_missing_proc_root_is_reported_not_hidden(self):
        sampler = run.MemorySampler(root_pid=100, owner_pid=2, proc_root=os.path.join(self.proc, "nope"))
        sampler.start()
        time.sleep(0.05)
        sampler.stop()
        summary = sampler.summary()
        self.assertFalse(summary["available"])
        self.assertIn("not measured", summary["note"])

    def test_compile_time_is_observed_from_rustc_lifetimes_and_metric_lines(self):
        sampler = run.MemorySampler(root_pid=100, owner_pid=2, proc_root=self.proc)
        sampler.started_at = time.monotonic()
        sampler.take_sample()
        self.assertIsNone(sampler.summary()["compile_observed_s"])
        S.write_fake_proc(self.proc, [{"pid": 105, "ppid": 100, "comm": "rustc", "rss_pages": 10, "pss_kb": 10, "starttime": 11}])
        sampler.take_sample()
        compile_s, source = run.compile_time({}, sampler.summary())
        self.assertGreater(compile_s, 0)
        self.assertIn("rustc", source)
        self.assertEqual(run.compile_time({"compile_s": 4.5}, sampler.summary()), (4.5, "harness-metric line in the render log"))
        self.assertEqual(run.compile_time({}, None), (None, None))


class FakeProcUnreachable(unittest.TestCase):
    def test_unreachable_proc_still_enforces_the_timeout(self):
        sampler = run.MemorySampler(root_pid=999999, owner_pid=1, proc_root=os.path.join(tempfile.gettempdir(), "no-such-proc"), interval_s=0.01, timeout_s=0.05)
        fired = threading.Event()
        sampler.on_timeout = fired.set
        sampler.start()
        self.assertTrue(fired.wait(2))
        sampler.stop()
        self.assertTrue(sampler.timed_out)
        self.assertFalse(sampler.proc_available)
        self.assertFalse(sampler.summary()["available"])


class Sanitizing(unittest.TestCase):
    def test_sanitize_file_replaces_home_and_repo_paths_across_chunk_boundaries(self):
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root)
        path = os.path.join(root, "log.txt")
        filler = b"x" * ((1 << 20) + 7)
        with open(path, "wb") as handle:
            handle.write(b"start " + filler + b" path " + root.encode() + b"/tools end\n")
        self.assertTrue(run.sanitize_file(path, ((root, "<repo>"),)))
        with open(path, "rb") as handle:
            text = handle.read()
        self.assertIn(b"path <repo>/tools end", text)
        self.assertEqual(text.count(b"x"), (1 << 20) + 7)

    def test_display_path_is_relative_to_the_repo(self):
        self.assertEqual(C.display_path("/repo/results/raw/s", "/repo"), "results/raw/s")
        self.assertEqual(C.display_path("/repo/results/raw/s", "/elsewhere"), "/repo/results/raw/s")


@unittest.skipUnless(S.have_ffmpeg(), "ffmpeg and ffprobe are needed")
class MeasureEndToEnd(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="harness-test-")
        self.addCleanup(shutil.rmtree, self.root)
        S.make_fake_repo(
            self.root,
            tools={
                "good": {"FAKE_SLEEP": "0.05", "FAKE_METRIC": "1.5"},
                "broken": {"FAKE_FAIL": "3"},
                "short": {"FAKE_FRAMES": "5"},
                "hang": {"FAKE_HANG": "30"},
                "noclean": {"FAKE_CLEAN_FAIL": "4"},
            },
        )
        S.init_git(self.root)

    def test_every_phase_runs_clean_then_render_and_records_raw_json_and_logs(self):
        code, session, output = measure(self.root, "ok", ["--runs", "2", "--scenes", "tiny", "--tools", "good", "--timeout", "20"])
        plan = json.load(open(os.path.join(session, "plan.json")))
        self.assertEqual(plan["measured_runs"], 2)
        self.assertEqual([item["phase"] for item in plan["order"]], ["cold", "run1", "run2"])
        self.assertEqual(plan["expected"]["x264"]["preset"], "medium")
        self.assertIn("proportional set size", C.MEMORY_NOTE_PSS)
        records = load_records(session)
        self.assertEqual(sorted(records), ["good__tiny__default__cold", "good__tiny__default__run1", "good__tiny__default__run2"])
        for record in records.values():
            self.assertTrue(record["final"])
            self.assertEqual(record["status"], "ok", record.get("reason"))
            self.assertEqual(record["clean"]["returncode"], 0)
            self.assertTrue(os.path.isfile(os.path.join(self.root, record["render"]["log"])))
        cold = records["good__tiny__default__cold"]["render"]
        self.assertEqual(cold["metrics"], {"compile_s": 1.5})
        self.assertEqual((cold["compile_s"], cold["compile_source"]), (1.5, "harness-metric line in the render log"))
        self.assertTrue(cold["output"]["kept"])
        self.assertTrue(os.path.isfile(os.path.join(self.root, cold["output"]["path"])))
        run1 = records["good__tiny__default__run1"]
        self.assertFalse(run1["render"]["output"]["kept"])
        self.assertEqual(run1["clean"]["deleted"]["deleted_files"], 1)
        self.assertEqual(run1["clean"]["deleted"]["deleted_by_top_level"], {".cache": 5})
        self.assertEqual(cold["checks"][0]["name"], "output_exists")
        self.assertTrue(all(check["ok"] for check in cold["checks"] if check["severity"] == "fail"))
        self.assertEqual(cold["memory"]["available"], sys.platform.startswith("linux"))
        self.assertNotIn(str(self.root), json.dumps(records))
        log_text = open(os.path.join(self.root, "results/raw/ok/logs/good__tiny__default__cold.render.log")).read()
        self.assertIn("home is ~", log_text)
        self.assertIn("good__tiny__default", output)
        self.assertEqual(code, 0 if sys.platform.startswith("linux") else 2)

    def test_failures_are_recorded_with_their_reason_and_change_the_exit_code(self):
        code, session, output = measure(
            self.root, "fail", ["--runs", "1", "--scenes", "tiny", "--tools", "good,broken,short,hang,noclean", "--timeout", "3"]
        )
        records = load_records(session)
        statuses = {name: record["status"] for name, record in records.items()}
        self.assertEqual(statuses["broken__tiny__default__cold"], "failed")
        self.assertEqual(statuses["short__tiny__default__cold"], "invalid")
        self.assertEqual(statuses["hang__tiny__default__cold"], "timeout")
        self.assertEqual(statuses["noclean__tiny__default__cold"], "clean_failed")
        self.assertEqual(statuses["good__tiny__default__cold"], "ok")
        broken = records["broken__tiny__default__cold"]
        self.assertEqual(broken["render"]["returncode"], 3)
        self.assertIn("exit code 3", broken["reason"])
        self.assertIn("failing on purpose", open(os.path.join(self.root, broken["render"]["log"])).read())
        short = records["short__tiny__default__cold"]
        failed = [check["name"] for check in short["render"]["checks"] if check["severity"] == "fail" and not check["ok"]]
        self.assertEqual(failed, ["frame_count", "duration_s"])
        hang = records["hang__tiny__default__cold"]
        self.assertTrue(hang["render"]["timed_out"])
        self.assertLess(hang["render"]["wall_s"], 6)
        noclean = records["noclean__tiny__default__cold"]
        self.assertIsNone(noclean["render"])
        self.assertEqual(noclean["clean"]["returncode"], 4)
        self.assertIn("timeout", output)
        self.assertEqual(code, 1 if sys.platform.startswith("linux") else 2)
        self.assertTrue(os.path.isdir(os.path.join(session, "logs")))

    def test_wrong_encoder_settings_show_up_as_deviations(self):
        S.make_fake_tool(self.root, "crf23", {"FAKE_CRF": "23", "FAKE_PRESET": "veryfast", "FAKE_PROFILE": "main"})
        code, session, output = measure(self.root, "dev", ["--runs", "1", "--scenes", "tiny", "--tools", "crf23", "--timeout", "20"])
        record = load_records(session)["crf23__tiny__default__cold"]
        self.assertEqual(record["status"], "ok")
        names = sorted(check["name"] for check in record["deviations"])
        self.assertEqual(names, ["profile", "x264_preset_medium_options", "x264_rate_control"])
        self.assertIn("3 deviation(s)", output)

    def test_audio_scene_requires_an_audio_stream(self):
        code, session, output = measure(self.root, "audio", ["--runs", "1", "--scenes", "tone", "--tools", "good", "--timeout", "20"])
        silent = load_records(session)["good__tone__default__cold"]
        self.assertEqual(silent["status"], "invalid")
        self.assertIn("audio_stream", silent["reason"])
        S.make_fake_tool(self.root, "toned", {"FAKE_AUDIO": "1", "FAKE_FRAMES": "12"})
        code, session, output = measure(self.root, "audio2", ["--runs", "1", "--scenes", "tone", "--tools", "toned", "--timeout", "20"])
        toned = load_records(session)["toned__tone__default__cold"]
        self.assertEqual(toned["status"], "ok", toned.get("reason"))
        audio_checks = {check["name"]: check["ok"] for check in toned["render"]["checks"] if check["name"].startswith("audio")}
        self.assertEqual(audio_checks, {"audio_stream": True, "audio_codec": True, "audio_sample_rate": True, "audio_channels": True, "audio_duration_s": True})

    def test_resume_skips_finished_runs_and_archives_interrupted_attempts(self):
        code, session, output = measure(self.root, "res", ["--runs", "2", "--scenes", "tiny", "--tools", "good", "--timeout", "20"])
        self.assertEqual(len(load_records(session)), 3)
        os.remove(os.path.join(session, "runs", "good__tiny__default__run2.json"))
        running_path = os.path.join(session, "runs", "good__tiny__default__run1.json")
        running = json.load(open(running_path))
        running.update({"status": "running", "final": False})
        C.write_json(running_path, running)
        code, session, output = measure(self.root, "res", ["--resume", session])
        lines = [line for line in output.splitlines() if "skip" in line or " ok " in line or "would run" in line]
        self.assertEqual(len([line for line in lines if "skip" in line]), 1)
        self.assertEqual(len([line for line in lines if " ok " in line]), 2)
        self.assertIn("interrupted", output)
        self.assertEqual(len(os.listdir(os.path.join(session, "interrupted"))), 1)
        records = load_records(session)
        self.assertEqual(sorted(records), ["good__tiny__default__cold", "good__tiny__default__run1", "good__tiny__default__run2"])
        plan = json.load(open(os.path.join(session, "plan.json")))
        self.assertEqual(len(plan["resume_events"]), 1)
        self.assertEqual(plan["resume_events"][0]["warnings"], [])

    def test_resume_refuses_a_different_seed(self):
        code, session, output = measure(self.root, "seed", ["--runs", "1", "--scenes", "tiny", "--tools", "good", "--timeout", "20"])
        os.remove(os.path.join(session, "runs", "good__tiny__default__run1.json"))
        errors = io.StringIO()
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(errors):
            code = run.main(["measure", "--repo-root", self.root, "--resume", session, "--seed", "99"])
        self.assertEqual(code, 2)
        self.assertIn("plan seed is", errors.getvalue())

    def test_second_measure_in_a_session_needs_resume(self):
        code, session, output = measure(self.root, "twice", ["--runs", "1", "--scenes", "tiny", "--tools", "good", "--timeout", "20"])
        errors = io.StringIO()
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(errors):
            code = run.main(["measure", "--repo-root", self.root, "--name", "twice"])
        self.assertEqual(code, 2)
        self.assertIn("already exists", errors.getvalue())

    def test_dry_run_writes_the_plan_but_no_runs(self):
        code, session, output = measure(self.root, "dry", ["--runs", "1", "--scenes", "tiny", "--tools", "good,broken", "--dry-run"])
        self.assertEqual(code, 0)
        self.assertTrue(os.path.isfile(os.path.join(session, "plan.json")))
        self.assertEqual(os.listdir(os.path.join(session, "runs")), [])
        self.assertEqual(output.count("would run"), 4)


@unittest.skipUnless(S.have_ffmpeg(), "ffmpeg and ffprobe are needed")
class SetupEndToEnd(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="harness-setup-test-")
        self.addCleanup(shutil.rmtree, self.root)
        S.make_fake_repo(self.root, tools={"hooked": {}, "plain": {}})
        S.make_fake_tool(self.root, "hooked", {}, with_touch=True)
        os.makedirs(os.path.join(self.root, "tools", "hooked", "node_modules", "stale"))
        S.write_file(os.path.join(self.root, "tools", "hooked", "node_modules", "stale", "x.bin"), "0" * 100)
        S.init_git(self.root)

    def test_setup_measures_install_time_disk_and_rebuild_time(self):
        results = os.path.join(self.root, "results", "raw")
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = run.main(["setup", "--repo-root", self.root, "--results-dir", results, "--name", "setup", "--tools", "hooked", "--timeout", "20", "--rebuild-scenes", "tiny"])
        session = os.path.join(results, "setup")
        result = json.load(open(os.path.join(session, "setup", "hooked.json")))
        install = result["install"]
        self.assertEqual(install["status"], "ok", install)
        self.assertGreater(install["wall_s"], 0)
        self.assertGreaterEqual(install["disk_after"]["bytes"], 1048576)
        self.assertEqual(install["disk_after"]["categories"]["packages"], 1048576)
        self.assertEqual(install["source"]["method"].startswith("git ls-files"), True)
        self.assertIn("CARGO_HOME", install["env_overrides"])
        self.assertTrue(os.path.isfile(os.path.join(self.root, "tools", "hooked", "node_modules", "stale", "x.bin")))
        rebuild = result["rebuild"][0]
        self.assertEqual(rebuild["change"]["method"], "touch.sh")
        self.assertIsNotNone(rebuild["rebuild_s"])
        self.assertEqual(rebuild["warm"]["status"], "ok")
        self.assertEqual(rebuild["rebuild"]["status"], "ok")
        self.assertTrue(rebuild["warmup"]["output"]["path"].endswith("__warmup.mp4"))
        self.assertFalse(rebuild["warmup"]["output"]["kept"])
        plan = json.load(open(os.path.join(session, "setup.json")))
        self.assertEqual(plan["results"]["hooked"]["install_status"], "ok")
        self.assertIn("rebuild tiny", output.getvalue())
        self.assertTrue(os.path.isfile(os.path.join(session, "setup", "hooked__install.log")))
        self.assertEqual(code, 0 if sys.platform.startswith("linux") else 0)

    def test_setup_without_a_touch_hook_reports_rebuild_as_not_measured(self):
        results = os.path.join(self.root, "results", "raw")
        with contextlib.redirect_stdout(io.StringIO()):
            code = run.main(["setup", "--repo-root", self.root, "--results-dir", results, "--name", "setup2", "--tools", "plain", "--timeout", "20", "--rebuild-scenes", "tiny"])
        result = json.load(open(os.path.join(results, "setup2", "setup", "plain.json")))
        self.assertEqual(result["install"]["status"], "ok")
        self.assertIsNone(result["rebuild"][0]["rebuild_s"])
        self.assertEqual(result["rebuild"][0]["change"]["method"], "none")
        self.assertIsNone(result["rebuild"][0]["rebuild"])
        self.assertIn("HYPERFRAMES_CACHE_DIR", result["install"]["env_overrides"])
        self.assertEqual(code, 0)

    def test_setup_failure_is_recorded(self):
        S.make_fake_tool(self.root, "badinstall", {"FAKE_SETUP_FAIL": "9"})
        results = os.path.join(self.root, "results", "raw")
        with contextlib.redirect_stdout(io.StringIO()):
            code = run.main(["setup", "--repo-root", self.root, "--results-dir", results, "--name", "setup3", "--tools", "badinstall", "--no-rebuild", "--rebuild-scenes", "tiny"])
        result = json.load(open(os.path.join(results, "setup3", "setup", "badinstall.json")))
        self.assertEqual(result["install"]["status"], "failed")
        self.assertEqual(result["install"]["returncode"], 9)
        self.assertEqual(code, 1)


@unittest.skipUnless(S.have_ffmpeg(), "ffmpeg and ffprobe are needed")
class ValidateCommand(unittest.TestCase):
    def test_validate_reports_every_check_for_a_file(self):
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root)
        S.make_fake_repo(root, tools={"fake": {}})
        output_mp4 = os.path.join(root, "out.mp4")

        behaviour = os.path.join(root, "tools", "fake", "behaviour.env")
        S.write_file(behaviour, "FAKE_FRAMES=12\nFAKE_AUDIO=1\n")
        subprocess.run([os.path.join(root, "tools", "fake", "render.sh"), "tone", "default", output_mp4], check=True, capture_output=True)
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = run.main(["validate", "--repo-root", root, "--scene", "tone", output_mp4])
        self.assertEqual(code, 0)
        self.assertIn("ok", output.getvalue())
        second = io.StringIO()
        with contextlib.redirect_stdout(second):
            code = run.main(["validate", "--repo-root", root, "--scene", "tiny", output_mp4])
        self.assertEqual(code, 1)
        self.assertIn("INVALID", second.getvalue())
        self.assertIn("FAIL] frame_count", second.getvalue())



@unittest.skipUnless(S.have_ffmpeg(), "ffmpeg and ffprobe are needed")
class SweepEndToEnd(unittest.TestCase):
    SWEEP = [
        {"name": "slow entry", "env": {"FAKE_SLEEP": "0.5"}},
        {"name": "fast entry", "env": {"FAKE_SLEEP": "0.05"}},
        {"name": "broken entry", "env": {"FAKE_FAIL": "7"}},
    ]

    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="harness-sweep-test-")
        self.addCleanup(shutil.rmtree, self.root)
        S.make_fake_repo(self.root, tools={"swept": {}, "unswept": {}})
        S.write_sweep(os.path.join(self.root, "tools", "swept"), self.SWEEP)
        S.init_git(self.root)
        self.results = os.path.join(self.root, "results", "raw")

    def run_cmd(self, argv):
        output, errors = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(errors):
            code = run.main(argv)
        return code, output.getvalue(), errors.getvalue()

    def sweep(self, name="sw", extra=()):
        return self.run_cmd(["sweep", "--repo-root", self.root, "--name", name, "--sweep-scenes", "cards,effects", "--timeout", "20", *extra])

    def test_sweep_picks_the_lowest_total_and_measure_uses_that_env(self):
        code, output, errors = self.sweep()
        self.assertEqual(code, 0, errors)
        self.assertIn("swept: winner fast entry", output)
        self.assertIn("unswept: no sweep.json", output)
        result = json.load(open(os.path.join(self.results, "sw", "sweep", "swept.json")))
        self.assertEqual(result["winner"]["name"], "fast entry")
        self.assertEqual(result["winner"]["env"], {"FAKE_SLEEP": "0.05"})
        self.assertEqual(len(result["order"]), 3 * 2 * 2)
        by_name = {entry["name"]: entry for entry in result["entries"]}
        self.assertFalse(by_name["broken entry"]["valid"])
        self.assertIsNone(by_name["broken entry"]["total_s"])
        self.assertEqual(by_name["broken entry"]["scenes"]["cards"]["statuses"], ["failed", "failed"])
        self.assertGreater(by_name["slow entry"]["total_s"], by_name["fast entry"]["total_s"])
        self.assertEqual(len(by_name["fast entry"]["scenes"]["cards"]["walls_s"]), 2)
        self.assertEqual(len(os.listdir(os.path.join(self.results, "sw", "sweep", "swept", "runs"))), 12)
        self.assertFalse(os.path.exists(os.path.join(self.results, "sw", "sweep", "swept", "outputs", "fast-entry__cards__r1.mp4")))
        plan = json.load(open(os.path.join(self.results, "sw", "sweep.json")))
        self.assertEqual(plan["winners"]["swept"]["name"], "fast entry")
        self.assertNotIn("unswept", plan["winners"])
        code, output, errors = self.run_cmd(["measure", "--repo-root", self.root, "--name", "sw", "--tracks", "default,tuned", "--runs", "1", "--scenes", "cards", "--timeout", "20"])
        records = load_records(os.path.join(self.results, "sw"))
        tuned = records["swept__cards__tuned__cold"]
        default = records["swept__cards__default__cold"]
        self.assertEqual(tuned["status"], "ok", tuned.get("reason"))
        self.assertEqual(tuned["sweep_entry"]["name"], "fast entry")
        self.assertEqual(tuned["render"]["env_overrides"], {"FAKE_SLEEP": "0.05"})
        self.assertIn("FAKE_SLEEP=0.05", open(os.path.join(self.root, tuned["render"]["log"])).read())
        self.assertEqual(default["render"]["env_overrides"], {})
        self.assertIsNone(default["sweep_entry"])
        self.assertIn("FAKE_SLEEP=none", open(os.path.join(self.root, default["render"]["log"])).read())
        self.assertEqual(records["unswept__cards__tuned__cold"]["sweep_entry"], {"status": "no sweep.json"})
        measure_plan = json.load(open(os.path.join(self.results, "sw", "plan.json")))
        self.assertEqual(measure_plan["sweep"]["swept"]["winner"]["name"], "fast entry")
        self.assertIn("[sweep: fast entry]", output)

    def test_measure_refuses_tuned_runs_without_a_sweep_result_unless_told_to_ignore_it(self):
        code, output, errors = self.run_cmd(["measure", "--repo-root", self.root, "--name", "nosweep", "--tracks", "default,tuned", "--runs", "1", "--scenes", "cards", "--tools", "swept", "--timeout", "20"])
        self.assertEqual(code, 2)
        self.assertIn("has a sweep.json but no sweep result", errors)
        self.assertFalse(os.path.exists(os.path.join(self.results, "nosweep", "plan.json")))
        code, output, errors = self.run_cmd(["measure", "--repo-root", self.root, "--name", "ignored", "--tracks", "tuned", "--runs", "1", "--scenes", "cards", "--tools", "swept", "--timeout", "20", "--ignore-sweep"])
        records = load_records(os.path.join(self.results, "ignored"))
        self.assertEqual(records["swept__cards__tuned__cold"]["sweep_entry"], {"status": "missing", "ignored": True})
        code, output, errors = self.run_cmd(["measure", "--repo-root", self.root, "--name", "defaultonly", "--tracks", "default", "--runs", "1", "--scenes", "cards", "--tools", "swept", "--timeout", "20"])
        self.assertTrue(os.path.isfile(os.path.join(self.results, "defaultonly", "plan.json")))

    def test_invalid_sweep_file_is_recorded_and_tuned_runs_use_the_tools_own_settings(self):
        S.write_sweep(os.path.join(self.root, "tools", "swept"), [{"name": f"e{i}", "env": {}} for i in range(9)])
        code, output, errors = self.sweep("bad")
        self.assertEqual(code, 1)
        self.assertIn("at most 8 are allowed", output)
        result = json.load(open(os.path.join(self.results, "bad", "sweep", "swept.json")))
        self.assertEqual(result["status"], "invalid")
        self.assertIn("at most 8", result["error"])
        code, output, errors = self.run_cmd(["measure", "--repo-root", self.root, "--name", "bad", "--tracks", "tuned", "--runs", "1", "--scenes", "cards", "--tools", "swept", "--timeout", "20"])
        self.assertEqual(code, 0 if sys.platform.startswith("linux") else 2)
        entry = load_records(os.path.join(self.results, "bad"))["swept__cards__tuned__cold"]["sweep_entry"]
        self.assertEqual(entry["status"], "invalid")
        self.assertIn("the tool's own settings", entry["note"])

    def test_sweep_file_rules(self):
        tool_dir = os.path.join(self.root, "tools", "swept")
        for bad, message in (
            ([{"name": "a"}], "needs an env object"),
            ([{"env": {"A": "1"}}], "needs a name"),
            ([{"name": "a", "env": {"A": "1"}}, {"name": "a", "env": {}}], "duplicate entry name"),
            ([{"name": "a", "env": {"A": ["x"]}}], "must be a string, number or boolean"),
            ({"name": "a"}, "must be a list"),
            ([], "is empty"),
        ):
            S.write_sweep(tool_dir, bad)
            entries, error = C.load_sweep_file(os.path.join(tool_dir, "sweep.json"))
            self.assertIsNone(entries)
            self.assertIn(message, error)
        S.write_sweep(tool_dir, [{"name": "a", "env": {"A": True, "B": 2, "C": None}}])
        entries, error = C.load_sweep_file(os.path.join(tool_dir, "sweep.json"))
        self.assertEqual(entries, [{"name": "a", "env": {"A": "1", "B": "2"}, "note": None}])

    def test_stale_sweep_is_detected_from_the_file_hash(self):
        code, output, errors = self.sweep("stale")
        self.assertEqual(code, 0, errors)
        S.write_sweep(os.path.join(self.root, "tools", "swept"), self.SWEEP[:1])
        code, output, errors = self.run_cmd(["measure", "--repo-root", self.root, "--name", "stale", "--tracks", "tuned", "--runs", "1", "--scenes", "cards", "--tools", "swept", "--timeout", "20"])
        self.assertEqual(code, 2)
        self.assertIn("stale", errors)

    def test_sweep_resume_reuses_finished_runs_and_rewrites_the_summary(self):
        code, output, errors = self.sweep()
        self.assertEqual(code, 0, errors)
        summary_path = os.path.join(self.results, "sw", "sweep", "swept.json")
        os.remove(summary_path)
        code, output, errors = self.sweep(extra=["--resume", "sw"])
        self.assertEqual(code, 0, errors)
        self.assertNotIn("wall", output)
        self.assertTrue(os.path.isfile(summary_path))
        self.assertEqual(json.load(open(summary_path))["winner"]["name"], "fast entry")

    def test_sweep_dry_run_runs_nothing(self):
        code, output, errors = self.sweep("dry", ["--dry-run"])
        self.assertEqual(code, 0, errors)
        self.assertEqual(output.count("would run"), 12)
        self.assertFalse(os.path.exists(os.path.join(self.results, "dry", "sweep", "swept", "runs")))

    def test_summarize_sweep_needs_every_run_valid(self):
        entries = [{"name": "a", "env": {}}, {"name": "b", "env": {}}]
        records = {}
        for scene in ("cards", "effects"):
            for repeat in (1, 2):
                records[run.sweep_run_id(entries[0], scene, repeat)] = {"status": "ok", "render": {"wall_s": 10 + repeat}}
                records[run.sweep_run_id(entries[1], scene, repeat)] = {"status": "ok" if repeat == 1 else "timeout", "render": {"wall_s": 5}}
        summary = run.summarize_sweep(entries, ["cards", "effects"], 2, records)
        self.assertEqual(summary["winner"]["name"], "a")
        self.assertEqual(summary["winner"]["total_s"], 23.0)
        self.assertFalse(summary["entries"][1]["valid"])
        records.pop(run.sweep_run_id(entries[0], "cards", 1))
        self.assertIsNone(run.summarize_sweep(entries, ["cards", "effects"], 2, records)["winner"])

    def test_sweep_order_is_seeded_and_covers_every_run(self):
        entries = [{"name": "a", "env": {}}, {"name": "b", "env": {}}]
        first = run.sweep_order(entries, ["cards", "effects"], 2, 42, "tool")
        self.assertEqual(first, run.sweep_order(entries, ["cards", "effects"], 2, 42, "tool"))
        self.assertNotEqual(first, run.sweep_order(entries, ["cards", "effects"], 2, 43, "tool"))
        self.assertEqual(sorted(item["id"] for item in first), sorted(f"{name}__{scene}__r{repeat}" for name in ("a", "b") for scene in ("cards", "effects") for repeat in (1, 2)))


if __name__ == "__main__":
    unittest.main()