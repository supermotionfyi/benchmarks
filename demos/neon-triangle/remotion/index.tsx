import React, {useEffect, useMemo, useState} from 'react';
import {
  Composition,
  cancelRender,
  continueRender,
  delayRender,
  registerRoot,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {createScene, DURATION, FPS, HEIGHT, WIDTH} from '../three/scene.js';
import {createPostPipeline, rendererOptions} from '../three/post.js';

type Scene = Awaited<ReturnType<typeof createScene>>;

// The demo's assets, served from public/demos/neon-triangle by demos.sh.
const loadAsset = (name: string) => fetch(staticFile(`demos/neon-triangle/${name}`)).then((r) => r.arrayBuffer());

const Effects: React.FC<{hints: Scene['hints']; width: number; height: number}> = ({hints, width, height}) => {
  const {gl, scene: root, camera} = useThree();
  const pipeline = useMemo(
    () => createPostPipeline(THREE, gl, root as THREE.Scene, camera as THREE.Camera, hints, {width, height}),
    [gl, root, camera, hints, width, height],
  );
  useEffect(() => () => pipeline.dispose(), [pipeline]);
  useFrame(() => {
    pipeline.render();
  }, 1);
  return null;
};

const NeonTriangle: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const [handle] = useState(() => delayRender('Building the neon-triangle scene'));
  const [scene, setScene] = useState<Scene | null>(null);

  useEffect(() => {
    let alive = true;
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        continueRender(handle);
      }
    };
    createScene(THREE, {width, height, fps, loadAsset})
      .then((s) => {
        if (!alive) {
          s.dispose();
          finish();
          return;
        }
        setScene(s);
        finish();
      })
      .catch((err) => cancelRender(err));
    return () => {
      alive = false;
      finish();
    };
  }, [handle, width, height, fps]);
  const glOptions = useMemo(() => (scene ? rendererOptions(scene.hints) : {}), [scene]);

  if (!scene) {
    return null;
  }
  scene.poseAt(frame / fps);
  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={scene.camera}
      gl={glOptions}
      style={{backgroundColor: scene.hints.background ?? '#000000'}}
    >
      <primitive object={scene.scene} />
      <Effects hints={scene.hints} width={width} height={height} />
    </ThreeCanvas>
  );
};

const Root: React.FC = () => (
  <Composition id="neon-triangle" component={NeonTriangle} durationInFrames={DURATION * FPS} fps={FPS} width={WIDTH} height={HEIGHT} />
);

registerRoot(Root);
