import * as THREE from "three";
import { createScene } from "./three/scene.js";
import { createPostPipeline, rendererOptions } from "./three/post.js";
import { createHud } from "./hud.js";

const READY_KEY = "arm";
const root = document.querySelector("[data-composition-id]");
const canvas = document.getElementById("stage");
const width = Number(root.dataset.width);
const height = Number(root.dataset.height);
const fps = Number(root.dataset.fps);

const loadAsset = (name) => fetch(`assets/${name}`).then((response) => response.arrayBuffer());

function waitForGpu(renderer) {
  const gl = renderer.getContext();
  renderer.setRenderTarget(null);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
}

async function setup() {
  const world = await createScene(THREE, { width, height, fps, loadAsset });
  const hud = createHud(document, world);
  const renderer = new THREE.WebGLRenderer({ canvas, ...rendererOptions(world.hints) });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const pipeline = createPostPipeline(THREE, renderer, world.scene, world.camera, world.hints, { width, height });
  await renderer.compileAsync(world.scene, world.camera);
  world.poseAt(0);
  hud.update(0);
  pipeline.render();
  waitForGpu(renderer);
  return { world, renderer, pipeline, hud };
}

let shownTime = null;

async function draw(stage, time) {
  if (time === shownTime) return;
  shownTime = null;
  stage.world.poseAt(time);
  stage.pipeline.render();
  stage.hud.update(time);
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
