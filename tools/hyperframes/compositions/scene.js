const FPS = 30;
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => 1 - (1 - clamp(x)) ** 3;
const frameOf = (timeSeconds) => Math.round(timeSeconds * FPS);

const channelsOf = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const mix = (hexA, hexB, t) => {
  const a = channelsOf(hexA);
  const b = channelsOf(hexB);
  const mixed = a.map((v, k) => Math.round((v + (b[k] - v) * t) * 1000) / 1000);
  return `rgb(${mixed[0]} ${mixed[1]} ${mixed[2]})`;
};

const measureContext = document.createElement("canvas").getContext("2d");
const ascentByFont = new Map();
const baselinePlacements = [];

function ascentPx(font) {
  if (!ascentByFont.has(font) || document.fonts.status !== "loaded") {
    measureContext.font = font;
    ascentByFont.set(font, measureContext.measureText("H").fontBoundingBoxAscent);
  }
  return ascentByFont.get(font);
}

function applyBaselines() {
  for (const { el, baselineY, font, shift = () => 0 } of baselinePlacements) {
    el.style.top = `${baselineY - ascentPx(font) + shift()}px`;
  }
}

function setBaseline(el, baselineY, font, shift = () => 0) {
  baselinePlacements.push({ el, baselineY, font, shift });
  applyBaselines();
}

function driveFrames(compositionId, renderAt, ready = Promise.resolve()) {
  let lastTime = 0;
  const draw = () => {
    renderAt(lastTime);
    applyBaselines();
  };
  window.addEventListener("hf-seek", (e) => {
    lastTime = e.detail.time;
    draw();
  });
  document.fonts.ready.then(draw);
  ready.then(draw);
  draw();
  window.__timelines = window.__timelines || {};
  window.__timelines[compositionId] = gsap.timeline({ paused: true });
}
