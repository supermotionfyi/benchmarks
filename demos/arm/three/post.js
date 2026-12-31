// Shared post-effects helper for the demo scenes. Both Remotion (through
// @remotion/three) and HyperFrames call this so the hints a scene returns are
// applied the same way in both tools: tone mapping, exposure, shadow maps,
// MSAA-capable renderer options, bloom, depth of field, planar floor reflection
// and shutter motion blur.
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {BokehPass} from 'three/addons/postprocessing/BokehPass.js';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

const TONE_MAPPINGS = {
  None: 'NoToneMapping',
  Linear: 'LinearToneMapping',
  Reinhard: 'ReinhardToneMapping',
  Cineon: 'CineonToneMapping',
  ACESFilmic: 'ACESFilmicToneMapping',
  Neutral: 'NeutralToneMapping',
  AgX: 'AgXToneMapping',
  Custom: 'CustomToneMapping',
};

export function rendererOptions(hints) {
  return {
    antialias: (hints.msaaSamples ?? 0) > 0,
    alpha: hints.transparentBackground ?? false,
    preserveDrawingBuffer: true,
  };
}

export function applyRendererHints(THREE, renderer, scene, hints) {
  const name = TONE_MAPPINGS[hints.toneMapping] ?? hints.toneMapping ?? 'NoToneMapping';
  renderer.toneMapping = THREE[name] ?? THREE.NoToneMapping;
  renderer.toneMappingExposure = hints.exposure ?? 1;
  if (hints.transparentBackground) {
    renderer.setClearColor(0x000000, 0);
  }
  renderer.shadowMap.enabled = hints.shadowMapSize != null;
  if (hints.shadowMapSize != null) {
    renderer.shadowMap.type = THREE.PCFShadowMap;
    if (scene) {
      scene.traverse((o) => {
        if (o.isLight && o.shadow) {
          o.shadow.mapSize.set(hints.shadowMapSize, hints.shadowMapSize);
          o.shadow.map?.dispose();
          o.shadow.map = null;
        }
      });
    }
  }
}

function makeFullScreenQuad(THREE, fragmentShader, blending) {
  const material = new THREE.ShaderMaterial({
    uniforms: {tSample: {value: null}, uWeight: {value: 1}},
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    transparent: blending !== THREE.NoBlending,
    blending,
  });
  if (blending === THREE.CustomBlending) {
    material.blendSrc = THREE.OneFactor;
    material.blendDst = THREE.OneFactor;
  }
  return new FullScreenQuad(material);
}

function createPlanarReflection(THREE, renderer, hints, width, height) {
  const cfg = hints.planarReflection;
  if (!cfg) return null;
  const scale = cfg.scale ?? 0.5;
  const w = Math.max(2, Math.floor(width * scale));
  const h = Math.max(2, Math.floor(height * scale));
  let targetW = w;
  let targetH = h;
  const target = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    depthBuffer: true,
    stencilBuffer: false,
  });
  target.texture.minFilter = THREE.LinearMipmapLinearFilter;
  target.texture.magFilter = THREE.LinearFilter;
  target.texture.generateMipmaps = true;
  const virtualCamera = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const normal = new THREE.Vector3(0, 1, 0);
  const point = new THREE.Vector3(0, cfg.planeY ?? 0, 0);
  const cameraWorldPosition = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4();
  const lookAtPosition = new THREE.Vector3();
  const view = new THREE.Vector3();
  const targetPoint = new THREE.Vector3();
  const oldColor = new THREE.Color();
  const reflectorPlane = new THREE.Plane();
  const clipPlane = new THREE.Vector4();
  const q = new THREE.Vector4();
  const bias = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0,
  );
  function render(scene, camera) {
    camera.updateMatrixWorld();
    const states = (cfg.hide ?? []).map((o) => o.visible);
    for (const o of cfg.hide ?? []) o.visible = false;
    const oldBackground = scene.background;
    scene.background = null;
    const oldTarget = renderer.getRenderTarget();
    const oldAutoClear = renderer.autoClear;
    renderer.getClearColor(oldColor);
    const oldAlpha = renderer.getClearAlpha();

    cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
    rotationMatrix.extractRotation(camera.matrixWorld);
    view.subVectors(point, cameraWorldPosition).reflect(normal).negate().add(point);
    lookAtPosition.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPosition);
    targetPoint.subVectors(point, lookAtPosition).reflect(normal).negate().add(point);
    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
    virtualCamera.lookAt(targetPoint);
    virtualCamera.near = camera.near;
    virtualCamera.far = camera.far;
    virtualCamera.updateMatrixWorld(true);
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);
    virtualCamera.projectionMatrixInverse.copy(virtualCamera.projectionMatrix).invert();

    textureMatrix.copy(bias);
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);
    reflectorPlane.setFromNormalAndCoplanarPoint(normal, point);
    reflectorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(reflectorPlane.normal.x, reflectorPlane.normal.y, reflectorPlane.normal.z, reflectorPlane.constant);
    const projection = virtualCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + projection.elements[8]) / projection.elements[0];
    q.y = (Math.sign(clipPlane.y) + projection.elements[9]) / projection.elements[5];
    q.z = -1.0;
    q.w = (1.0 + projection.elements[10]) / projection.elements[14];
    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    projection.elements[2] = clipPlane.x;
    projection.elements[6] = clipPlane.y;
    projection.elements[10] = clipPlane.z + 1.0 - 0.001;
    projection.elements[14] = clipPlane.w;
    virtualCamera.projectionMatrixInverse.copy(projection).invert();
    cfg.uniforms.uPlanarMatrix.value.copy(textureMatrix);
    cfg.uniforms.tPlanar.value = target.texture;
    cfg.uniforms.uPlanarStrength.value = cfg.strength ?? 0.85;

    renderer.setRenderTarget(target);
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, virtualCamera);

    renderer.setRenderTarget(oldTarget);
    renderer.setClearColor(oldColor, oldAlpha);
    renderer.autoClear = oldAutoClear;
    scene.background = oldBackground;
    (cfg.hide ?? []).forEach((o, i) => {
      o.visible = states[i];
    });
  }
  return {
    render,
    setSize(newWidth, newHeight) {
      targetW = Math.max(2, Math.floor(newWidth * scale));
      targetH = Math.max(2, Math.floor(newHeight * scale));
      target.setSize(targetW, targetH);
      if (cfg.uniforms.uPlanarResolution) cfg.uniforms.uPlanarResolution.value.set(targetW, targetH);
    },
    dispose() {
      target.dispose();
    },
  };
}


function createFramesBloom(THREE, width, height, bloom) {
  const strength = bloom.intensity ?? 0.4;
  const radius = bloom.radius ?? 0.45;
  const threshold = Math.max(0, bloom.threshold ?? 1.2);
  const FACTORS = [0.8, 0.6, 0.4, 0.2, 0.1];
  const quadMat = (fragmentShader, uniforms, blending) => {
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      transparent: blending !== THREE.NoBlending,
      blending,
    });
    if (blending === THREE.CustomBlending) {
      material.blendSrc = THREE.OneFactor;
      material.blendDst = THREE.OneFactor;
    }
    return new FullScreenQuad(material);
  };
  const noBlend = THREE.NoBlending;
  const brightQuad = quadMat(
    `
    uniform sampler2D tSource;
    uniform vec2 uSourceTexel;
    uniform float uThreshold;
    varying vec2 vUv;
    void main() {
      vec3 sum = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        vec2 o = vec2((i == 0 || i == 2) ? -0.5 : 0.5, (i < 2) ? -0.5 : 0.5);
        sum += texture2D(tSource, vUv + o * uSourceTexel).rgb;
      }
      vec3 c = sum * 0.25;
      float brightness = max(c.r, max(c.g, c.b));
      float knee = uThreshold * 0.5 + 1e-4;
      float soft = clamp(brightness - uThreshold + knee, 0.0, 2.0 * knee);
      soft = soft * soft / (4.0 * knee);
      float contribution = max(soft, brightness - uThreshold) / max(brightness, 1e-4);
      gl_FragColor = vec4(c * max(contribution, 0.0), 0.0);
    }
    `,
    {tSource: {value: null}, uSourceTexel: {value: new THREE.Vector2()}, uThreshold: {value: threshold}},
    noBlend,
  );
  const downQuad = quadMat(
    `
    uniform sampler2D tSource;
    uniform vec2 uSourceTexel;
    varying vec2 vUv;
    void main() {
      vec4 s = texture2D(tSource, vUv + vec2(-uSourceTexel.x, -uSourceTexel.y));
      s += texture2D(tSource, vUv + vec2(uSourceTexel.x, -uSourceTexel.y));
      s += texture2D(tSource, vUv + vec2(-uSourceTexel.x, uSourceTexel.y));
      s += texture2D(tSource, vUv + vec2(uSourceTexel.x, uSourceTexel.y));
      gl_FragColor = s * 0.25;
    }
    `,
    {tSource: {value: null}, uSourceTexel: {value: new THREE.Vector2()}},
    noBlend,
  );
  const upQuad = quadMat(
    `
    uniform sampler2D tFiner;
    uniform sampler2D tCoarse;
    uniform vec2 uCoarseTexel;
    uniform float uWeight;
    varying vec2 vUv;
    void main() {
      vec4 finer = texture2D(tFiner, vUv);
      vec2 du = vec2(uCoarseTexel.x, 0.0);
      vec2 dv = vec2(0.0, uCoarseTexel.y);
      vec3 sum = texture2D(tCoarse, vUv).rgb * 4.0;
      sum += (texture2D(tCoarse, vUv + du).rgb + texture2D(tCoarse, vUv - du).rgb
            + texture2D(tCoarse, vUv + dv).rgb + texture2D(tCoarse, vUv - dv).rgb) * 2.0;
      sum += texture2D(tCoarse, vUv + du + dv).rgb + texture2D(tCoarse, vUv - du + dv).rgb
           + texture2D(tCoarse, vUv + du - dv).rgb + texture2D(tCoarse, vUv - du - dv).rgb;
      gl_FragColor = vec4(finer.rgb + sum * (uWeight / 16.0), 0.0);
    }
    `,
    {
      tFiner: {value: null},
      tCoarse: {value: null},
      uCoarseTexel: {value: new THREE.Vector2()},
      uWeight: {value: 0},
    },
    noBlend,
  );
  const addQuad = quadMat(
    `
    uniform sampler2D tInput;
    uniform sampler2D tGlow;
    uniform float uStrength;
    varying vec2 vUv;
    void main() {
      vec4 base = texture2D(tInput, vUv);
      vec3 glow = texture2D(tGlow, vUv).rgb;
      gl_FragColor = vec4(base.rgb + glow * uStrength, base.a);
    }
    `,
    {tInput: {value: null}, tGlow: {value: null}, uStrength: {value: strength}},
    noBlend,
  );
  let targets = [];
  let ups = [];
  let levelSizes = [];
  let currentWidth = width;
  let currentHeight = height;
  const makeTarget = (w, h) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false,
  });
  const buildTargets = (w, h) => {
    for (const t of targets) t.dispose();
    for (const t of ups) t.dispose();
    targets = [];
    ups = [];
    levelSizes = [];
    let lw = Math.max(1, Math.floor(w / 2));
    let lh = Math.max(1, Math.floor(h / 2));
    for (let i = 0; i < 6; i++) {
      levelSizes.push([lw, lh]);
      targets.push(makeTarget(lw, lh));
      if (i < 5) ups.push(makeTarget(lw, lh));
      if (i < 5) {
        if (!(lw > 8 && lh > 8)) break;
        lw = Math.max(1, Math.floor(lw / 2));
        lh = Math.max(1, Math.floor(lh / 2));
      }
    }
  };
  buildTargets(width, height);
  const drawQuad = (renderer, quad, target, uniforms) => {
    for (const k of Object.keys(uniforms)) quad.material.uniforms[k].value = uniforms[k];
    renderer.setRenderTarget(target);
    renderer.autoClear = false;
    quad.render(renderer);
  };
  return {
    enabled: true,
    needsSwap: true,
    renderToScreen: false,
    setSize(w, h) {
      currentWidth = w;
      currentHeight = h;
      buildTargets(w, h);
    },
    render(renderer, writeBuffer, readBuffer) {
      const oldTarget = renderer.getRenderTarget();
      const oldAutoClear = renderer.autoClear;
      const levels = targets.length;
      const first = targets[0];
      // bright pass into level 0
      brightQuad.material.uniforms.tSource.value = readBuffer.texture;
      brightQuad.material.uniforms.uSourceTexel.value.set(1 / currentWidth, 1 / currentHeight);
      ensureClear(renderer, first);
      drawQuad(renderer, brightQuad, first, {});
      // downsample chain
      for (let k = 1; k < levels; k++) {
        const src = targets[k - 1];
        const dst = targets[k];
        downQuad.material.uniforms.tSource.value = src.texture;
        downQuad.material.uniforms.uSourceTexel.value.set(1 / levelSizes[k - 1][0], 1 / levelSizes[k - 1][1]);
        ensureClear(renderer, dst);
        drawQuad(renderer, downQuad, dst, {});
      }
      // upsample chain
      let glowTexture = targets[levels - 1].texture;
      let coarseSize = levelSizes[levels - 1];
      for (let k = levels - 2; k >= 0; k--) {
        const f = FACTORS[k];
        const weight = Math.max(0, f + (1.2 - 2 * f) * radius);
        upQuad.material.uniforms.tFiner.value = targets[k].texture;
        upQuad.material.uniforms.tCoarse.value = glowTexture;
        upQuad.material.uniforms.uCoarseTexel.value.set(1 / coarseSize[0], 1 / coarseSize[1]);
        upQuad.material.uniforms.uWeight.value = weight;
        const dst = ups[k];
        ensureClear(renderer, dst);
        renderer.setRenderTarget(dst);
        renderer.autoClear = false;
        upQuad.render(renderer);
        glowTexture = dst.texture;
        coarseSize = levelSizes[k];
      }
      // add glow to the HDR input into writeBuffer
      addQuad.material.uniforms.tInput.value = readBuffer.texture;
      addQuad.material.uniforms.tGlow.value = glowTexture;
      addQuad.material.uniforms.uStrength.value = strength;
      renderer.setRenderTarget(writeBuffer);
      renderer.autoClear = false;
      renderer.clear();
      addQuad.render(renderer);
      renderer.setRenderTarget(oldTarget);
      renderer.autoClear = oldAutoClear;
    },
    dispose() {
      for (const t of targets) t.dispose();
      for (const t of ups) t.dispose();
      brightQuad.dispose();
      downQuad.dispose();
      upQuad.dispose();
      addQuad.dispose();
    },
  };
  function ensureClear(renderer, target) {
    renderer.setRenderTarget(target);
    renderer.autoClear = true;
    renderer.clear();
  }
}

export function createPostPipeline(THREE, renderer, scene, camera, hints, opts = {}) {
  applyRendererHints(THREE, renderer, scene, hints);
  const width = opts.width ?? renderer.domElement?.width ?? 1920;
  const height = opts.height ?? renderer.domElement?.height ?? 1080;
  const bloom = hints.bloom ?? null;
  const dof = hints.depthOfField ?? null;
  const motion = hints.motionBlur ?? null;
  const reflection = createPlanarReflection(THREE, renderer, hints, width, height);
  if (!bloom && !dof && !motion) {
    return {
      render() {
        if (reflection) reflection.render(scene, camera);
        renderer.render(scene, camera);
      },
      setSize(w, h) {
        if (reflection) reflection.setSize(w, h);
      },
      dispose() {
        if (reflection) reflection.dispose();
      },
    };
  }
  const samples = hints.msaaSamples ?? 0;
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples,
  });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(1);
  composer.setSize(width, height);

  let pipelineWidth = width;
  let pipelineHeight = height;
  const wrapBokeh = (pass) => {
    const original = pass.render.bind(pass);
    pass.render = (r, writeBuffer, readBuffer) => {
      const oldBackground = scene.background;
      const hidden = [];
      scene.traverse((o) => {
        if ((o.isPoints || o.isLine) && o.visible) {
          o.visible = false;
          hidden.push(o);
        }
      });
      scene.background = null;
      original(r, writeBuffer, readBuffer);
      scene.background = oldBackground;
      for (const o of hidden) o.visible = true;
    };
    return pass;
  };
  const setBokehUniforms = (pass, d) => {
    const focus = Math.max(0.05, d.focus ?? 10.0);
    const blurPx = Math.max(0, (d.blur ?? 0) * pipelineHeight / 1080);
    const maxblur = Math.min(0.2, (2.5 * blurPx) / pipelineWidth);
    pass.uniforms.focus.value = focus;
    pass.uniforms.aperture.value = (0.2 * (pipelineWidth / pipelineHeight) * maxblur) / focus;
    pass.uniforms.maxblur.value = maxblur;
  };
  let motionTarget = null;
  let motionAccum = null;
  let motionDofTarget = null;
  let motionBokehPass = null;
  let accumQuad = null;
  let copyQuad = null;
  if (motion) {
    motionTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples,
    });
    motionAccum = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 0,
    });
    if (dof) {
      motionDofTarget = new THREE.WebGLRenderTarget(width, height, {
        type: THREE.HalfFloatType,
        samples: 0,
      });
      motionBokehPass = wrapBokeh(new BokehPass(scene, camera, {
        focus: dof.focus ?? 10.0,
        aperture: 0.00002,
        maxblur: 0.01,
      }));
      motionBokehPass.setSize(width, height);
    }
    accumQuad = makeFullScreenQuad(
      THREE,
      `
      uniform sampler2D tSample;
      uniform float uWeight;
      varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D(tSample, vUv) * uWeight;
      }
      `,
      THREE.CustomBlending,
    );
    copyQuad = makeFullScreenQuad(
      THREE,
      `
      uniform sampler2D tSample;
      varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D(tSample, vUv);
      }
      `,
      THREE.NoBlending,
    );
  }

  const clearColor = new THREE.Color();
  renderer.getClearColor(clearColor);
  const clearAlpha = renderer.getClearAlpha();

  const renderSceneTo = (target) => {
    renderer.setRenderTarget(target);
    renderer.autoClear = true;
    renderer.clear();
    renderer.render(scene, camera);
  };

  const firstPass = {
    enabled: true,
    needsSwap: false,
    renderToScreen: false,
    clear: true,
    setSize() {},
    render(r, writeBuffer, readBuffer) {
      const oldTarget = r.getRenderTarget();
      const oldAutoClear = r.autoClear;
      r.getClearColor(clearColor);
      const oldAlpha = r.getClearAlpha();
      const active = Boolean(motion && motion.active);
      if (!active) {
        if (reflection) reflection.render(scene, camera);
        renderSceneTo(readBuffer);
        r.setRenderTarget(oldTarget);
        r.autoClear = oldAutoClear;
        return;
      }
      const originalTime = motion.time;
      const count = Math.max(1, motion.samples ?? 3);
      const shutter = motion.shutter ?? 0.5;
      const fps = motion.fps ?? 60;
      r.autoClear = false;
      r.setRenderTarget(motionAccum);
      r.setClearColor(0x000000, 0);
      r.clear();
      for (let i = 0; i < count; i++) {
        const offset = (i + 0.5) / count - 0.5;
        motion.pose(originalTime + (offset * shutter) / fps);
        if (reflection) reflection.render(scene, camera);
        renderSceneTo(motionTarget);
        let sampleTexture = motionTarget.texture;
        if (motionBokehPass && hints.depthOfField) {
          setBokehUniforms(motionBokehPass, hints.depthOfField);
          motionBokehPass.renderToScreen = false;
          motionBokehPass.render(r, motionDofTarget, motionTarget);
          sampleTexture = motionDofTarget.texture;
        }
        r.setRenderTarget(motionAccum);
        r.autoClear = false;
        accumQuad.material.uniforms.tSample.value = sampleTexture;
        accumQuad.material.uniforms.uWeight.value = 1 / count;
        accumQuad.render(r);
      }
      motion.pose(originalTime);
      r.setRenderTarget(readBuffer);
      r.autoClear = false;
      r.clear();
      copyQuad.material.uniforms.tSample.value = motionAccum.texture;
      copyQuad.render(r);
      r.setRenderTarget(oldTarget);
      r.setClearColor(clearColor, oldAlpha);
      r.autoClear = oldAutoClear;
    },
    dispose() {},
  };
  composer.addPass(firstPass);

  let bokehPass = null;
  if (dof) {
    bokehPass = wrapBokeh(new BokehPass(scene, camera, {
      focus: dof.focus ?? 10.0,
      aperture: 0.00002,
      maxblur: 0.01,
    }));
    composer.addPass(bokehPass);
  }
  let bloomPass = null;
  if (bloom && (bloom.intensity ?? 0.4) > 0) {
    bloomPass = createFramesBloom(THREE, width, height, bloom);
    composer.addPass(bloomPass);
  }
  const outputPass = new OutputPass();
  composer.addPass(outputPass);
  const applyDepthOfField = () => {
    if (!bokehPass) return;
    const d = hints.depthOfField;
    if (!d) {
      bokehPass.enabled = false;
      return;
    }
    setBokehUniforms(bokehPass, d);
    bokehPass.enabled = !(motion && motion.active && motionBokehPass);
  };
  return {
    render() {
      applyDepthOfField();
      composer.render();
    },
    setSize(w, h) {
      pipelineWidth = w;
      pipelineHeight = h;
      composer.setSize(w, h);
      if (motionTarget) motionTarget.setSize(w, h);
      if (motionAccum) motionAccum.setSize(w, h);
      if (motionDofTarget) motionDofTarget.setSize(w, h);
      if (reflection) reflection.setSize(w, h);
    },
    dispose() {
      composer.dispose();
      if (reflection) reflection.dispose();
      if (bokehPass) bokehPass.dispose();
      if (motionBokehPass) motionBokehPass.dispose();
      if (bloomPass) bloomPass.dispose();
      outputPass.dispose();
      if (motionTarget) motionTarget.dispose();
      if (motionAccum) motionAccum.dispose();
      if (motionDofTarget) motionDofTarget.dispose();
      if (accumQuad) accumQuad.dispose();
      if (copyQuad) copyQuad.dispose();
    },
  };
}