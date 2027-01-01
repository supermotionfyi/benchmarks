#!/usr/bin/env python3
"""Check every relative link, picture and heading anchor in the Markdown files."""
import re
import subprocess
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
LINK = re.compile(r"\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)|(?:href|src|srcset)=\"([^\"]+)\"")


def prose(path):
    return re.sub(r"^(```|~~~).*?^\1", "", path.read_text(), flags=re.S | re.M)


def anchors(path):
    found, seen = set(), {}
    for heading in re.findall(r"^#{1,6}\s+(.+?)\s*#*$", prose(path), flags=re.M):
        words = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", heading)
        slug = re.sub(r"[^\w\- ]", "", words.lower()).replace(" ", "-")
        count = seen.get(slug, 0)
        seen[slug] = count + 1
        found.add(f"{slug}-{count}" if count else slug)
    return found


def main():
    listed = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.splitlines()
    files = {ROOT / name for name in listed}
    folders = {parent for path in files for parent in path.parents}
    wrong, checked = [], 0
    for path in sorted(path for path in files if path.suffix == ".md" and path.exists()):
        text = re.sub(r"`[^`\n]*`", "", prose(path))
        for alt in re.findall(r"<img\b(?![^>]*\balt=\"[^\"]+\")[^>]*>|!\[\]\([^)]*\)", text):
            wrong.append(f"{path.relative_to(ROOT)}: no alt text: {alt[:80]}")
        for match in LINK.finditer(text):
            link = match[1] or match[2]
            if re.match(r"[a-z][a-z0-9+.-]*:", link):
                continue
            checked += 1
            name, _, anchor = unquote(link).partition("#")
            target = (path.parent / name).resolve() if name else path
            if target not in files and target not in folders:
                wrong.append(f"{path.relative_to(ROOT)}: {link}: not in the repository")
            elif anchor and target.suffix == ".md" and anchor not in anchors(target):
                wrong.append(f"{path.relative_to(ROOT)}: {link}: no such heading")
    print("\n".join(wrong) or f"{checked} links are fine")
    raise SystemExit(1 if wrong else 0)


if __name__ == "__main__":
    main()
