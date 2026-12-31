import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(os.path.dirname(TESTS_DIR))
HELPER = os.path.join(REPO_ROOT, "demos", "bench", "compile_data.py")


def write_compile(root, demo, data):
    path = os.path.join(root, "demos", demo, "fframes", "build", "compile.json")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(data, handle)


class DemoCompileData(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="demo-compile-test-")
        self.addCleanup(shutil.rmtree, self.root)
        self.entries = {
            "arm": {"demo": "arm", "compile_s": 12.345, "target_bytes": 1000000, "crates": 10},
            "svg-in-3d": {"demo": "svg-in-3d", "compile_s": 23.456, "target_bytes": 2000000, "crates": 20},
            "neon-triangle": {"demo": "neon-triangle", "compile_s": 34.567, "target_bytes": 3000000, "crates": 30},
        }
        for demo, data in self.entries.items():
            write_compile(self.root, demo, data)

    def run_helper(self, *args):
        return subprocess.run([sys.executable, HELPER, *args], capture_output=True, text=True)

    def test_collect_summary_and_report_from_fake_setups(self):
        output = os.path.join(self.root, "results", "fframes-compile.json")
        result = self.run_helper("collect", "--repo-root", self.root, "--output", output, "--machine", "fake-machine")
        self.assertEqual(result.returncode, 0, result.stderr)
        with open(output, encoding="utf-8") as handle:
            data = json.load(handle)
        self.assertEqual(data["machine"], "fake-machine")
        self.assertEqual(data["demos"]["arm"], {"compile_s": 12.345, "target_bytes": 1000000, "crates": 10})
        self.assertEqual(data["demos"]["svg-in-3d"], {"compile_s": 23.456, "target_bytes": 2000000, "crates": 20})
        self.assertEqual(data["demos"]["neon-triangle"], {"compile_s": 34.567, "target_bytes": 3000000, "crates": 30})

        summary = self.run_helper("summary", "--input", output)
        self.assertEqual(summary.returncode, 0, summary.stderr)
        self.assertIn("fake-machine", summary.stdout)
        for line in ("arm: 12.345 s", "svg-in-3d: 23.456 s", "neon-triangle: 34.567 s", "1000000 bytes", "30 crates"):
            self.assertIn(line, summary.stdout)
        self.assertNotIn("compile_s", summary.stdout.lower().replace("clean compile", ""))

        report = os.path.join(self.root, "results", "benchmark", "report", "compile.md")
        rendered = self.run_helper("report", "--input", output, "--output", report)
        self.assertEqual(rendered.returncode, 0, rendered.stderr)
        with open(report, encoding="utf-8") as handle:
            text = handle.read()
        self.assertIn("| arm | 12.345 | 1000000 | 10 |", text)
        self.assertIn("| svg-in-3d | 23.456 | 2000000 | 20 |", text)
        self.assertIn("| neon-triangle | 34.567 | 3000000 | 30 |", text)
        self.assertIn("no-change check", text)
        self.assertIn("fake-machine", text)
        rows = [line for line in text.splitlines() if line.startswith("|")]
        self.assertFalse(any("super motion" in row.lower() or "supermotion" in row.lower() for row in rows))

    def test_setup_scripts_write_compile_json_with_fake_cargo(self):
        bin_dir = os.path.join(self.root, "bin")
        os.makedirs(bin_dir)
        cargo_home = os.path.join(self.root, "cargo-home")
        os.makedirs(cargo_home)
        rustup_home = os.path.join(self.root, "rustup-home")
        os.makedirs(rustup_home)
        with open(os.path.join(cargo_home, "env"), "w", encoding="utf-8"):
            pass
        scripts = {
            "rustup": "#!/usr/bin/env bash\necho '1.101.0 (fake)'\n",
            "rustc": "#!/usr/bin/env bash\necho 'rustc 1.101.0 (fake)'\n",
            "patch": "#!/usr/bin/env bash\nexit 0\n",
            "cargo": """#!/usr/bin/env bash
set -euo pipefail
case "${1:-}" in
  --version) echo 'cargo 1.101.0 (fake)'; exit 0 ;;
  clean) exit 0 ;;
  build)
    sleep 0.05
    mkdir -p target/release
    for bin in ${FAKE_BINS:-}; do
      printf '#!/usr/bin/env bash\\nexit 0\\n' > "target/release/$bin"
      chmod +x "target/release/$bin"
      head -c 123 /dev/zero > "target/release/$bin.data"
    done
    exit 0
    ;;
esac
exit 0
""",
        }
        for name, body in scripts.items():
            path = os.path.join(bin_dir, name)
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(body)
            os.chmod(path, 0o755)
        bins = {"arm": "arm arm-soundtrack", "svg-in-3d": "svg-in-3d", "neon-triangle": "neon_triangle_example_bin"}
        for demo, fake_bins in bins.items():
            source = os.path.join(REPO_ROOT, "demos", demo, "fframes")
            target = os.path.join(self.root, "fake-setup-" + demo)
            shutil.copytree(source, target, ignore=shutil.ignore_patterns("build", ".cache", "texture-gen", "target"))
            env = dict(
                os.environ,
                FFRAMES_DEMO_SKIP_APT="1",
                CARGO_HOME=cargo_home,
                RUSTUP_HOME=rustup_home,
                PATH=bin_dir + os.pathsep + os.environ["PATH"],
                FAKE_BINS=fake_bins,
            )
            result = subprocess.run(["bash", "setup.sh"], cwd=target, env=env, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
            compile_path = os.path.join(target, "build", "compile.json")
            self.assertTrue(os.path.isfile(compile_path), result.stdout)
            with open(compile_path, encoding="utf-8") as handle:
                data = json.load(handle)
            self.assertEqual(data["demo"], demo)
            self.assertGreater(data["compile_s"], 0)
            target_root = os.path.join(target, "build", "target")
            expected_bytes = sum(
                os.lstat(os.path.join(dirpath, name)).st_size
                for dirpath, _, filenames in os.walk(target_root)
                for name in filenames
            )
            self.assertEqual(data["target_bytes"], expected_bytes)
            with open(os.path.join(target, "build", "Cargo.lock"), encoding="utf-8") as handle:
                expected_crates = sum(1 for line in handle if line.startswith("[[package]]"))
            self.assertEqual(data["crates"], expected_crates)


if __name__ == "__main__":
    unittest.main()
