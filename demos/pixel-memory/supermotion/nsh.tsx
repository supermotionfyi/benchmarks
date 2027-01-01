import { mount } from "nsh";
import { AbsoluteFill, Audio, Composition, Easing, RuntimeShader, Sequence, useCurrentFrame } from "supermotion";
import { BOKEH_COUNT, bokehPositions, bokehSksl, generateBokeh } from "./bokeh";
import { FPS, HEART_MORPH_AT_SECONDS, HEART_MORPH_SECONDS, HEIGHT, MUSIC_FROM_SECONDS, SONG, SONG_SECONDS, TOTAL_FRAMES, WIDTH, buildPlan, createRng, type ScenePlan } from "./plan";
import { FinalScene, FibonacciScene, ParallaxScene, PolaroidScene, SinglePhotoScene, SpiralHeapScene, StartScene, VideoScene } from "./scenes";

const PLAN = buildPlan();
const BOKEH = generateBokeh(createRng(48), BOKEH_COUNT);
const BOKEH_SKSL = bokehSksl(BOKEH);
const HEART_EASE = Easing.bezier(0.42, 0, 0.58, 1);

function sceneContent(scene: ScenePlan) {
  switch (scene.kind) {
    case "start":
      return <StartScene plan={scene} />;
    case "single":
      return <SinglePhotoScene plan={scene} />;
    case "fibonacci":
      return <FibonacciScene plan={scene} />;
    case "polaroid":
      return <PolaroidScene plan={scene} />;
    case "spiralHeap":
      return <SpiralHeapScene plan={scene} />;
    case "parallax":
      return <ParallaxScene plan={scene} />;
    case "video":
      return <VideoScene plan={scene} />;
    case "final":
      return <FinalScene plan={scene} />;
  }
}

function PixelMemory() {
  const frame = useCurrentFrame();
  const seconds = () => frame() / FPS;
  const heart = () => HEART_EASE(Math.min(Math.max((seconds() - HEART_MORPH_AT_SECONDS) / HEART_MORPH_SECONDS, 0), 1));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <RuntimeShader source={BOKEH_SKSL} width={WIDTH} height={HEIGHT} uniforms={() => ({ uPos: bokehPositions(BOKEH, seconds(), heart()) })} />
      {PLAN.map((scene, index) => (
        <Sequence key={index} from={scene.start} durationInFrames={scene.end - scene.start}>
          {sceneContent(scene)}
        </Sequence>
      ))}
      <Audio src={`assets/media/${SONG}`} from={MUSIC_FROM_SECONDS * FPS} trimEnd={SONG_SECONDS - MUSIC_FROM_SECONDS} />
    </AbsoluteFill>
  );
}

mount(() => <Composition id="pixel-memory" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={TOTAL_FRAMES} component={PixelMemory} />);
