import React, {useEffect, useMemo, useState} from 'react';
import {
  AbsoluteFill,
  Audio,
  Composition,
  Sequence,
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
  DURATION_FRAMES,
  FPS,
  HEIGHT,
  INK,
  ORANGE,
  WIDTH,
  createScene,
  hudAt,
  sounds,
} from '../three/scene.js';
import {createPostPipeline, rendererOptions} from '../three/post.js';

type Scene = Awaited<ReturnType<typeof createScene>>;

const pre = {whiteSpace: 'pre' as const};

const loadAsset = (name: string) =>
  fetch(staticFile(`demos/arm/${name}`)).then((r) => r.arrayBuffer());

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

const Arm: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height, fps, durationInFrames} = useVideoConfig();
  const [handle] = useState(() => delayRender('Building the arm scene'));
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
  const t = frame / fps;
  scene.poseAt(t);
  const hud = hudAt(t, scene.camera, width, height);
  const marker = hud.marker;
  return (
    <AbsoluteFill style={{backgroundColor: '#000000'}}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={scene.camera}
        gl={glOptions}
        style={{position: 'absolute', left: 0, top: 0, background: '#000000'}}
      >
        <Effects world={scene} width={width} height={height} />
      </ThreeCanvas>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{position: 'absolute', left: 0, top: 0, pointerEvents: 'none', whiteSpace: 'pre'}}
      >
        {marker ? (
          <g opacity={marker.opacity} fontFamily="IBM Plex Mono" fill={ORANGE}>
            <path d={marker.path} fill="none" stroke={ORANGE} strokeWidth={2.5} />
            <text x={marker.labelX} y={marker.labelY} fontWeight={600} fontSize={15} letterSpacing={2} style={pre}>
              {marker.label}
            </text>
            <text x={marker.awayX} y={marker.awayY} fontWeight={400} fontSize={13} letterSpacing={1.5} style={pre}>
              {marker.away}
            </text>
          </g>
        ) : null}
        <g opacity={hud.uiOpacity} fontFamily="IBM Plex Mono" fontWeight={600} fontSize={14} letterSpacing={3} fill={INK}>
          <text x={96} y={100} style={pre}>OD-ARM 7.2</text>
          <text x={96} y={122} opacity={0.5} style={pre}>LAB 3  /  CELL R-07</text>
          <text x={1824} y={100} textAnchor="end" style={pre}>{hud.placedText}</text>
          <text x={1824} y={122} textAnchor="end" opacity={0.5} style={pre}>PIECES IN PLACE</text>
          <g fontWeight={400} fontSize={15} letterSpacing={1.5}>
            {hud.logLines.map((line, i) => (
              <text key={i} x={96} y={line.y} fill={line.color} opacity={line.fade} style={pre}>
                {line.content}
              </text>
            ))}
          </g>
        </g>
        <g opacity={hud.captionOpacity} fontFamily="IBM Plex Mono" fill={INK}>
          <rect x={938} y={968} width={44} height={2} fill={ORANGE} />
          <text x={960} y={1004} textAnchor="middle" fontWeight={400} fontSize={13} letterSpacing={6} opacity={0.6} style={pre}>
            BUILT WITH FFRAMES-3D
          </text>
        </g>
        <rect x={0} y={0} width={width} height={height} fill="#000000" opacity={hud.blackOpacity} />
      </svg>
      {sounds.map((s, i) => {
        const from = Math.round(s.t * fps);
        if (from >= durationInFrames) return null;
        return (
          <Sequence key={i} from={from} durationInFrames={durationInFrames - from}>
            <Audio
              src={staticFile(`demos/arm/${s.name}`)}
              volume={(f) => {
                const x = s.fadeIn > 0 ? Math.min(1, f / (s.fadeIn * fps)) : 1;
                return s.gain * Math.sin((x * Math.PI) / 2);
              }}
            />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

const Root: React.FC = () => (
  <Composition id="arm" component={Arm} durationInFrames={DURATION_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
);

registerRoot(Root);