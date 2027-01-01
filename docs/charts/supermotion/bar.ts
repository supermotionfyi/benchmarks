export const BLEED = 16;

export const BAR = `
uniform float2 uBar;
uniform float uFull;
uniform float uTime;
uniform float uFlow;
uniform float uHeat;
uniform float uFlare;
uniform float uHit;
uniform float uSeed;
uniform float uPaper;
uniform float uStart;
uniform float uFlat;
const float3 DEEP = float3(91., 43., 208.) / 255.;
const float3 VIOLET = float3(.545, .361, .965);
const float3 HOT = float3(.871, .8, 1.);

float hash(float n) { return fract(sin(n * 91.345 + uSeed * 7.13) * 47453.55); }
float shuffle(float x) { return mod((34. * x + 1.) * x, 289.); }
float hash2(float2 q) { return shuffle(shuffle(mod(q.x + 289., 289.)) + mod(q.y + 289., 289.)) / 289.; }
float noise(float2 q) {
  float2 i = floor(q), f = q - i;
  f *= f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + float2(1, 0)), f.x), mix(hash2(i + float2(0, 1)), hash2(i + 1.), f.x), f.y);
}
float lift(float e, float i) { return 1. - (1. - e) * (1. - clamp(i, 0., 1.)); }
float streaks(float2 q, float rows, float pace, float span) {
  float y = q.y * rows, row = floor(y), s = hash(row + rows);
  float x = fract((q.x - uFlow * pace * (.7 + .9 * s)) / (span * (.7 + s)) + s * 9.7), v = abs(fract(y) * 2. - 1.);
  return pow(x, 7.) * smoothstep(1., .97, x) * (1. - v * v) * step(.25, hash(row * 3.1 + rows));
}
float spark(float2 p, float born, float2 from, float2 speed, float life) {
  float t = uTime - born;
  if (t < 0. || t > life) return 0.;
  float u = t / life;
  float2 at = from + speed * t + float2(0., 190. * t * t), pace = speed + float2(0., 380. * t);
  float2 along = normalize(pace), to = p - at;
  float back = clamp(-dot(to, along), 0., 4.5 * (1. - u) + .5);
  return smoothstep(1.15 - .5 * u, .25, length(to + along * back)) * (1. - back / 6.) * (1. - u * u);
}

vec4 main(float2 at) {
  float W = uBar.x, H = uBar.y;
  float2 p = at - ${BLEED}.;
  if (W < .05) return vec4(0.);
  float ahead = W - p.x;
  float2 corner = abs(p - uBar * .5) - uBar * .5;
  float radius = p.x > W * .5 ? min(min(4., H * .25), W * .5) : 0.;
  float edge = length(max(corner + radius, 0.)) + min(max(corner.x, corner.y) + radius, 0.) - radius;
  float cover = clamp(.5 - edge * 2., 0., 1.);

  float v = p.y / H, u = clamp(p.x / max(uFull, 1.), 0., 1.), rim = abs(v * 2. - 1.);
  float reach = min(14. + H * 1.2, W * .55 + 1.), tip = exp(-ahead * 2.2 / reach), drive = .35 + .65 * u;
  float slow = noise(float2((p.x - uFlow) / (70. + H * 2.2), v * 2.2 + uSeed * 9.));
  float fine = noise(float2((p.x - uFlow * 1.6) / (110. + H * 2.4), v * 3.4 + slow * 1.3));
  float silk = pow(1. - abs(2. * fine - 1.), 14.) + .5 * pow(1. - abs(2. * slow - 1.), 22.);
  float rows = max(3., floor(H / 3.2)), span = min(280., uFull * 1.3 + 50.);
  float line = streaks(float2(p.x, v), rows, 2.8, span) + .7 * streaks(float2(p.x, v + .37), floor(rows * .5) + 1., 4.3, span * 1.6);
  float e = .06 + .27 * smoothstep(0., .9, u) + (slow * .6 + fine * .4 - .5) * .3;
  e = lift(e, (silk * .36 + line * .85) * drive * (.85 + .6 * uHeat));
  e -= .14 * rim * rim * rim;
  e = lift(e, tip * (.5 + .35 * uFlare));
  e = lift(e, exp(-(ahead + rim * rim * reach * .12) / (reach * .17)) * mix(.9, .45, uPaper) + tip * tip * uFlare * .8);
  float3 c = e < .42 ? mix(DEEP * (1. + min(e, 0.) * 1.6), VIOLET, max(e, 0.) / .42) : e < .8 ? mix(VIOLET, HOT, (e - .42) / .38) : mix(HOT, float3(1.), (e - .8) / .2);
  c = mix(c, mix(c, VIOLET, .8), smoothstep(min(6., reach * .5), 1., ahead) * uPaper);

  if (uFlat > .5 && cover >= 1.) return vec4(DEEP, 1.);

  float away = max(edge, 0.), past = length(float2(max(-ahead, 0.) + max(ahead, 0.) * .4, max(corner.y, 0.)));
  float glow = (.3 + .25 * uHeat + .35 * uFlare) * exp(-past / (2.2 + H * .07)) * smoothstep(${BLEED - 2}., 4., away) * smoothstep(-10., 0., p.x);
  float hot = 0.;
  for (int i = 0; i < 26; i++) {
    float n = float(i), born = uStart + (uHit - uStart) * (n + hash(n)) / 26.;
    float x = uFull * (born - uStart) / (uHit - uStart);
    float up = hash(n + 40.) < .5 ? -1. : 1.;
    hot += spark(p, born, float2(x, up < 0. ? 0. : H), float2(-20. - 90. * hash(n + 80.), up * (26. + 46. * hash(n + 120.)) - 20.), .2 + .22 * hash(n + 160.));
  }
  for (int i = 0; i < 12; i++) {
    float n = float(i) + 200., up = hash(n) < .5 ? -1. : 1.;
    hot += spark(p, uHit, float2(uFull - 1., up < 0. ? 0. : H), float2(60. * hash(n + 40.) - 38., up * (30. + 60. * hash(n + 80.)) - 24.), .26 + .26 * hash(n + 120.));
  }
  hot = clamp(hot, 0., 1.);
  float outside = clamp(glow * .7 + hot, 0., 1.);
  float3 halo = mix(VIOLET, mix(HOT, VIOLET, uPaper), hot) * outside;
  return vec4(c * cover + halo * (1. - cover), cover + outside * (1. - cover));
}
`;
