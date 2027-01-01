import { mount } from "nsh";
import { AbsoluteFill, Audio, Composition, Img, Svg, loadFontFile, random, useCurrentFrame } from "supermotion";
import background from "./assets/background.png";
import githubShot from "./assets/github_screenshot.png";
import data from "./assets/data.json";
import cues from "./assets/cues.json";
import spectra from "./assets/spectra.json";
import {
  animate,
  animateColor,
  animateTransform,
  breakLines,
  centerLow,
  clamp,
  cueAt,
  matrix,
  rotate,
  smoothed,
  translate,
  type Spring,
  type Transform,
} from "./fframes";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 60;
const FRAMES = 1920;

const HEADING_FROM = 0;
const CODE_FROM = 180;
const RENDERING_FROM = 380;
const IPHONE_FROM = 520;
const IPHONE_FRAMES = 480;
const GITHUB_FROM = 982;
const EXAMPLES_FROM = 1300;
const END_FROM = 1800;

const GITHUB_WIDTH = 1920;
const GITHUB_HEIGHT = (GITHUB_WIDTH * 5166) / 2560;

const HEADING_SPRING: Spring = { mass: 1, stiffness: 100, damping: 16 };
const WELCOME_X = animate([{ at: 0, from: -400, to: 260, ease: HEADING_SPRING }]);
const OF_X = animate([{ at: 0, from: 1000, to: 660, ease: HEADING_SPRING }]);

const CODE_TILT = animate([{ at: 0.3, end: 3.3, from: -0.4, to: 1.2, ease: "linear" }]);
const CODE_X = animate([
  { at: 0.2, from: -500, to: 50, ease: "linear" },
  { at: 0.5, from: 50, to: 65, ease: "linear" },
  { at: 3.8, end: 4.0, from: 65, to: -2000, ease: "linear" },
]);
const CODE_OPACITY = animate([{ at: 0.3, end: 0.8, from: 0, to: 1, ease: "linear" }]);
const CRAB_X = animate([
  { at: 0, from: 2444, to: 1245, ease: { mass: 1.45, stiffness: 130, damping: 20 } },
  { at: 3.8, end: 4.0, from: 1245, to: 3920, ease: "linear" },
]);
const CRAB_PUPIL_A = animate([
  { at: 1.4, end: 1.54, from: 727, to: 777, ease: "linear" },
  { at: 1.7, end: 1.84, from: 777, to: 727, ease: "linear" },
  { at: 1.9, end: 2.04, from: 727, to: 777, ease: "linear" },
  { at: 2.1, end: 2.24, from: 777, to: 727, ease: "linear" },
]);
const CRAB_PUPIL_B = animate([
  { at: 1.4, from: 520, to: 570, ease: "linear" },
  { at: 1.7, from: 570, to: 520, ease: "linear" },
  { at: 1.9, from: 520, to: 570, ease: "linear" },
  { at: 2.1, end: 2.3, from: 570, to: 520, ease: "linear" },
]);
const CODE_CRAB_WIDTH = 1023;
const CODE_CRAB_HEIGHT = (CODE_CRAB_WIDTH * 766) / 790;

const GPU_SECOND = 1.1;
const POWER_SPRING: Spring = { mass: 0.6, stiffness: 300, damping: 26 };
const POWER_X = animate([
  { at: 0, from: -400, to: 260, ease: POWER_SPRING },
  { at: 0.3, end: 2.2, from: 260, to: 310, ease: "linear" },
]);
const RENDER_X = animate([
  { at: 0, from: 1900, to: 460, ease: POWER_SPRING },
  { at: 0.3, end: 2.2, from: 460, to: 410, ease: "linear" },
]);
const BASE_FPS = animate([{ at: GPU_SECOND, end: GPU_SECOND + 0.8, from: 60, to: 100, ease: "linear" }]);
const PROGRESS_WIDTH = animate([
  { at: 0, end: 0.8, from: 900, to: 1000, ease: "linear" },
  { at: GPU_SECOND, end: GPU_SECOND + 1, from: 1000, to: 1350, ease: "linear" },
]);

const SEND_MESSAGE_TS = 4.8;
const EXPAND_ISLAND_TS = 6.2;
const ISLAND_WIDE_SPRING: Spring = { mass: 1.6, stiffness: 300, damping: 26 };
const ISLAND_WIDTH = animate([
  { at: 0, from: 120, to: 180, ease: { mass: 1.6, stiffness: 400, damping: 26 } },
  { at: EXPAND_ISLAND_TS, from: 180, to: 348, ease: ISLAND_WIDE_SPRING },
]);
const ISLAND_HEIGHT = animate([{ at: EXPAND_ISLAND_TS, from: 40, to: 80, ease: ISLAND_WIDE_SPRING }]);
const INVITE_OPACITY = animate([{ at: 1.1, end: 1.4, from: 0, to: 1, ease: "linear" }]);
const INVITE_SCALE = animate([{ at: 2.5, end: 2.7, from: 1, to: 1.04, ease: "linear" }]);
const CHAT_SLIDE = animateTransform([{ at: 3.0, from: translate(0, 1800), to: translate(0, 0), ease: { mass: 0.4, stiffness: 70, damping: 16 } }]);
const ME_Y = animate([{ at: SEND_MESSAGE_TS, from: 200, to: 0, ease: { mass: 1, stiffness: 240, damping: 26 } }]);
const ME_SCALE = animate([{ at: SEND_MESSAGE_TS, from: 0.4, to: 1, ease: { mass: 1, stiffness: 220, damping: 26 } }]);
const ME_OPACITY = animate([{ at: SEND_MESSAGE_TS, end: SEND_MESSAGE_TS + 0.2, from: 0, to: 1, ease: "linear" }]);
const CLOCK = { hours: 12, minutes: 4 };

const GITHUB_X = animate([{ at: 0, from: 1920, to: 0, ease: { mass: 0.3, stiffness: 90, damping: 26 } }]);
const GITHUB_Y = animate([{ at: 0.8, end: 6.3, from: 0, to: -1700, ease: "linear" }]);

const VIDEO_SCALE = 0.62;
const VIDEO_OFFSET_Y = 320;
const VIDEO_OFFSET_X = (1920 - 1920 * VIDEO_SCALE) / 2;
const VIDEO_CORNER_RADIUS = 50;
const MARKETING_TS = 2.6;
const PODCAST_TS = 4.8;
const TIKTOK_TS = 6.8;
const TITLE_SPRING: Spring = { mass: 1, stiffness: 100, damping: 16 };
const LIST_SPRING: Spring = { mass: 1, stiffness: 140, damping: 16 };
const HELP_X = animate([{ at: 0, from: 200, to: 960, ease: TITLE_SPRING }]);
const HELLO_X = animate([{ at: 0, from: 1700, to: 960, ease: TITLE_SPRING }]);
const LIST_Y = animate([
  { at: MARKETING_TS, from: 0, to: -180, ease: LIST_SPRING },
  { at: PODCAST_TS, from: -180, to: -380, ease: LIST_SPRING },
  { at: TIKTOK_TS, from: -380, to: -580, ease: LIST_SPRING },
]);

const LOGO_FADE_AT = 0.1;
const LOGO_OPACITY = animate([{ at: LOGO_FADE_AT, end: LOGO_FADE_AT + 0.1, from: 0, to: 1, ease: "linear" }]);
const BETA_OPACITY = animate([{ at: 0.6, end: 0.8, from: 0, to: 1, ease: "linear" }]);
const BETA_ROTATION = animateTransform([
  { at: 0.6, end: 0.8, from: rotate(-60, 1300, 590), to: rotate(-25, 1300, 590), ease: "linear" },
]);

const HELLO_BG = animateColor([
  { at: 0, from: "#fff", to: "#f8fafc", ease: "linear" },
  { at: 5, from: "#f8fafc", to: "#fff7ed", ease: "linear" },
  { at: 10, from: "#fff7ed", to: "#fef2f2", ease: "linear" },
  { at: 15, from: "#fef2f2", to: "#f7fee7", ease: "linear" },
  { at: 20, from: "#f7fee7", to: "#ecfdf5", ease: "linear" },
  { at: 25, end: 30, from: "#ecfdf5", to: "#faf5ff", ease: "linear" },
]);
const HELLO_SQUARE = animateTransform([
  { at: 0, from: translate(0, 0), to: translate(200, 480), ease: "linear" },
  { at: 2, end: 6, from: translate(200, 480), to: translate(750, -400), ease: "linear" },
  { at: 6, end: 10, from: translate(750, -400), to: translate(1310, 480), ease: "linear" },
]);

const MARKETING_SPRING: Spring = { mass: 1.85, stiffness: 130, damping: 16 };
const MARKETING_FERRIS_Y = animate([
  { at: 2.3, from: 1400, to: 770, ease: MARKETING_SPRING },
  { at: 4.8, from: 770, to: 1400, ease: MARKETING_SPRING },
]);
const MARKETING_PUPIL_A = animate([
  { at: 3.4, end: 3.65, from: 727, to: 777, ease: "linear" },
  { at: 4.1, end: 4.35, from: 777, to: 727, ease: "linear" },
]);
const MARKETING_PUPIL_B = animate([
  { at: 3.4, from: 520, to: 570, ease: "linear" },
  { at: 4.1, end: 4.35, from: 570, to: 520, ease: "linear" },
]);
const BAR_SIZE = 96;
const BAR_MARGIN = 20;
const BAR_SLOT = BAR_SIZE + BAR_MARGIN;
const SPECTRUM_LEN = 1920 - BAR_SLOT * 7 - BAR_MARGIN;
const PRETTY_SPECTRUM = [
  { position: 6, spectrumIndex: 6, fromColor: "#ec4899", toColor: "#f43f5e" },
  { position: 0, spectrumIndex: 3, fromColor: "#d946ef", toColor: "#9333ea" },
  { position: 5, spectrumIndex: 5, fromColor: "#facc15", toColor: "#f97316" },
  { position: 1, spectrumIndex: 7, fromColor: "#38bdf8", toColor: "#6366f1" },
  { position: 4, spectrumIndex: 4, fromColor: "#4ade80", toColor: "#06b6d4" },
  { position: 2, spectrumIndex: 2, fromColor: "#22d3ee", toColor: "#0ea5e9" },
  { position: 3, spectrumIndex: 1, fromColor: "#fff", toColor: "#fff" },
];

const MONO_WIDTH = Math.floor((100 * spectra.mono) / spectra.monoUpem);
const IPHONE_CLIP = "iphoneUi";

function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function centeredOn(x: number, y: number, inner: string): string {
  return `translate(${x} ${y}) ${inner} translate(${-x} ${-y})`;
}

function ferris(x: number, y: number, size: number, pupilA: number, pupilB: number, id: string): string {
  const g = (n: number) => `${id}Linear${n}`;
  return `<svg viewBox="0 0 1200 800" width="${size}" height="${size}" x="${x}" y="${y}" fill-rule="evenodd" clip-rule="evenodd" stroke-linejoin="round" stroke-miterlimit="1.41421">
    <g transform="matrix(1,0,0,1,597.344,637.02)"><path fill="rgb(165,43,0)" fill-rule="nonzero" d="M0,-279.559C-121.238,-279.559 -231.39,-264.983 -312.939,-241.23L-312.939,-38.329C-231.39,-14.575 -121.238,0 0,0C138.76,0 262.987,-19.092 346.431,-49.186L346.431,-230.37C262.987,-260.465 138.76,-279.559 0,-279.559"/></g>
    <g transform="matrix(1,0,0,1,1068.75,575.642)"><path fill="rgb(165,43,0)" fill-rule="nonzero" d="M0,-53.32L-14.211,-82.761C-14.138,-83.879 -14.08,-84.998 -14.08,-86.121C-14.08,-119.496 -48.786,-150.256 -107.177,-174.883L-107.177,2.643C-79.932,-8.849 -57.829,-21.674 -42.021,-35.482C-46.673,-16.775 -62.585,21.071 -75.271,47.686C-96.121,85.752 -103.671,118.889 -102.703,120.53C-102.086,121.563 -94.973,110.59 -84.484,92.809C-60.074,58.028 -13.82,-8.373 -4.575,-25.287C5.897,-44.461 0,-53.32 0,-53.32"/></g>
    <g transform="matrix(1,0,0,1,149.064,591.421)"><path fill="rgb(165,43,0)" fill-rule="nonzero" d="M0,-99.954C0,-93.526 1.293,-87.194 3.788,-80.985L-4.723,-65.835C-4.723,-65.835 -11.541,-56.989 0.465,-38.327C11.055,-21.872 64.1,42.54 92.097,76.271C104.123,93.564 112.276,104.216 112.99,103.187C114.114,101.554 105.514,69.087 81.631,32.046C70.487,12.151 57.177,-14.206 49.189,-33.675C71.492,-19.559 100.672,-6.755 135.341,4.265L135.341,-204.17C51.797,-177.622 0,-140.737 0,-99.954"/></g>
    <g transform="matrix(-65.8097,-752.207,-752.207,65.8097,621.707,796.312)"><path d="M0.991,-0.034L0.933,0.008C0.933,0.014 0.933,0.02 0.933,0.026L0.99,0.069C0.996,0.073 0.999,0.08 0.998,0.087C0.997,0.094 0.992,0.1 0.986,0.103L0.92,0.133C0.919,0.139 0.918,0.145 0.916,0.15L0.964,0.203C0.968,0.208 0.97,0.216 0.968,0.222C0.965,0.229 0.96,0.234 0.953,0.236L0.882,0.254C0.88,0.259 0.877,0.264 0.875,0.27L0.91,0.33C0.914,0.336 0.914,0.344 0.91,0.35C0.907,0.356 0.9,0.36 0.893,0.361L0.82,0.365C0.817,0.369 0.813,0.374 0.81,0.379L0.832,0.445C0.835,0.452 0.833,0.459 0.828,0.465C0.824,0.47 0.816,0.473 0.809,0.472L0.737,0.462C0.733,0.466 0.729,0.47 0.724,0.474L0.733,0.544C0.734,0.551 0.731,0.558 0.725,0.562C0.719,0.566 0.711,0.568 0.704,0.565L0.636,0.542C0.631,0.546 0.626,0.549 0.621,0.552L0.615,0.621C0.615,0.629 0.61,0.635 0.604,0.638C0.597,0.641 0.589,0.641 0.583,0.638L0.521,0.602C0.52,0.603 0.519,0.603 0.518,0.603L0.406,0.729C0.406,0.729 0.394,0.747 0.359,0.725C0.329,0.705 0.206,0.599 0.141,0.543C0.109,0.52 0.089,0.504 0.09,0.502C0.093,0.499 0.149,0.509 0.217,0.554C0.278,0.588 0.371,0.631 0.38,0.619C0.38,0.619 0.396,0.604 0.406,0.575C0.406,0.575 0.406,0.575 0.406,0.575C0.407,0.576 0.407,0.576 0.406,0.575C0.406,0.575 0.091,0.024 0.305,-0.531C0.311,-0.593 0.275,-0.627 0.275,-0.627C0.266,-0.639 0.178,-0.598 0.12,-0.566C0.055,-0.523 0.002,-0.513 0,-0.516C-0.001,-0.518 0.018,-0.533 0.049,-0.555C0.11,-0.608 0.227,-0.707 0.256,-0.726C0.289,-0.748 0.301,-0.73 0.301,-0.73L0.402,-0.615C0.406,-0.614 0.41,-0.613 0.415,-0.613L0.47,-0.658C0.475,-0.663 0.483,-0.664 0.49,-0.662C0.497,-0.66 0.502,-0.655 0.504,-0.648L0.522,-0.58C0.527,-0.578 0.533,-0.576 0.538,-0.574L0.602,-0.608C0.608,-0.612 0.616,-0.612 0.623,-0.608C0.629,-0.605 0.633,-0.599 0.633,-0.592L0.637,-0.522C0.642,-0.519 0.647,-0.515 0.652,-0.512L0.721,-0.534C0.728,-0.536 0.736,-0.535 0.741,-0.531C0.747,-0.526 0.75,-0.519 0.749,-0.512L0.738,-0.443C0.742,-0.439 0.746,-0.435 0.751,-0.431L0.823,-0.439C0.83,-0.44 0.837,-0.437 0.842,-0.432C0.847,-0.426 0.848,-0.419 0.845,-0.412L0.821,-0.347C0.824,-0.342 0.828,-0.337 0.831,-0.332L0.903,-0.327C0.911,-0.327 0.917,-0.322 0.92,-0.316C0.924,-0.31 0.924,-0.302 0.92,-0.296L0.883,-0.236C0.885,-0.231 0.887,-0.226 0.889,-0.22L0.959,-0.202C0.966,-0.2 0.972,-0.195 0.974,-0.188C0.976,-0.181 0.974,-0.174 0.969,-0.168L0.92,-0.116C0.921,-0.111 0.923,-0.105 0.924,-0.099L0.988,-0.068C0.995,-0.065 0.999,-0.059 1,-0.052C1.001,-0.045 0.997,-0.038 0.991,-0.034ZM0.406,0.575C0.406,0.575 0.406,0.575 0.406,0.575C0.406,0.575 0.406,0.575 0.406,0.575Z" fill="url(#${g(1)})" fill-rule="nonzero"/></g>
    <g transform="matrix(1,0,0,1,450.328,483.629)"><path fill-rule="nonzero" d="M0,167.33C-1.664,165.91 -2.536,165.068 -2.536,165.068L140.006,153.391C23.733,0 -69.418,122.193 -79.333,135.855L-79.333,167.33L0,167.33Z"/></g>
    <g transform="matrix(1,0,0,1,747.12,477.333)"><path fill-rule="nonzero" d="M0,171.974C1.663,170.554 2.536,169.71 2.536,169.71L-134.448,159.687C-18.12,0 69.421,126.835 79.335,140.497L79.335,171.974L0,171.974Z"/></g>
    <g transform="matrix(-1.53e-05,-267.211,-267.211,1.53e-05,809.465,764.23)"><path fill-rule="nonzero" fill="url(#${g(2)})" d="M1,-0.586C1,-0.586 0.768,-0.528 0.524,-0.165L0.5,-0.064C0.5,-0.064 1.1,0.265 0.424,0.731C0.424,0.731 0.508,0.586 0.405,0.197C0.405,0.197 0.131,0.376 0.14,0.736C0.14,0.736 -0.275,0.391 0.324,-0.135C0.324,-0.135 0.539,-0.691 1,-0.736L1,-0.586Z"/></g>
    <g transform="matrix(1,0,0,1,677.392,509.61)"><path fill-rule="nonzero" d="M0,-92.063C0,-92.063 43.486,-139.678 86.974,-92.063C86.974,-92.063 121.144,-28.571 86.974,3.171C86.974,3.171 31.062,47.615 0,3.171C0,3.171 -37.275,-31.75 0,-92.063"/></g>
    <g transform="matrix(1,0,0,1,${pupilA},435.209)"><path d="M0,0.002C0,18.543 -10.93,33.574 -24.408,33.574C-37.885,33.574 -48.814,18.543 -48.814,0.002C-48.814,-18.539 -37.885,-33.572 -24.408,-33.572C-10.93,-33.572 0,-18.539 0,0.002" fill="white" fill-rule="nonzero"/></g>
    <g transform="matrix(1,0,0,1,483.3,502.984)"><path fill-rule="nonzero" d="M0,-98.439C0,-98.439 74.596,-131.467 94.956,-57.748C94.956,-57.748 116.283,28.178 33.697,33.028C33.697,33.028 -71.613,12.745 0,-98.439"/></g>
    <g transform="matrix(1,0,0,1,${pupilB},436.428)"><path d="M0,0C0,19.119 -11.27,34.627 -25.173,34.627C-39.071,34.627 -50.344,19.119 -50.344,0C-50.344,-19.124 -39.071,-34.627 -25.173,-34.627C-11.27,-34.627 0,-19.124 0,0" fill="white" fill-rule="nonzero"/></g>
    <g transform="matrix(-1.53e-05,-239.021,-239.021,1.53e-05,402.161,775.388)"><path fill="url(#${g(3)})" fill-rule="nonzero" d="M0.367,0.129C-0.364,-0.441 0.223,-0.711 0.223,-0.711C0.259,-0.391 0.472,-0.164 0.472,-0.164C0.521,-0.548 0.525,-0.77 0.525,-0.77C1.203,-0.256 0.589,0.161 0.589,0.161C0.627,0.265 0.772,0.372 0.906,0.451L1,0.77C0.376,0.403 0.367,0.129 0.367,0.129Z"/></g>
    <defs>
      <linearGradient id="${g(1)}" x1="0" y1="0" x2="1" y2="0" gradientUnits="userSpaceOnUse" gradientTransform="matrix(1,0,1.38778e-17,-1,0,-0.000650515)"><stop offset="0" stop-color="rgb(247,76,0)" stop-opacity="1"/><stop offset="0.33" stop-color="rgb(247,76,0)" stop-opacity="1"/><stop offset="1" stop-color="rgb(244,150,0)" stop-opacity="1"/></linearGradient>
      <linearGradient id="${g(2)}" x1="0" y1="0" x2="1" y2="0" gradientUnits="userSpaceOnUse" gradientTransform="matrix(1,0,0,-1,0,1.23438e-06)"><stop offset="0" stop-color="rgb(204,58,0)" stop-opacity="1"/><stop offset="0.15" stop-color="rgb(204,58,0)" stop-opacity="1"/><stop offset="0.74" stop-color="rgb(247,76,0)" stop-opacity="1"/><stop offset="1" stop-color="rgb(247,76,0)" stop-opacity="1"/></linearGradient>
      <linearGradient id="${g(3)}" x1="0" y1="0" x2="1" y2="0" gradientUnits="userSpaceOnUse" gradientTransform="matrix(1,1.32349e-23,1.32349e-23,-1,0,-9.1568e-07)"><stop offset="0" stop-color="rgb(204,58,0)" stop-opacity="1"/><stop offset="0.15" stop-color="rgb(204,58,0)" stop-opacity="1"/><stop offset="0.74" stop-color="rgb(247,76,0)" stop-opacity="1"/><stop offset="1" stop-color="rgb(247,76,0)" stop-opacity="1"/></linearGradient>
    </defs>
  </svg>`;
}

function heading(frame: number): string {
  const t = frame / FPS;
  const wordmark = frame < 100 ? "<tspan>fframes</tspan>" : '<tspan dy="10" font-size="190" font-weight="normal" font-family="Bubble Bobble"><tspan fill="#7450d9">ff</tspan>rames</tspan>';
  return `<text font-family="DM Sans" font-weight="700" x="${WELCOME_X(t)}" y="40%" font-size="150" fill="#000">Welcome to the beta</text>
  <text font-family="DM Sans" font-weight="700" fill="#000" x="${OF_X(t)}" y="60%" font-size="150">of ${wordmark}</text>`;
}

function codeDemo(frame: number): string {
  const t = frame / FPS;
  const tilt = CODE_TILT(t);
  const image: Transform = { tx: CODE_X(t), ty: 0, rot: 0, ox: null, oy: null, sx: 1, sy: 1, kx: tilt, ky: -tilt + 0.4 };
  return `<g opacity="${CODE_OPACITY(t)}"><image width="${CODE_CRAB_WIDTH}" height="${CODE_CRAB_HEIGHT}" x="0" y="50" transform="${matrix(image)}" xlink:href="${data.images.betaCode}"/></g>
  ${ferris(CRAB_X(t), 250, 500, CRAB_PUPIL_A(t), CRAB_PUPIL_B(t), "")}`;
}

function rendering(frame: number): string {
  const t = frame / FPS;
  const gpu = t > GPU_SECOND;
  const fps = Math.trunc(BASE_FPS(t) + random(`fps-${frame}`) * 4);
  const word = gpu ? "GPU    " : "native ";
  const tspan = `<tspan font-weight="${gpu ? "400" : "900"}" font-size="${gpu ? "170" : "150"}" font-family="${gpu ? "Bubble Bobble" : "DM Sans"}" fill="#7450d9">${word}</tspan>`;
  return `<text font-family="DM Sans" font-weight="700" x="${POWER_X(t)}" y="30%" font-size="150">With the power of</text>
  <text font-family="DM Sans" font-weight="700" x="${RENDER_X(t)}" y="50%" font-size="150" xml:space="preserve">${tspan}     rendering</text>
  <defs><linearGradient id="progress"><stop stop-color="#aa83de"/><stop offset="1" stop-color="#00d4ff"/></linearGradient></defs>
  <text y="70%" x="11%" fill="#4b5563" font-family="JetBrains Mono" font-size="45" font-weight="400">Rendering fps: ${fps}</text>
  <rect fill="url(#progress)" x="10%" y="72%" rx="12" ry="12" height="30" width="${PROGRESS_WIDTH(t)}"/>`;
}

function discordMessage(x: number, y: number, name: string, content: string, avatar: string): string {
  return `<g><image x="${x}" y="${y}" width="80" height="80" xlink:href="${avatar}"/>
  <text x="${x + 80}" y="${y + 34}" font-weight="500" font-size="18" fill="white" font-family="Inter">${esc(name)}</text>
  <text x="${x + 80}" y="${y + 60}" font-weight="500" font-size="15" fill="#cbd5e1" font-family="Inter">${esc(content)}</text></g>`;
}

const DISCORD_ICON =
  "M12 2C6.477 2 2 6.477 2 12c0 4.419 2.865 8.166 6.839 9.489.5.09.682-.218.682-.484 0-.236-.009-.866-.014-1.699-2.782.602-3.369-1.34-3.369-1.34-.455-1.157-1.11-1.465-1.11-1.465-.909-.62.069-.608.069-.608 1.004.071 1.532 1.03 1.532 1.03.891 1.529 2.341 1.089 2.91.833.091-.647.349-1.086.635-1.337-2.22-.251-4.555-1.111-4.555-4.943 0-1.091.39-1.984 1.03-2.682-.103-.254-.447-1.27.097-2.646 0 0 .84-.269 2.75 1.025A9.548 9.548 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.748-1.025 2.748-1.025.546 1.376.202 2.394.1 2.646.64.699 1.026 1.591 1.026 2.682 0 3.841-2.337 4.687-4.565 4.935.359.307.679.917.679 1.852 0 1.335-.012 2.415-.012 2.741 0 .269.18.579.688.481A9.997 9.997 0 0022 12c0-5.523-4.477-10-10-10z";

function iphone(frame: number): string {
  const t = frame / FPS;
  const w = ISLAND_WIDTH(t);
  const h = ISLAND_HEIGHT(t);
  const scaleText = centeredOn(960, 540, `scale(${INVITE_SCALE(t)})`);
  const me: Transform = { tx: 0, ty: ME_Y(t), rot: 0, ox: null, oy: null, sx: ME_SCALE(t), sy: ME_SCALE(t), kx: 0, ky: 0 };
  const set = spectra.iphone;
  const values = smoothed(set.frames, set.first, frame, 3);
  const bars =
    frame > 8 && t < EXPAND_ISLAND_TS
      ? values
          .slice(1, 7)
          .map((v, i) => {
            const db = clamp(10 * Math.log10(v * 500), 4, 18);
            return `<rect x="${1025 + i * 3.5 + i}" y="${190 - db / 2}" width="3" height="${db}" ry="1" fill="#6366f1"/>`;
          })
          .join("")
      : "";
  const island =
    frame > 8 && t < EXPAND_ISLAND_TS
      ? `<text font-family="Bubble Bobble" fill="#6366f1" font-size="23" x="895" y="197">ff</text>${bars}`
      : t > EXPAND_ISLAND_TS + 0.2
        ? `<svg x="816" y="182" height="56" width="56" viewBox="0 0 24 24"><g fill="#fff"><path d="${DISCORD_ICON}"/></g></svg>
      <text font-weight="500" font-size="18" x="880" y="208" fill="#fff" font-family="Inter">New collaboration invite</text>
      <text font-weight="500" font-size="14" x="880" y="230" fill="#cbd5e1" font-family="Inter">dmtrKovalenko invites you to fframes</text>`
        : "";
  return `<defs><clipPath id="${IPHONE_CLIP}"><rect width="380" height="820" rx="60" x="780" y="150"/></clipPath></defs>
  <g clip-path="url(#${IPHONE_CLIP})">
    <image width="370" height="819" x="790" y="154" xlink:href="${data.images.cameraUi}"/>
    <image width="300" height="300" x="830" y="${1080 / 2 - 150}" xlink:href="${data.images.qr}"/>
    <g fill="none" opacity="${INVITE_OPACITY(t)}">
      <path d="M832 439V415C832 402.297 842.297 392 855 392H882" stroke="#EBBD1D" stroke-width="2"/>
      <path d="M1086 392H1110C1122.7 392 1133 402.297 1133 415V442" stroke="#EBBD1D" stroke-width="2"/>
      <path d="M1133 650V674C1133 686.703 1122.7 697 1110 697H1083" stroke="#EBBD1D" stroke-width="2"/>
      <path d="M879 697H855C842.297 697 832 686.703 832 674V647" stroke="#EBBD1D" stroke-width="2"/>
      <rect x="884" y="715" fill="#EBBD1D" width="200" height="34" rx="16" transform="${scaleText}"/>
      <text font-size="16" font-weight="500" x="905" y="737" fill="#000" transform="${scaleText}" font-family="Inter">fframes discord invite</text>
    </g>
  </g>
  <g clip-path="url(#${IPHONE_CLIP})">
    <g transform="${matrix(CHAT_SLIDE(t))}">
      <rect x="790" y="154" width="370" height="819" fill="#292841"/>
      <image width="370" height="819" x="791" y="152" xlink:href="${data.images.discordUi}"/>
      <text font-weight="500" x="830" y="196" fill="#9ca3af" font-size="16" font-family="Inter">${String(CLOCK.hours).padStart(2, "0")}:${String(CLOCK.minutes).padStart(2, "0")}</text>
      ${discordMessage(800, 370, "John Doe", "Hey, How I can export the .webm video?", data.images.john)}
      ${discordMessage(800, 450, "Dmitriy Kovalenko", "Just change out file extension to .webm", data.images.dmitriy)}
      ${discordMessage(800, 530, "Linus Torvalds", "https://github.com/torvalds", data.images.torvalds)}
      <g opacity="${ME_OPACITY(t)}"><g transform="translate(960 1080) ${matrix(me)} translate(-960 -1080)">${discordMessage(800, 620, "Me", "https://github.com/theawesome", data.images.me)}</g></g>
    </g>
  </g>
  <image x="30%" y="10%" width="800" height="${(800 * 544) / 480}" xlink:href="${data.images.iphoneFrame}"/>
  <rect x="916" y="170" width="${w}" transform="translate(${-(w - 120) / 2} 0)" height="${h}" ry="${h / 2}" fill="#000"/>
  ${island}`;
}

function helloWorld(frame: number): string {
  const t = frame / FPS;
  return `<svg viewBox="0 0 1920 1080" width="1920" height="1080">
    <rect width="1920" height="1080" fill="${HELLO_BG(t)}"/>
    <rect x="400" y="400" width="200" height="200" fill="blue" transform="${matrix(HELLO_SQUARE(t))}"/>
    <text x="99" y="300" font-family="DM Sans" font-size="150" fill="#000">Hello Hello, Beta!</text>
    <text x="100" y="440" font-family="JetBrains Mono" font-size="74" font-weight="400" fill="#3b5563">This frame index: ${frame}, second: ${t.toFixed(2)}</text>
  </svg>`;
}

function barHeight(value: number): number {
  const h = value * 60;
  if (Number.isNaN(h)) return BAR_SIZE;
  return h < BAR_SIZE ? BAR_SIZE : h > 720 ? 720 : h;
}

function marketingBars(values: number[]): string {
  return PRETTY_SPECTRUM.map(({ position, spectrumIndex, fromColor, toColor }) => {
    const h = barHeight(values[spectrumIndex]);
    const x = SPECTRUM_LEN / 2 + position * BAR_SLOT;
    const y = 500 - h / 2;
    return `<filter id="${position}-shadow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur in="SourceAlpha" stdDeviation="10.4"/><feOffset dx="0" dy="3" result="offsetblur"/><feFlood flood-color="${toColor}" flood-opacity="0.5"/><feComposite in2="offsetblur" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="${position}-gradient" y2="1"><stop stop-color="${fromColor}"/><stop offset="1" stop-color="${toColor}"/></linearGradient>
    <rect y="${y}" x="${x}" height="${h + 8}" fill="transparent" stroke="white" stroke-width="4" width="${BAR_SIZE + 8}" rx="${BAR_SIZE / 2}" ry="${BAR_SIZE / 2}"/>
    <rect y="${y}" x="${x}" fill="url(#${position}-gradient)" filter="url(#${position}-shadow)" height="${h}" width="${BAR_SIZE}" rx="${BAR_SIZE / 2}" ry="${BAR_SIZE / 2}"/>`;
  }).join("");
}

function marketingPreview(frame: number): string {
  const t = frame / FPS;
  const set = spectra.marketing;
  const values = smoothed(set.frames, set.first, frame, 3);
  const crab = t >= 2.3 && t < 5 ? ferris(1456, MARKETING_FERRIS_Y(t), 400, MARKETING_PUPIL_A(t), MARKETING_PUPIL_B(t), "_") : "";
  return `<svg width="1920" height="1080">
    <rect x="0" y="0" width="100%" height="100%" fill="#111827"/>
    ${marketingBars(values)}
    ${crab}
    <text font-size="64" y="87%" x="50%" text-anchor="middle" fill="white" font-family="Fredoka One">${esc(cueAt(marketingCues, t))}</text>
  </svg>`;
}

function avatarCircle(id: string, cx: number, cy: number, r: number): string {
  return `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>`;
}

function podcast(frame: number): string {
  const set = spectra.podcast;
  const values = smoothed(set.frames, set.first, frame, 2);
  const bars = (x: number, fill: string) =>
    values.map((v, i) => {
      const h = clamp(200 * v, 10, 40);
      return `<rect y="${950 - h / 2}" x="${x + i * 20}" fill="${fill}" height="${h}" width="16" rx="4" ry="4"/>`;
    }).join("");
  const pillWidth = 48 + values.length * 20;
  const pillX = 1920 / 2 - Math.floor((48 + values.length * 20) / 2);
  return `<svg width="1920" height="1080">
    <defs>
      <mask id="right-section-mask" maskUnits="userSpaceOnUse" x="970" y="-144" width="724" height="1447"><rect x="970.797" y="-143.12" width="723" height="1446.02" fill="white"/></mask>
      <clipPath id="character-detail-clip"><rect width="350.203" height="350.203" fill="white" transform="matrix(-1 0 0 1 1256.75 161.456)"/></clipPath>
      ${avatarCircle("goose-avatar", 400, 680, 180)}
      ${avatarCircle("guest-avatar", 960, 680, 180)}
      ${avatarCircle("duck-avatar", 1520, 680, 180)}
    </defs>
    <rect x="-648" y="-373" width="1946" height="2512" fill="#E7D850"/>
    <rect width="723" height="722.346" transform="translate(598 -20)" fill="#E7D850"/>
    <path d="M694.023 154.641L733.562 128.12L769.571 96.714L816.171 106.485L834.528 139.287V188.141V266.308L873.361 269.798L929.846 308.881L966.914 317.256L950.674 386.35L912.194 407.986L856.416 417.059L803.462 401.705L751.214 364.715L733.562 308.881L764.629 243.975L769.571 183.256L733.562 164.412H694.023V154.641Z" fill="white"/>
    <path d="M701.79 146.086L737.799 130.553L734.269 167.268H690.493L701.79 146.086Z" fill="#E7D850"/>
    <path d="M814.108 354.739C821.96 357.677 830.151 359.315 838.059 359.315C869.972 359.315 900.023 344.008 918.775 318.195L922.785 312.715L923.577 311.358C929.112 314.409 935.042 316.612 941.311 317.856L951.027 319.776L935.72 340.789C916.968 366.601 886.917 381.909 855.004 381.909C829.247 381.909 800.439 364.737 790.725 341.184L792.306 342.369C798.801 347.566 806.314 351.86 814.108 354.739V354.739Z" fill="#E7D850"/>
    <path d="M951.587 314.127L942.397 312.29C931.387 310.09 921.373 304.728 913.438 296.793L899.847 283.202C887.003 270.357 869.939 263.291 851.785 263.291C847.13 263.291 842.554 263.829 838.059 264.659V149.079C838.059 118.619 813.272 93.8382 782.818 93.8382C765.944 93.8382 750.221 101.395 739.685 114.568L732.575 123.448L691.618 149.046C687.815 151.418 685.551 155.513 685.551 159.998C685.551 167.122 691.345 172.916 698.469 172.916H734.674L735.336 173.358C743.475 178.785 752.212 183.361 761.314 186.957C763.297 187.743 764.629 189.812 764.629 192.098V206.683C764.629 232.084 757.185 256.683 743.097 277.812C735.013 289.928 730.738 304.038 730.738 318.612C730.738 332.06 734.42 345.243 741.398 356.744L744.228 361.422C764.797 395.351 799.501 418.45 838.059 425.08V451.102H849.355V426.542C853.101 426.864 856.863 427.085 860.652 427.091V451.102H871.949V426.6C908.783 423.621 942.737 405.983 966.379 377.085L977.808 363.121C983.225 358.896 987.295 353.046 989.543 346.233C1000.93 342.532 1009.96 333.265 1012.99 321.149L1014.75 314.127H951.587ZM730.738 161.619H698.469C697.576 161.619 696.848 160.897 696.848 159.998C696.848 159.446 697.14 158.919 697.609 158.627L730.738 137.92V161.619ZM891.854 291.183L905.445 304.775C914.963 314.296 926.972 320.719 940.172 323.361L941.267 323.582L931.167 337.466C913.504 361.761 885.031 376.26 855.004 376.26C832.027 376.26 806.556 360.981 797.027 341.476C792.085 331.365 789.126 315.556 803.068 297.662C814.323 283.213 832.529 274.588 851.785 274.588C866.916 274.588 881.15 280.479 891.854 291.183ZM978.575 336.721H956.676V348.018H976.412C972.079 354.896 964.47 359.315 955.981 359.315H934.082V370.612H955.981C956.37 370.612 956.739 370.526 957.128 370.515C933.285 399.295 898.241 415.799 860.84 415.799C817.395 415.799 776.417 392.72 753.886 355.569L751.057 350.892C745.16 341.161 742.035 330 742.035 318.612C742.035 306.275 745.656 294.336 752.496 284.079C767.82 261.082 775.926 234.321 775.926 206.683V192.098C775.926 185.22 771.723 178.926 765.47 176.452C757.268 173.209 749.388 169.094 742.035 164.229V129.712L748.508 121.628C756.89 111.145 769.398 105.135 782.818 105.135C807.047 105.135 826.762 124.849 826.762 149.079V267.577C813.871 272.114 802.444 280.079 794.159 290.714C780.485 308.264 777.903 328.05 786.883 346.432C798.332 369.878 827.619 387.557 855.004 387.557C888.635 387.557 920.532 371.318 940.312 344.121L953.901 325.424H999.045C994.712 332.316 987.075 336.721 978.575 336.721Z" fill="black"/>
    <path d="M775.926 133.377C775.926 136.497 773.397 139.026 770.277 139.026C767.158 139.026 764.629 136.497 764.629 133.377C764.629 130.258 767.158 127.729 770.277 127.729C773.397 127.729 775.926 130.258 775.926 133.377Z" fill="black"/>
    <rect x="934.082" y="352.85" width="21.8877" height="18.8438" fill="white"/>
    <rect x="953.146" y="332.611" width="21.8877" height="18.8438" fill="white"/>
    <rect x="970.797" y="-142.854" width="1117.68" height="1446" fill="white"/>
    <g mask="url(#right-section-mask)">
      <path d="M1116.95 167.268L1175.55 180.683L1195.32 215.985V242.815L1241.92 268.939L1220.03 295.063L1169.2 283.061L1182.61 358.255L1143.78 438.393L1112.71 453.22L1083.77 438.393L1051.99 453.22L1022.34 438.393L998.333 453.22L978.563 445.453L936.906 396.735L932.67 351.548L936.906 313.421L951.027 295.063L975.033 307.772L1008.22 317.657L1051.99 302.83L1097.18 307.772L1093.65 290.121L1074.59 253.406V201.864L1116.95 167.268Z" fill="#E7D850"/>
      <path d="M1197.44 239.089L1245.45 259.329L1234.86 278.173L1219.68 296.319L1173.43 281.663L1197.44 239.089Z" fill="white"/>
      <path d="M975.739 316.318H1008.92L1078.12 300.964L1112.01 316.318L1124.36 342.839C1092.94 316.318 1066.82 316.318 1035.75 342.839H989.154L975.739 316.318Z" fill="white"/>
      <g clip-path="url(#character-detail-clip)">
        <path d="M925.436 443.718C929.123 447.996 931.258 450.232 935.764 450.232C940.274 450.232 942.409 447.996 946.096 443.718C948.622 440.792 951.802 437.184 956.535 435.066C935.425 411.386 923.491 380.474 923.491 348.561V334.925L931.986 343.42C930.122 338.16 929.14 332.586 929.14 327.009C929.14 313.9 934.245 301.575 943.514 292.305L951.733 284.089L955.727 288.083C966.533 298.886 978.941 307.833 992.61 314.67H1002.48C1012.75 314.67 1023.04 312.24 1032.23 307.642C1045.21 301.153 1059.79 297.725 1074.38 297.725C1078.68 297.725 1082.87 298.238 1086.93 299.112C1085.74 286.72 1081.28 274.075 1073.79 262.154C1067.76 252.554 1064.7 241.715 1064.7 229.943C1064.7 211.34 1072.09 193.99 1085.49 181.093C1098.9 168.199 1116.56 161.478 1135.16 162.217C1169.27 163.533 1197.79 191.21 1200.1 225.219C1200.39 229.563 1200.26 233.846 1199.75 238.03L1207.91 244.153C1215.72 250.011 1224.49 254.186 1233.97 256.553C1240.73 258.246 1245.45 264.295 1245.45 271.261C1245.45 278.534 1240.3 284.613 1233.46 286.077C1231.06 295.979 1222.19 303.373 1211.56 303.373C1199.45 303.373 1187.57 300.08 1177.18 293.85L1168.7 288.758C1178.77 308.161 1183.83 329.847 1183.28 351.931C1182.49 382.669 1170.34 412.516 1149.57 435.524C1153.75 437.681 1156.63 441.007 1158.96 443.723C1162.65 448.001 1164.78 450.232 1169.27 450.232C1173.76 450.232 1175.89 448.001 1179.57 443.723C1183.36 439.319 1188.55 433.287 1198.43 433.287C1208.31 433.287 1213.51 439.319 1217.3 443.723C1220.98 448.001 1223.11 450.232 1227.6 450.232C1232.09 450.232 1234.22 448.001 1237.9 443.723C1241.68 439.319 1246.87 433.287 1256.75 433.287V444.584C1252.26 444.584 1250.14 446.812 1246.46 451.09C1242.67 455.495 1237.48 461.529 1227.6 461.529C1217.72 461.529 1212.53 455.495 1208.74 451.09C1205.06 446.812 1202.93 444.584 1198.43 444.584C1193.94 444.584 1191.81 446.812 1188.13 451.09C1184.34 455.495 1179.16 461.529 1169.27 461.529C1159.39 461.529 1154.2 455.495 1150.41 451.09C1146.72 446.812 1144.6 444.584 1140.1 444.584C1135.61 444.584 1133.48 446.812 1129.79 451.096C1126 455.495 1120.81 461.529 1110.92 461.529C1101.04 461.529 1095.84 455.495 1092.05 451.09C1088.36 446.812 1086.23 444.584 1081.74 444.584C1077.24 444.584 1075.11 446.812 1071.42 451.09C1067.63 455.495 1062.44 461.529 1052.55 461.529C1042.66 461.529 1037.47 455.495 1033.67 451.096C1029.99 446.812 1027.86 444.584 1023.36 444.584C1018.87 444.584 1016.73 446.812 1013.05 451.09C1009.26 455.495 1004.07 461.529 994.188 461.529C984.297 461.529 979.101 455.495 975.303 451.096C971.622 446.812 969.492 444.584 964.991 444.584C960.482 444.584 958.347 446.821 954.654 451.096C950.859 455.5 945.66 461.529 935.764 461.529C925.869 461.529 920.673 455.5 916.877 451.096C913.187 446.821 911.053 444.584 906.546 444.584V433.287C916.436 433.287 921.638 439.313 925.436 443.718V443.718ZM1037.28 317.748C1026.53 323.123 1014.49 325.967 1002.47 325.967H980.687C983.2 335.697 992.058 342.912 1002.57 342.912H1036.46V354.209H1002.57C1000.88 354.209 999.227 354.044 997.599 353.801C999.977 363.724 1008.87 371.154 1019.51 371.154H1053.41V382.451H1020.31C1022.84 392.358 1031.77 399.733 1042.45 399.733L1076 399.396C1089.11 399.396 1101.56 393.707 1110.15 383.794C1118.86 373.747 1122.62 360.856 1120.71 347.504C1117.57 325.564 1097.65 309.022 1074.38 309.022C1061.53 309.022 1048.71 312.036 1037.28 317.748V317.748ZM1231.22 267.51C1220.28 264.769 1210.15 259.953 1201.13 253.185L1197.08 250.151C1195.06 256.547 1192.1 262.557 1188.37 268.023C1200.17 272.662 1212.85 275.131 1225.53 275.131H1230.29C1232.42 275.131 1234.16 273.396 1234.16 271.261C1234.16 269.488 1232.95 267.943 1231.22 267.51ZM1211.56 292.076C1215.78 292.076 1219.41 289.732 1221.36 286.301C1207.47 285.777 1193.66 282.699 1180.9 277.202C1179.71 278.416 1178.46 279.558 1177.19 280.683L1182.99 284.166C1191.62 289.34 1201.5 292.076 1211.56 292.076ZM983.862 443.718C987.549 447.996 989.687 450.232 994.188 450.232C998.678 450.232 1000.81 448.001 1004.49 443.723C1008.29 439.319 1013.48 433.287 1023.36 433.287C1033.25 433.287 1038.44 439.319 1042.24 443.718C1045.92 448.001 1048.06 450.232 1052.55 450.232C1057.05 450.232 1059.18 448.001 1062.87 443.723C1066.66 439.319 1071.85 433.287 1081.74 433.287C1091.62 433.287 1096.81 439.319 1100.61 443.718C1104.29 448.001 1106.42 450.232 1110.92 450.232C1115.42 450.232 1117.55 448.001 1121.23 443.723C1124.36 440.091 1128.48 435.411 1135.36 433.855C1157.84 412.183 1171.2 382.421 1171.98 351.644C1172.5 330.959 1167.62 310.663 1157.94 292.611C1152.88 294.68 1147.54 296.216 1141.91 296.999L1140.35 285.815C1169.54 281.739 1190.84 255.455 1188.83 225.988C1186.9 197.655 1163.14 174.604 1134.73 173.503C1119.25 172.943 1104.49 178.49 1093.32 189.24C1082.15 199.983 1076 214.443 1076 229.943C1076 239.69 1078.4 248.259 1083.36 256.139C1092.75 271.079 1097.9 287.161 1098.48 302.846C1116.03 310.618 1129.12 326.571 1131.89 345.899C1134.24 362.301 1129.43 378.813 1118.69 391.194C1107.95 403.586 1092.38 410.693 1076.07 410.693L1047.76 411.03H1042.45C1024.84 411.03 1010.31 397.667 1008.43 380.551C995.509 376.061 986.137 363.981 985.674 349.655C975.535 343.792 968.679 332.851 968.679 320.318V314.67H970.367C963.827 310.252 957.608 305.384 951.808 299.989L951.502 300.292C944.367 307.427 940.437 316.918 940.437 327.009C940.437 332.845 941.816 338.687 944.425 343.905L949.163 353.376C951.518 353.908 953.943 354.209 956.417 354.209H957.382V365.506H956.417C948.942 365.506 941.758 363.664 935.37 360.199C938.161 388.246 950.994 414.673 971.492 434.28C977.35 436.166 981.01 440.403 983.862 443.718V443.718Z" fill="black"/>
        <path d="M1149.43 218.646C1149.43 223.325 1153.22 227.119 1157.9 227.119C1162.58 227.119 1166.37 223.325 1166.37 218.646C1166.37 213.965 1162.58 210.174 1157.9 210.174C1153.22 210.174 1149.43 213.965 1149.43 218.646Z" fill="black"/>
        <rect x="1233.45" y="426.227" width="24.7119" height="53.6602" fill="white"/>
      </g>
      <rect x="1000.45" y="321.444" width="62.8389" height="11.1667" transform="rotate(-180 1000.45 321.444)" fill="black"/>
      <rect x="973.62" y="360.527" width="62.8389" height="18.8438" transform="rotate(-180 973.62 360.527)" fill="#E7D850"/>
      <rect x="927.727" y="270.334" width="74.1364" height="44.0885" fill="white"/>
    </g>
    <rect x="684.139" y="440.348" width="269.007" height="11.2969" fill="black"/>
    <rect x="950" width="21" height="1080" fill="black"/>
    <g clip-path="url(#goose-avatar)"><image x="220" y="500" width="360" height="360" xlink:href="${data.images.goose}"/></g>
    <circle r="180" cx="400" cy="680" fill="none" stroke="black" stroke-width="16"/>
    ${bars(240, "#000")}
    <g clip-path="url(#guest-avatar)"><image x="780" y="500" width="360" height="360" xlink:href="${data.images.guest}"/></g>
    <circle r="180" cx="960" cy="680" fill="none" stroke="black" stroke-width="16"/>
    <rect y="900" x="${pillX}" rx="32" ry="32" fill="black" height="100" width="${pillWidth}"/>
    ${bars(800, "#E7D850")}
    <g clip-path="url(#duck-avatar)"><image x="1340" y="500" width="360" height="360" xlink:href="${data.images.duck}"/></g>
    <circle r="180" cx="1520" cy="680" fill="none" stroke="black" stroke-width="16"/>
    ${bars(1360, "#000")}
  </svg>`;
}

function tiktok(frame: number): string {
  const t = frame / FPS;
  const set = spectra.tiktok;
  const values = centerLow(smoothed(set.frames, set.first, frame, 4));
  const bars = values
    .map((v, i) => {
      const h = clamp(v * 2000, 30, 400);
      return `<rect x="${i * 50 + (1080 - (16 * 50 - 20)) / 2}" y="${300 - h / 2}" width="30" rx="15" fill="white" height="${h}"/>`;
    })
    .join("");
  const lines = breakLines(cueAt(cues.thought, t), MONO_METRICS, 100, 1000, 1.2, "center");
  const caption = lines.length
    ? `<text x="40" y="34%" fill="white" font-size="100" font-weight="400" font-family="JetBrains Mono" text-anchor="start">${lines.map((l) => `<tspan x="40" y="34%" dx="${l.dx}" dy="${l.dy}">${esc(l.text)}</tspan>`).join("")}</text>`
    : "";
  return `<svg width="1080" height="1920" fill="none">
    <defs>
      <filter id="blur-hard" x="-66.271" y="140.76" width="1031.86" height="1023.68" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feFlood flood-opacity="0" result="BackgroundImageFix"/><feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape"/><feGaussianBlur stdDeviation="100" result="effect1_foregroundBlur_3_2"/></filter>
      <filter id="blur-purple" x="194.823" y="954.499" width="983.941" height="977.681" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feFlood flood-opacity="0" result="BackgroundImageFix"/><feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape"/><feGaussianBlur stdDeviation="140" result="effect1_foregroundBlur_3_2"/></filter>
      <filter id="blur-orange" x="26.522" y="550.447" width="759.054" height="753" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feFlood flood-opacity="0" result="BackgroundImageFix"/><feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape"/><feGaussianBlur stdDeviation="100" result="effect1_foregroundBlur_3_2"/></filter>
      <filter id="blur-blue" x="-15.573" y="578.228" width="1161.46" height="1159.48" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feFlood flood-opacity="0" result="BackgroundImageFix"/><feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape"/><feGaussianBlur stdDeviation="100" result="effect1_foregroundBlur_3_2"/></filter>
      <clipPath id="screen-clip"><path fill="#fff" d="M0 0h1080v1920H0z"/></clipPath>
    </defs>
    <g clip-path="url(#screen-clip)">
      <path fill="#000" d="M0 0h1080v1920H0z"/>
      <g mix-blend-mode="hard-light" filter="url(#blur-hard)"><ellipse cx="449.658" cy="652.599" rx="311.126" ry="316.462" transform="rotate(70 449.658 652.599)" fill="#B011E8"/></g>
      <g filter="url(#blur-purple)"><ellipse rx="208.812" ry="211.997" transform="matrix(.00844 .99996 -.99984 .01802 686.793 1443.34)" fill="#B310FF"/></g>
      <g mix-blend-mode="lighten" opacity=".5" filter="url(#blur-orange)"><ellipse rx="176.773" ry="179.55" transform="matrix(.00844 .99996 -.99984 .01802 406.049 927.243)" fill="#F90"/></g>
      <g mix-blend-mode="hard-light" filter="url(#blur-blue)"><ellipse cx="565.155" cy="1157.97" rx="379.483" ry="380.775" transform="rotate(70 565.155 1157.97)" fill="#454ACF"/></g>
    </g>
    ${bars}
    ${caption}
    <image width="950" height="950" xlink:href="${data.images.goose2}" y="${1920 - 950}" x="${1080 / 2 - 400}"/>
  </svg>`;
}

const MONO_METRICS = { upem: spectra.monoUpem, mono: true, monoAdvance: spectra.mono, xHeight: 0, adv: {} };
const marketingCues = cues.marketing;

function examples(frame: number): string {
  const t = frame / FPS;
  const global = frame + EXAMPLES_FROM;
  const previewWidth = 1920 * VIDEO_SCALE;
  const previewHeight = 1080 * VIDEO_SCALE;
  const vertical = t >= TIKTOK_TS;
  const placement: Transform = {
    tx: vertical ? VIDEO_OFFSET_X + 1188 : VIDEO_OFFSET_X,
    ty: VIDEO_OFFSET_Y,
    rot: vertical ? 90 : 0,
    ox: null,
    oy: null,
    sx: VIDEO_SCALE,
    sy: VIDEO_SCALE,
    kx: 0,
    ky: 0,
  };
  const video = t < MARKETING_TS ? helloWorld(frame) : t < PODCAST_TS ? marketingPreview(frame) : t < TIKTOK_TS ? podcast(global) : tiktok(global);
  return `<defs>
    <linearGradient id="text"><stop stop-color="#4338ca"/><stop offset="1" stop-color="#a21caf"/></linearGradient>
    <clipPath id="text-clip"><rect fill="red" width="100%" height="135" y="115"/></clipPath>
    <filter id="shadow" width="200%" height="200%" color-interpolation-filters="sRGB"><feDropShadow stdDeviation="40" flood-opacity="0.3"/></filter>
    <clipPath id="preview-clip"><rect x="${VIDEO_OFFSET_X}" y="${VIDEO_OFFSET_Y}" height="${previewHeight}" width="${previewWidth}" rx="${VIDEO_CORNER_RADIUS}" ry="${VIDEO_CORNER_RADIUS}"/></clipPath>
  </defs>
  <text font-family="DM Sans" font-weight="700" text-anchor="middle" x="${HELP_X(t)}" y="8%" font-size="60" fill="url(#text)">to help you get started</text>
  <g clip-path="url(#text-clip)">
    <g font-family="DM Sans" font-weight="700" fill="#000" text-anchor="middle" font-size="120" transform="translate(0 ${LIST_Y(t)})">
      <text x="${HELLO_X(t)}" y="220">"Hello world" video</text>
      <text x="960" y="394">Marketing Pitch Video</text>
      <text x="960" y="594">Podcast Visualization</text>
      <text x="960" y="794">TikTok-like video</text>
    </g>
  </g>
  <rect filter="url(#shadow)" width="${previewWidth}" height="${previewHeight}" x="${VIDEO_OFFSET_X}" y="${VIDEO_OFFSET_Y}" rx="${VIDEO_CORNER_RADIUS}" ry="${VIDEO_CORNER_RADIUS}" stroke="#4338ca" stroke-width="8"/>
  <g clip-path="url(#preview-clip)"><g transform="${matrix(placement)}">${video}</g></g>`;
}

function end(frame: number): string {
  const t = frame / FPS;
  return `<linearGradient id="text"><stop stop-color="#4338ca"/><stop offset="1" stop-color="#a21caf"/></linearGradient>
  <g opacity="${LOGO_OPACITY(t)}"><text font-size="190" font-family="Bubble Bobble" x="50%" y="50%" text-anchor="middle" fill="black"><tspan fill="#7450d9">ff</tspan>rames</text></g>
  <g opacity="${BETA_OPACITY(t)}"><text font-size="80" x="1220" y="605" fill="url(#text)" font-family="Fredoka One" transform="${matrix(BETA_ROTATION(t))}">beta</text></g>`;
}

export function betaSvg(frame: number): string {
  const parts: string[] = [];
  if (frame < CODE_FROM) parts.push(heading(frame - HEADING_FROM));
  if (frame >= CODE_FROM && frame < RENDERING_FROM) parts.push(codeDemo(frame - CODE_FROM));
  if (frame >= RENDERING_FROM && frame < IPHONE_FROM) parts.push(rendering(frame - RENDERING_FROM));
  if (frame >= IPHONE_FROM && frame < IPHONE_FROM + IPHONE_FRAMES) parts.push(iphone(frame - IPHONE_FROM));
  if (frame >= EXAMPLES_FROM && frame < END_FROM) parts.push(examples(frame - EXAMPLES_FROM));
  if (frame >= END_FROM) parts.push(end(frame - END_FROM));
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${HEIGHT}">${parts.join("")}</svg>`;
}

function githubVisible(frame: number) {
  return frame >= GITHUB_FROM && frame < EXAMPLES_FROM;
}

function githubStyle(frame: number) {
  const t = (frame - GITHUB_FROM) / FPS;
  return { position: "absolute", left: 0, top: 0, width: GITHUB_WIDTH, height: GITHUB_HEIGHT, translate: [GITHUB_X(t), GITHUB_Y(t)] } as const;
}

function Beta() {
  for (const font of ["DMSans-Regular", "DMSans-Medium", "JetBrainsMono-Regular", "Bubble", "FredokaOne-Regular"]) {
    loadFontFile(`assets/fonts/${font}.ttf`);
  }
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: "#ffffff" }}>
      <Img src={background} style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }} />
      <Svg src={() => betaSvg(frame())} width={WIDTH} height={HEIGHT} style={{ position: "absolute", left: 0, top: 0 }} />
      {() => (githubVisible(frame()) ? <Img src={githubShot} style={githubStyle(frame())} /> : null)}
      <Audio src="assets/beta.mp3" from={0} />
      <Audio src="assets/pop.mp3" from={95} />
      <Audio src="assets/pop.mp3" from={440} />
    </AbsoluteFill>
  );
}

mount(() => <Composition id="beta" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={FRAMES} component={Beta} />);
