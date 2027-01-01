import { Text, View, mount } from "nsh";
import {
  AbsoluteFill,
  Composition,
  Video,
  loadFontFile,
  textFit,
  useCurrentFrame,
  useMeasureText,
  useVideoConfig,
} from "supermotion";

const FPS = 24;
const WIDTH = 1920;
const HEIGHT = 1080;
const CLIP_SECONDS = 300;

const FRAME_PADDING = 40;
const FRAME_WIDTH = 640;
const FRAME_HEIGHT = 1000;
const CHAPTERS_START_X = FRAME_WIDTH * 2 + FRAME_PADDING * 3;
const CHAPTERS_START_Y = 145;
const CHAPTER_HEIGHT = 60;
const CHAPTER_WIDTH = 490;
const CHAPTER_PADDING = 15;
const CHAPTER_TEXT_PADDING = 10;
const CHAPTER_FONT_SIZE = 26;
const CHAPTER_FONT_WEIGHT = 400;
const CHAPTER_SPRING = { mass: 0.45, stiffness: 130, damping: 20 };
const CHAPTER_TWEEN_SECONDS = 1.0;
const SCALED_VIDEO_WIDTH = 1920;
const SCALED_VIDEO_HEIGHT = 1080;

type Chapter = { title: string; start: string; startSeconds: number };

function parseDurationToSeconds(time: string): number {
  const parts = time.split(":").map((part) => Number(part));
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  throw new Error(`Invalid time format string, expected either HH:MM:SS or MM:SS, got ${time}`);
}

function chapter(title: string, start: string): Chapter {
  return { title, start, startSeconds: parseDurationToSeconds(start) };
}

const CHAPTERS: Chapter[] = [
  chapter("Introduction to Lunch Bites Podcast", "00:00"),
  chapter("Tech Sponsorships and Streaming Quality", "01:51"),
  chapter("Flexing in LA: The Casa Bonita Experience", "02:33"),
  chapter("Viral Moments: The Post-It Note Debate", "03:00"),
  chapter("Zuckerberg's Rebranding and Tech Culture", "04:51"),
  chapter("The Intersection of Geek Culture and Popularity", "14:55"),
  chapter("Psychedelic Fantasy Baseball and AI", "16:48"),
  chapter("The Rise of Meme Coins", "17:52"),
  chapter("Trump Coin and the Crypto Circus", "19:13"),
  chapter("Fart Coin: The AI Millionaire", "21:50"),
  chapter("OpenAI and the Future of AI Models", "25:46"),
  chapter("Influencers and the Coding Landscape", "30:10"),
];

function chapterY(index: number): number {
  return CHAPTERS_START_Y + index * (CHAPTER_HEIGHT + CHAPTER_PADDING);
}

function activeChapterIndex(seconds: number): number {
  for (let i = 0; i < CHAPTERS.length - 1; i++) {
    if (seconds >= CHAPTERS[i].startSeconds && seconds < CHAPTERS[i + 1].startSeconds) return i;
  }
  return CHAPTERS.length - 1;
}

function fframesSpring(seconds: number, config: { mass: number; stiffness: number; damping: number }): number {
  const zeta = config.damping / (2 * Math.sqrt(config.stiffness * config.mass));
  const w0 = Math.sqrt(config.stiffness / config.mass);
  let progress: number;
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    progress = Math.exp(-seconds * zeta * w0) * (Math.cos(wd * seconds) + ((zeta * w0) / wd) * Math.sin(wd * seconds));
  } else {
    progress = (1 + w0 * seconds) * Math.exp(-seconds * w0);
  }
  return 1 - progress;
}

function highlightOffsetSeconds(seconds: number): number {
  let index = 0;
  for (let i = 0; i < CHAPTERS.length; i++) {
    if (seconds >= CHAPTERS[i].startSeconds) index = i;
  }
  const from = index === 0 ? 0 : chapterY(index - 1) - CHAPTERS_START_Y;
  const to = chapterY(index) - CHAPTERS_START_Y;
  const local = Math.min(Math.max(0, seconds - CHAPTERS[index].startSeconds), CHAPTER_TWEEN_SECONDS);
  return from + (to - from) * fframesSpring(local, CHAPTER_SPRING);
}

function SpeakerFrame(props: { x: number; videoLeft: number; src: string }) {
  return (
    <>
      <View
        style={{
          position: "absolute",
          left: props.x,
          top: FRAME_PADDING,
          width: FRAME_WIDTH,
          height: FRAME_HEIGHT,
          overflow: "hidden",
        }}
      >
        <Video
          src={props.src}
          trimEnd={CLIP_SECONDS}
          resizeMode="fill"
          style={{
            position: "absolute",
            left: props.videoLeft,
            top: 0,
            width: SCALED_VIDEO_WIDTH,
            height: SCALED_VIDEO_HEIGHT,
          }}
        />
      </View>
      <View
        style={{
          position: "absolute",
          left: props.x - 5,
          top: FRAME_PADDING - 5,
          width: FRAME_WIDTH + 10,
          height: FRAME_HEIGHT + 10,
          borderWidth: 5,
          borderColor: "#000000",
        }}
      />
    </>
  );
}

function ChapterBox(props: { index: number }) {
  return (
    <View
      style={{
        position: "absolute",
        left: CHAPTERS_START_X,
        top: chapterY(props.index),
        width: CHAPTER_WIDTH,
        height: CHAPTER_HEIGHT,
        backgroundColor: "#404040",
        borderRadius: 5,
      }}
    />
  );
}

function ChapterLabel(props: { index: number; chapter: Chapter; family: () => string; active: () => boolean }) {
  const font = { fontFamily: props.family(), fontSize: CHAPTER_FONT_SIZE, fontWeight: CHAPTER_FONT_WEIGHT };
  const separator = useMeasureText({ ...font, text: "  " });
  const prefix = useMeasureText({ ...font, text: props.chapter.start });
  const fitted = textFit(
    props.chapter.title,
    CHAPTER_WIDTH - CHAPTER_TEXT_PADDING * 2 - prefix().width - separator().width,
    font,
    "ellipsis",
  );
  return (
    <>
      <Text
        style={{
          position: "absolute",
          left: CHAPTERS_START_X + CHAPTER_TEXT_PADDING,
          top: chapterY(props.index) + 5,
          height: CHAPTER_HEIGHT,
          lineHeight: CHAPTER_HEIGHT,
          ...font,
          numberOfLines: 1,
          color: props.active() ? "#000000" : "#ffffff",
        }}
      >
        {props.chapter.start + "  " + fitted().text}
      </Text>
    </>
  );
}

function TeejPodcast() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sofia = loadFontFile("assets/SofiaSansSemiCondensed-VariableFont_wght.ttf");
  const mono = loadFontFile("assets/JetBrainsMono-Regular.ttf");
  const seconds = () => Math.floor(frame() / fps);
  const active = () => activeChapterIndex(seconds());
  const offset = () => highlightOffsetSeconds(frame() / fps);

  return (
    <AbsoluteFill style={{ backgroundColor: "#1A191B" }}>
      <SpeakerFrame x={FRAME_PADDING} videoLeft={-600} src="assets/left.mp4" />
      <SpeakerFrame x={FRAME_WIDTH + FRAME_PADDING * 2} videoLeft={8 - (FRAME_WIDTH + FRAME_PADDING * 2)} src="assets/right.mp4" />

      <Text
        style={{
          position: "absolute",
          left: 1400,
          top: 40,
          fontFamily: mono(),
          fontSize: 75,
          color: "#ffffff",
          numberOfLines: 1,
        }}
      >
        2D: Rust
      </Text>

      {CHAPTERS.map((item, index) => (
        <ChapterBox key={index} index={index} />
      ))}

      <View
        style={{
          position: "absolute",
          left: CHAPTERS_START_X,
          top: CHAPTERS_START_Y + offset(),
          width: CHAPTER_WIDTH,
          height: CHAPTER_HEIGHT,
          backgroundColor: "#ff6900",
          borderRadius: 5,
        }}
      />

      {CHAPTERS.map((item, index) => (
        <ChapterLabel key={index} index={index} chapter={item} family={sofia} active={() => active() === index} />
      ))}
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition id="teej-podcast" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={CLIP_SECONDS * FPS} component={TeejPodcast} />
));
