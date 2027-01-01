import base64
import gzip
import json
import os
import re
import subprocess
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MEDIA = ROOT / ".media"


def assets(demo):
    return ROOT / demo / "supermotion" / "assets"


def data_uri(path):
    kind = "png" if path.suffix == ".png" else "jpeg"
    return f"data:image/{kind};base64,{base64.b64encode(path.read_bytes()).decode()}"


def write_json(path, value):
    path.write_text(json.dumps(value, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")


def milliseconds(stamp):
    minutes, seconds = stamp.split(":")[-2:]
    return round((int(minutes) * 60 + float(seconds)) * 1000)


def cues(path):
    found = []
    for block in path.read_text(encoding="utf-8").split("\n\n"):
        lines = block.strip("\n").split("\n")
        if "-->" not in lines[0]:
            continue
        start, end = (part.split()[0] for part in lines[0].split("-->"))
        found.append({"start": milliseconds(start), "end": milliseconds(end), "text": "\n".join(lines[1:])})
    return found


def gzip_text(path):
    Path(f"{path}.gz").write_bytes(gzip.compress(path.read_bytes(), mtime=0))


def audio_announce():
    folder = assets("audio-announce")
    gzip_text(folder / "subtitles.vtt")
    subprocess.run(
        [os.environ.get("FFMPEG", "ffmpeg"), "-v", "error", "-y", "-i", str(MEDIA / "audio-announce/video.mp4"),
         "-map", "0:a:0", "-vn", "-c:a", "copy", str(folder / "audio.m4a")],
        check=True,
    )


def beta():
    folder = assets("beta")
    images = {
        "betaCode": ("beta_code.png", [790, 766]),
        "cameraUi": ("camera_ui.png", [1179, 2556]),
        "discordUi": ("discord_ui.png", [370, 819]),
        "john": ("john.png", [150, 148]),
        "dmitriy": ("dmitriy.png", [150, 148]),
        "torvalds": ("torvalds.png", [150, 148]),
        "me": ("me.png", [150, 148]),
        "qr": ("qr.png", [400, 400]),
        "iphoneFrame": ("iphone_frame.png", [480, 544]),
        "goose": ("goose.jpeg", [480, 480]),
        "guest": ("guest.jpg", [480, 480]),
        "duck": ("duck.jpg", [480, 480]),
        "goose2": ("goose2.png", [766, 944]),
        "github": ("github_screenshot.png", [2560, 5166]),
        "background": ("background.png", [1920, 1080]),
    }
    write_json(folder / "data.json", {
        "images": {key: data_uri(folder / name) for key, (name, _) in images.items()},
        "sizes": {key: size for key, (_, size) in images.items()},
    })
    write_json(folder / "cues.json", {
        "thought": cues(folder / "thought.vtt"),
        "marketing": cues(MEDIA / "beta/subtitles.vtt"),
    })


def conference():
    folder = assets("conference-splash-screen")
    people = ["thibaut", "adam", "nathan", "tikhon", "dmitriy", "malcolm", "emma", "nicolas", "xavier", "mindy", "paul-elliot"]
    write_json(folder / "data.json", {
        "sponsors": data_uri(folder / "sponsors.png"),
        "sponsorsSize": [1008, 338],
        "gradient": data_uri(folder / "background_gradient.jpg"),
        "stage": data_uri(folder / "background_2025.png"),
        "stageSize": [1901, 1164],
        "placeholder": data_uri(folder / "speaker_placeholder.png"),
        "avatars": {f"{name}.jpg": data_uri(folder / "avatars" / f"{name}.jpg") for name in people},
        "talks": json.loads((folder / "sessions.json").read_text(encoding="utf-8")),
    })


def lottie():
    port = ROOT / "lottie" / "supermotion"
    subprocess.run([sys.executable, str(port / "normalize-lottie.py"), str(MEDIA / "lottie"), str(assets("lottie"))], check=True)
    subprocess.run([sys.executable, str(port / "make-soundtrack.py"), str(assets("lottie") / "soundtrack.wav")], check=True)


def low_poly_art():
    source = (MEDIA / "low-poly-art/owl.rs").read_text(encoding="utf-8")

    def scale(match):
        return f"{float(match.group()) * 0.28125:.4f}".rstrip("0").rstrip(".")

    polygons = "".join(
        f'<polygon points="{re.sub(r"[0-9.]+", scale, points)}" fill="{fill}"/>'
        for points, fill in re.findall(r'<polygon points="([^"]+)" (?:style="fill:|fill=")(rgb\([^)]*\))', source)
    )
    (assets("low-poly-art") / "owl.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1080" viewBox="0 0 720 1080" shape-rendering="crispEdges">'
        + polygons + "</svg>"
    )
    noise = data_uri(assets("low-poly-art") / "white_noise.png")
    (ROOT / "low-poly-art/supermotion/noise.ts").write_text(f'export const NOISE_DATA_URI = "{noise}";\n')


def marketing():
    folder = assets("marketing")
    write_json(folder / "data.json", {"code": data_uri(folder / "code.png"), "codeSize": [1328, 996]})
    write_json(folder / "cues.json", cues(folder / "subtitles.vtt"))


def shader_mode():
    with wave.open(str(assets("shader-mode") / "reference-audio.wav"), "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(48000)
        out.writeframes(bytes(1492800 * 4))


def tiktok():
    gzip_text(assets("tiktok") / "thought.vtt")


STEPS = {
    "audio-announce": audio_announce,
    "beta": beta,
    "conference-splash-screen": conference,
    "lottie": lottie,
    "low-poly-art": low_poly_art,
    "marketing": marketing,
    "shader-mode": shader_mode,
    "tiktok": tiktok,
}

for demo in sys.argv[1:]:
    if demo in STEPS:
        STEPS[demo]()
        print(f"derived media for {demo}")
