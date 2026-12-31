import React, {useEffect, useMemo, useState} from 'react';
import {
  AbsoluteFill,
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
import {
  CAPTION,
  CAPTION_BASELINE,
  CAPTION_COLOR,
  CAPTION_SIZE,
  CAPTION_X,
  DURATION,
  FPS,
  HEIGHT,
  ROOM_BACKGROUND,
  WIDTH,
  createScene,
} from '../three/scene.js';
import {createPostPipeline, rendererOptions} from '../three/post.js';

type Scene = Awaited<ReturnType<typeof createScene>>;

const loadAsset = (name: string) =>
  fetch(staticFile(`demos/svg-in-3d/${name}`)).then((r) => r.arrayBuffer());

const Effects: React.FC<{world: Scene; width: number; height: number}> = ({world, width, height}) => {
  const {gl} = useThree();
  const pipeline = useMemo(
    () => createPostPipeline(THREE, gl, world.scene, world.camera, world.hints, {width, height}),
    [gl, world, width, height],
  );
  useEffect(() => () => pipeline.dispose(), [pipeline]);
  useFrame(() => {
    pipeline.render();
  }, 1);
  return null;
};

const SvgIn3d: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const [handle] = useState(() => delayRender('Building the svg-in-3d scene'));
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
    <AbsoluteFill style={{background: ROOM_BACKGROUND}}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={scene.camera}
        gl={glOptions}
        style={{position: 'absolute', left: 0, top: 0, background: 'transparent'}}
      >
        <Effects world={scene} width={width} height={height} />
      </ThreeCanvas>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{position: 'absolute', left: 0, top: 0, pointerEvents: 'none'}}
      >
        <text x={CAPTION_X} y={CAPTION_BASELINE} fontFamily="DM Sans" fontSize={CAPTION_SIZE} fill={CAPTION_COLOR}>
          {CAPTION}
        </text>
      </svg>
    </AbsoluteFill>
  );
};

const Root: React.FC = () => (
  <Composition id="svg-in-3d" component={SvgIn3d} durationInFrames={DURATION * FPS} fps={FPS} width={WIDTH} height={HEIGHT} />
);

registerRoot(Root);
