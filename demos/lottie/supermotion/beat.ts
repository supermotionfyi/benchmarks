export const FPS = 60;
export const BEAT = 0.5;
export const HOOK = 0;
export const GRID = 8;
export const CODE = 16;
export const ZOOM = 24;
export const OUTRO = 28;
export const END = 36;

export const WORD_NOW = 1.0;
export const WORD_PLAYS = 1.1;
export const LETTERS = 2.0;
export const LETTER_STEP = 0.06;

export const TILE_POP = GRID + 0.5;
export const TILE_STEP = 0.25;

export const TYPE_START = CODE + 0.5;
export const CHARS_PER_BEAT = 30.0;
export const CAPTION = CODE + 4.0;

export const FEATURE_CHARS_PER_BEAT = 16.0;

export const Token = {
  Plain: "plain",
  Punct: "punct",
  Method: "method",
  Str: "str",
  Type: "type",
  Key: "key",
} as const;

export type Token = (typeof Token)[keyof typeof Token];

export const CODE_LINES: readonly (readonly (readonly [string, Token])[])[] = [
  [
    ["frame", Token.Plain],
    [".", Token.Punct],
    ["play_lottie", Token.Method],
    ["(", Token.Punct],
    ["ctx", Token.Plain],
    [", ", Token.Punct],
    ['"tiger.json"', Token.Str],
    [",", Token.Punct],
  ],
  [
    ["    ", Token.Plain],
    ["LottieOptions", Token.Type],
    [" {", Token.Punct],
  ],
  [
    ["        ", Token.Plain],
    ["looping", Token.Plain],
    [": ", Token.Punct],
    ["true", Token.Key],
    [",", Token.Punct],
  ],
  [
    ["        ", Token.Plain],
    ["..", Token.Punct],
    ["Default", Token.Type],
    ["::", Token.Punct],
    ["default", Token.Method],
    ["()", Token.Punct],
  ],
  [
    ["    ", Token.Plain],
    ["}", Token.Punct],
  ],
];

export const FEATURE_LINE = 'features = ["lottie"]';

export const TILE_FILES = [
  "fire.json",
  "rocket.json",
  "unicorn.json",
  "earth.json",
  "cool.json",
  "mind_blown.json",
  "switch.json",
  "rainbow.json",
  "cat.json",
  "watermelon.json",
  "popcorn.json",
  "clapper.json",
] as const;

export const PREFIXES = ["", "L", "LO", "LOT", "LOTT", "LOTTI", "LOTTIE"] as const;
