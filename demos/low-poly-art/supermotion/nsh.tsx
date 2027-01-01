import { mount } from "nsh";
import { AbsoluteFill, Audio, Composition, Img, Svg, loadFontFile, useCurrentFrame } from "supermotion";

import owlSvg from "./assets/owl.svg";
import { BARS } from "./bars";
import { NOISE_DATA_URI } from "./noise";
import { TITLE_CLIP } from "./title-clip";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 60;
const DURATION_S = 10;
const BAR_X0 = 1220;
const BAR_PITCH = 15;
const BAR_Y = 550;
const BAR_WIDTH = 8;
const OWL_LEFT = 300;
const OWL_WIDTH = 720;
const SUBTITLE_X = 1440;
const SUBTITLE_Y = 280.8;
const MASK64 = (1n << 64n) - 1n;

function jitter(frame: number, seed: bigint): number {
  let x = (BigInt(frame) ^ seed) * 0x9e3779b97f4a7c15n & MASK64;
  x ^= x >> 29n;
  x = x * 0xbf58476d1ce4e5b9n & MASK64;
  x ^= x >> 32n;
  return Number(x % 60n) - 30;
}

function overlay(frame: number): string {
  const bars = BARS[frame]
    .map((height, i) => {
      const x = BAR_X0 + i * BAR_PITCH;
      return `<rect x="${x}" y="${(BAR_Y - height / 2).toFixed(3)}" width="${BAR_WIDTH}" height="${height.toFixed(3)}" fill="white" rx="3" ry="3"/>`;
    })
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${HEIGHT}">` +
    `<defs><pattern id="scratch-pattern" patternUnits="userSpaceOnUse" width="230" height="177">` +
    `<image xlink:href="${NOISE_DATA_URI}" x="0" y="0" width="230" height="177"/></pattern>` +
    `<clipPath id="clip-text"><path d="${TITLE_CLIP}"/></clipPath></defs>` +
    `<g clip-path="url(#clip-text)"><rect x="-100%" y="-100%" transform="translate(${jitter(frame, 0x5eed0001n)} ${jitter(frame, 0x5eed0002n)})" width="300%" height="300%" fill="url(#scratch-pattern)"/></g>` +
    `<text x="${SUBTITLE_X}" y="${SUBTITLE_Y}" text-anchor="middle" fill="#9f8866" font-size="45" font-family="Fredoka One">BUBO BUBO</text>` +
    bars +
    "</svg>"
  );
}

function LowPolyArt() {
  const frame = useCurrentFrame();
  const fredoka = loadFontFile("assets/FredokaOne-Regular.ttf");
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <Img
        src={owlSvg}
        style={{ position: "absolute", left: OWL_LEFT, top: 0, width: OWL_WIDTH, height: HEIGHT, objectFit: "fill" }}
      />
      {() =>
        fredoka() ? (
          <Svg src={() => overlay(frame())} width={WIDTH} height={HEIGHT} style={{ position: "absolute", left: 0, top: 0 }} />
        ) : null
      }
      <Audio src="assets/owl.mp3" />
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition id="low-poly-art" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={DURATION_S * FPS} component={LowPolyArt} />
));
