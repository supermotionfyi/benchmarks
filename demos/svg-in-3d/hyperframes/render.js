import * as THREE from "three";
import {
  createScene,
  ROOM_BACKGROUND,
  CAPTION,
  CAPTION_X,
  CAPTION_BASELINE,
  CAPTION_SIZE,
  CAPTION_COLOR,
} from "./three/scene.js";
import { createPostPipeline, rendererOptions } from "./three/post.js";

const READY_KEY = "svg-in-3d";
const root = document.querySelector("[data-composition-id]");
const canvas = document.getElementById("stage");
const width = Number(root.dataset.width);
const height = Number(root.dataset.height);
const fps = Number(root.dataset.fps);

const loadAsset = (name) => fetch(`assets/${name}`).then((response) => response.arrayBuffer());

function applyFrame() {
  root.style.background = ROOM_BACKGROUND;
  const text = document.querySelector("#caption text");
  text.setAttribute("x", String(CAPTION_X));
  text.setAttribute("y", String(CAPTION_BASELINE));
  text.setAttribute("font-size", String(CAPTION_SIZE));
  text.setAttribute("fill", CAPTION_COLOR);
  text.textContent = CAPTION;
}

function waitForGpu(renderer) {
  const gl = renderer.getContext();
  renderer.setRenderTarget(null);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
}

async function setup() {
  applyFrame();
  const world = await createScene(THREE, { width, height, fps, loadAsset });
  applyFrame();
  const renderer = new THREE.WebGLRenderer({ canvas, ...rendererOptions(world.hints) });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const pipeline = createPostPipeline(THREE, renderer, world.scene, world.camera, world.hints, { width, height });
  await renderer.compileAsync(world.scene, world.camera);
  world.poseAt(0);
  pipeline.render();
  waitForGpu(renderer);
  return { world, renderer, pipeline };
}

let shownTime = null;

async function draw(stage, time) {
  if (time === shownTime) return;
  shownTime = null;
  stage.world.poseAt(time);
  stage.pipeline.render();
  waitForGpu(stage.renderer);
  shownTime = time;
}

const ready = setup();
window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};
window.__hf.buildReady[READY_KEY] = ready;

let queue = ready;
window.addEventListener("hf-seek", (event) => {
  const { time } = event.detail;
  queue = queue
    .catch(() => {})
    .then(() => ready)
    .then((stage) => draw(stage, time));
  event.detail.waitUntil(queue);
});
