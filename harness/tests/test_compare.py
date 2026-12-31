import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
if TESTS_DIR not in sys.path:
    sys.path.insert(0, TESTS_DIR)

import harness_support as S

compare = S.load_module("harness_compare", "compare.py")
C = compare.C

SSIM_LOG = "n:1 Y:0.9123 U:0.9900 V:0.9900 All:0.9300000 (12.3)\nn:2 Y:1.0000 U:1.0000 V:1.0000 All:1.0000000 (inf)\n"
PSNR_LOG = "n:1 mse_avg:1.5 mse_y:1.0 mse_u:2.0 mse_v:3.0 psnr_avg:46.40 psnr_y:48.10 psnr_u:45.10 psnr_v:44.30 \nn:2 mse_avg:0.00 mse_y:0.00 mse_u:0.00 mse_v:0.00 psnr_avg:inf psnr_y:inf psnr_u:inf psnr_v:inf \n"


class Parsing(unittest.TestCase):
    def test_select_expression_lists_every_fixed_frame(self):
        self.assertEqual(compare.select_expression([0, 3, 7]), "eq(n,0)+eq(n,3)+eq(n,7)")

    def test_ssim_and_psnr_stats_parse_per_frame_with_inf(self):
        ssim = compare.parse_ssim_stats(SSIM_LOG)
        psnr = compare.parse_psnr_stats(PSNR_LOG)
        self.assertEqual([row["all"] for row in ssim], [0.93, 1.0])
        self.assertEqual([row["psnr_avg"] for row in psnr], [46.4, None])
        summary = compare.summarize([46.4, None])
        self.assertEqual((summary["mean"], summary["inf_frames"]), (46.4, 1))
        self.assertEqual(compare.summarize([None])["mean"], None)
        self.assertEqual(compare.format_psnr({"mean": None, "min": None, "inf_frames": 1}, "mean"), "inf")
        self.assertEqual(compare.format_psnr({"mean": None, "min": None, "inf_frames": 0}, "mean"), "-")

    def test_fixed_frames_follow_the_methodology(self):
        self.assertEqual(C.comparison_frames(150), [0, 17, 33, 50, 66, 83, 99, 116, 132, 149])
        self.assertEqual(C.comparison_frames(1800)[-1], 1799)

    def test_scene_fps_uses_each_scenes_own_fps(self):
        plan = {"expected": {"fps": 30}, "scenes": {"slow": {"fps": 60}, "other": {"fps": 24}}}
        self.assertEqual(compare.scene_fps(plan, "slow"), 60)
        self.assertEqual(compare.scene_fps(plan, "other"), 24)
        legacy = {"expected": {"fps": 30}, "scenes": {"old": {}}}
        self.assertEqual(compare.scene_fps(legacy, "old"), 30)

    def test_choose_output_prefers_cold_then_measured_and_skips_failures(self):
        def record(status, kept, exists=True):
            return {"status": status, "render": {"output": {"kept": kept, "exists": exists, "path": f"results/raw/s/outputs/{status}-{kept}.mp4"}}}

        records = {
            "a__t__default__cold": record("failed", False),
            "a__t__default__run1": record("ok", True),
            "a__t__default__run2": record("ok", True),
            "b__t__default__cold": record("ok", False),
            "b__t__default__run3": record("ok", False),
        }
        self.assertEqual(compare.choose_output(records, "a__t__default")["phase"], "run1")
        self.assertIsNone(compare.choose_output(records, "b__t__default"))
        self.assertIsNone(compare.choose_output(records, "c__t__default"))

    def test_recorded_paths_resolve_against_the_repo(self):
        self.assertEqual(compare.resolve_recorded_path("<repo>/results/x.mp4", "/repo"), os.path.join("/repo", "results", "x.mp4"))
        self.assertEqual(compare.resolve_recorded_path("results/x.mp4", "/repo"), os.path.join("/repo", "results", "x.mp4"))
        self.assertEqual(compare.resolve_recorded_path("/abs/x.mp4", "/repo"), "/abs/x.mp4")


@unittest.skipUnless(S.have_ffmpeg(), "ffmpeg and ffprobe are needed")
@unittest.skipUnless(S.have_ffmpeg(), "ffmpeg is missing")
class DifferentTimeBases(unittest.TestCase):
    def test_same_pictures_match_whatever_the_file_time_base(self):
        workdir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, workdir)
        paths = []
        for scale in ("90000", "15360"):
            paths.append(os.path.join(workdir, f"{scale}.mp4"))
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=64x64:rate=30:duration=2", "-pix_fmt", "yuv420p", "-video_track_timescale", scale, paths[-1]],
                check=True,
            )
        result = compare.pair_metrics("ffmpeg", *paths, [0, 7, 30, 59], 30, workdir, 60)
        self.assertEqual(result["frames_compared"], 4)
        self.assertGreater(result["ssim"]["min"], 0.99)


class WithFfmpeg(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = tempfile.mkdtemp(prefix="harness-compare-test-")
        cls.red = os.path.join(cls.root, "red.mp4")
        cls.blue = os.path.join(cls.root, "blue.mp4")
        cls.red_again = os.path.join(cls.root, "red-again.mp4")
        common = ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=%s:s=64x36:r=30", "-frames:v", "12", "-c:v", "libx264", "-pix_fmt", "yuv420p"]
        subprocess.run(["ffmpeg", *[part.replace("%s", "red") for part in common], cls.red], check=True)
        subprocess.run(["ffmpeg", *[part.replace("%s", "blue") for part in common], cls.blue], check=True)
        shutil.copyfile(cls.red, cls.red_again)
        cls.frames = C.comparison_frames(12)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.root, ignore_errors=True)

    def test_identical_clips_score_one_and_different_clips_are_flagged(self):
        workdir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, workdir)
        same = compare.pair_metrics("ffmpeg", self.red, self.red_again, self.frames, 30, workdir, 60)
        self.assertEqual(same["frames_compared"], 10)
        self.assertEqual(same["ssim"]["mean"], 1.0)
        self.assertEqual(same["psnr"]["inf_frames"], 10)
        self.assertFalse(same["flagged"])
        different = compare.pair_metrics("ffmpeg", self.red, self.blue, self.frames, 30, workdir, 60)
        self.assertEqual(different["frames_compared"], 10)
        self.assertLess(different["ssim"]["mean"], C.SSIM_LIMIT)
        self.assertTrue(different["flagged"])
        self.assertEqual(different["below_limit"], self.frames)
        self.assertEqual([row["frame"] for row in different["per_frame"]], self.frames)

    def test_mismatched_lengths_compare_fewer_frames_and_flag_it(self):
        workdir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, workdir)
        short = os.path.join(self.root, "short.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=red:s=64x36:r=30", "-frames:v", "4", "-c:v", "libx264", "-pix_fmt", "yuv420p", short], check=True)
        result = compare.pair_metrics("ffmpeg", self.red, short, self.frames, 30, workdir, 60)
        self.assertLess(result["frames_compared"], 10)
        self.assertEqual(result["frames_in_outputs"], [12, 4])
        self.assertTrue(result["length_mismatch"])
        self.assertTrue(result["flagged"])

    def test_contact_sheet_is_written_with_one_column_per_tool(self):
        out_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, out_dir)
        args = type("Args", (), {"thumb_width": 96, "format": "png", "keep_frames": False, "timeout": 60, "workdir": out_dir})()
        tools = {"red": {"path": self.red, "phase": C.COLD_PHASE, "status": "ok", "output": {"sha256": "abc"}, "frames": 12}, "blue": None}
        group = compare.compare_group("ffmpeg", "tiny", "default", 30, 12, tools, out_dir, args, True, None, self.root, {"tiny/default/red/blue": "blue never rendered"})
        sheet = os.path.join(out_dir, "tiny__default.png")
        self.assertTrue(os.path.isfile(sheet), group["sheet"])
        probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-of", "json", sheet], capture_output=True, text=True, check=True).stdout)
        self.assertEqual((probe["streams"][0]["width"], probe["streams"][0]["height"]), (192, 10 * 54))
        self.assertEqual(group["tools"]["blue"], None)
        self.assertEqual(group["pairs"][0]["skipped"], "no output for blue")
        self.assertTrue(group["sheet"]["labels"])

    def test_full_session_comparison_reads_kept_outputs(self):
        repo = os.path.join(self.root, "repo")
        S.make_fake_repo(repo, tools={"alpha": {"FAKE_COLOR": "0x7C3AED"}, "beta": {"FAKE_COLOR": "0x38BDF8"}, "gamma": {"FAKE_FAIL": "1"}}, scenes={"tiny": "- Silent.\n"})
        S.init_git(repo)
        run = S.load_module("harness_run_for_compare", "run.py")
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            run.main(["measure", "--repo-root", repo, "--name", "s", "--tracks", "default", "--runs", "1", "--scenes", "tiny", "--timeout", "20"])
            session = os.path.join(repo, "results", "raw", "s")
            out_dir = os.path.join(session, "compare")
            code = compare.main([session, "--repo-root", repo, "--thumb-width", "96", "--format", "png"])
        document = json.load(open(os.path.join(out_dir, "compare.json")))
        pairs = {(pair["a"], pair["b"]): pair for pair in document["results"][0]["pairs"]}
        self.assertLess(pairs[("alpha", "beta")]["ssim"]["mean"], C.SSIM_LIMIT)
        self.assertTrue(pairs[("alpha", "beta")]["flagged"])
        self.assertIn("skipped", pairs[("alpha", "gamma")])
        self.assertEqual(code, 1)
        markdown = open(os.path.join(out_dir, "compare.md")).read()
        self.assertIn("skipped: no output for gamma", markdown)
        self.assertTrue(os.path.isfile(os.path.join(out_dir, "tiny__default.png")))
        self.assertFalse(os.path.isdir(os.path.join(out_dir, "frames")))


if __name__ == "__main__":
    unittest.main()