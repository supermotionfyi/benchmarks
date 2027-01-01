export const CONTOUR_SKSL = `
uniform float3 iResolution;
uniform float iTime;
uniform float2 uWell;
uniform float uDepth;
uniform float uDensity;
uniform float uBright;
uniform float4 uInk;
uniform float4 uHot;

float hash(float2 p) {
    float3 p3 = fract(float3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
float noise(float2 p) {
    float2 i = floor(p); float2 f = fract(p);
    float2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + float2(1, 0)), u.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), u.x), u.y);
}
float fbm(float2 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.02 + float2(11.0, 7.0); a *= 0.5; }
    return v;
}
float height(float2 p, float t) {
    float2 w = uWell * float2(iResolution.x / iResolution.y, 1.0);
    float2 d = p - w;
    float r2 = dot(d, d);
    float well = -uDepth / (1.0 + r2 * 18.0);
    float swirl = atan(d.y, d.x);
    return fbm(p * 1.4 + float2(t * 0.02, -t * 0.015)) * 0.55 + well + 0.02 * sin(swirl * 3.0 + r2 * 20.0 - t);
}
half4 main(float2 coord) {
    float2 p = coord / iResolution.y;
    float t = iTime;
    float e = 1.0 / iResolution.y;
    float h = height(p, t);
    float hx = height(p + float2(e, 0.0), t);
    float hy = height(p + float2(0.0, e), t);
    float grad = length(float2(hx - h, hy - h)) * uDensity + 1e-5;
    float f = abs(fract(h * uDensity) - 0.5);
    float line = 1.0 - smoothstep(0.6, 1.6, f / grad);
    float major = abs(fract(h * uDensity / 5.0) - 0.5);
    float lineMajor = 1.0 - smoothstep(0.6, 2.2, major / (grad / 5.0));
    float2 w = uWell * float2(iResolution.x / iResolution.y, 1.0);
    float hot = exp(-dot(p - w, p - w) * 9.0);
    float3 col = mix(uInk.rgb, uHot.rgb, clamp(hot * 1.6, 0.0, 1.0));
    float a = clamp((line * 0.45 + lineMajor * 0.55) * uBright * (0.35 + hot * 1.4), 0.0, 1.0);
    float3 glow = uHot.rgb * hot * 0.18 * uBright;
    float3 c = col * a + glow;
    return half4(half3(c), clamp(a + hot * 0.18 * uBright, 0.0, 1.0));
}
`;

export const DEVELOP_SKSL = `
uniform float3 iResolution;
uniform shader iChannel0;
uniform float2 uImg;
uniform float uProgress;
uniform float uReveal;
uniform float4 uInk;
uniform float4 uHot;

half4 main(float2 coord) {
    float2 src = coord / iResolution.xy * uImg;
    float4 c = float4(iChannel0.eval(src));
    float lum = dot(c.rgb, float3(0.299, 0.587, 0.114));
    float2 px = floor(coord / 3.0);
    float ign = fract(52.9829189 * fract(0.06711056 * px.x + 0.00583715 * px.y));
    float d = lum > ign ? 1.0 : 0.0;
    float3 duo = mix(uInk.rgb, uHot.rgb, d);
    float x = coord.x / iResolution.x;
    float edge = smoothstep(uProgress - 0.002, uProgress + 0.002, x);
    float3 col = mix(c.rgb, duo, edge);
    float scan = exp(-abs(x - uProgress) * iResolution.x * 0.15);
    col += uHot.rgb * scan * 1.2;
    float appear = step(ign, uReveal);
    float a = appear;
    return half4(half3(col * a), a);
}
`;

export const GRAIN_SKSL = `
uniform float3 iResolution;
uniform float iTime;
uniform float uGrain;
uniform float uVignette;

float hash(float2 p) {
    p = fract(p * float2(443.897, 441.423));
    p += dot(p, p.yx + 19.19);
    return fract((p.x + p.y) * p.x);
}

half4 main(float2 coord) {
    float2 uv = coord / iResolution.xy;
    float t = floor(iTime * 30.0);
    float n = hash(floor(coord / 1.5) + float2(t * 17.13, t * 3.71)) - 0.5;
    float g = n * uGrain;
    float v = smoothstep(0.45, 1.25, length((uv - 0.5) * float2(1.0, 0.8)) * 1.6) * uVignette;
    float3 col = g > 0.0 ? float3(1.0) : float3(0.0);
    float a = abs(g);
    float outA = a + v * (1.0 - a);
    float3 outC = col * a;
    return half4(half3(outC), outA);
}
`;

export const GRID_SKSL = `
uniform float3 iResolution;
uniform float iTime;
uniform float uSpeed;
uniform float uHorizon;
uniform float uBright;
uniform float4 uInk;
uniform float4 uHot;

half4 main(float2 coord) {
    float2 uv = coord / iResolution.xy;
    float y = uv.y - uHorizon;
    float3 col = float3(0.0);
    float a = 0.0;
    if (y > 0.002) {
        float z = 0.35 / y;
        float x = (uv.x - 0.5) * z * (iResolution.x / iResolution.y) * 2.2;
        float zz = z * 2.0 + iTime * uSpeed;
        float fx = abs(fract(x) - 0.5);
        float fz = abs(fract(zz) - 0.5);
        float wx = 0.012 * z + 0.004;
        float wz = 0.02 * z * z + 0.01;
        float lx = 1.0 - smoothstep(0.0, wx * 1.5, fx - 0.0);
        float lz = 1.0 - smoothstep(0.0, wz, fz);
        float l = max(lx, lz) * exp(-z * 0.12);
        float fade = smoothstep(0.0, 0.15, y);
        col = mix(uHot.rgb, uInk.rgb, smoothstep(0.0, 0.5, y)) * l * fade;
        a = l * fade;
    }
    float hz = exp(-abs(y) * 60.0) * 0.8 + exp(-abs(y) * 8.0) * 0.18;
    col += uHot.rgb * hz;
    a = clamp(a + hz, 0.0, 1.0);
    return half4(half3(col * uBright), a * uBright);
}
`;

export const KEY_SKSL = `
uniform float3 iResolution;
uniform shader iChannel0;
uniform float2 uImg;
uniform float uHalftone;
uniform float uCell;
uniform float4 uInk;
uniform float4 uPaper;
uniform float uAlpha;

float4 sampleKeyed(float2 coord) {
    float2 src = coord / iResolution.xy * uImg;
    float4 c = float4(iChannel0.eval(src));
    float key = c.g - max(c.r, c.b);
    float a = 1.0 - smoothstep(0.06, 0.2, key);
    float3 rgb = c.rgb;
    rgb.g = min(rgb.g, max(rgb.r, rgb.b) * 1.02);
    return float4(rgb, a);
}
half4 main(float2 coord) {
    float4 k = sampleKeyed(coord);
    float2 rc = float2(coord.x * 0.866 - coord.y * 0.5, coord.x * 0.5 + coord.y * 0.866);
    float2 cell = floor(rc / uCell);
    float2 ctr = (cell + 0.5) * uCell;
    float2 ctrScreen = float2(ctr.x * 0.866 + ctr.y * 0.5, -ctr.x * 0.5 + ctr.y * 0.866);
    float4 ks = sampleKeyed(ctrScreen);
    float l2 = dot(ks.rgb, float3(0.299, 0.587, 0.114));
    float r = uCell * 0.62 * sqrt(clamp(l2 * 1.25, 0.0, 1.0)) * ks.a;
    float dotMask = 1.0 - smoothstep(r - 0.8, r + 0.8, length(rc - ctr));
    float3 ht = mix(uInk.rgb, uPaper.rgb, smoothstep(0.55, 0.95, l2));
    float htA = dotMask;
    float3 col = mix(k.rgb * k.a, ht * htA, uHalftone);
    float a = mix(k.a, htA, uHalftone) * uAlpha;
    return half4(half3(col * uAlpha), a);
}
`;

export const TUNNEL_SKSL = `
uniform float3 iResolution;
uniform float uT;
uniform float uSpeed;
uniform float uGlow;
uniform float4 uHot;
uniform float4 uBone;

float2 path(float z) { return float2(sin(z * 0.19) * 1.6, cos(z * 0.15) * 1.1); }
float gyroid(float3 p) { return dot(sin(p), cos(p.yzx)); }
float map(float3 p) {
    float3 q = p; q.xy -= path(p.z);
    float tube = 1.9 - length(q.xy);
    float g = gyroid(p * 1.35) / 1.35;
    return (tube + g * 0.35) * 0.7;
}
half4 main(float2 coord) {
    float2 uv = (coord - 0.5 * iResolution.xy) / iResolution.y;
    uv.y = -uv.y;
    float z = uT * uSpeed;
    float3 ro = float3(path(z), z);
    float3 ta = float3(path(z + 1.5), z + 1.5);
    float3 fw = normalize(ta - ro);
    float3 rt = normalize(cross(float3(0.0, 1.0, 0.0), fw));
    float3 up = cross(fw, rt);
    float roll = sin(z * 0.11) * 0.35;
    float2 ruv = float2(uv.x * cos(roll) - uv.y * sin(roll), uv.x * sin(roll) + uv.y * cos(roll));
    float3 rd = normalize(fw + ruv.x * rt + ruv.y * up);
    float t = 0.0;
    float3 glow = float3(0.0);
    float hit = 0.0;
    for (int i = 0; i < 80; i++) {
        float3 p = ro + rd * t;
        float d = map(p);
        float ring = abs(fract(p.z * 0.4) - 0.5);
        float band = exp(-ring * 40.0);
        glow += uHot.rgb * band * 0.012 / (0.05 + abs(d) * 6.0);
        glow += uBone.rgb * 0.0025 / (0.03 + abs(d) * 20.0);
        if (d < 0.002) { hit = 1.0; break; }
        t += d;
        if (t > 30.0) break;
    }
    float fog = exp(-t * 0.09);
    float3 p = ro + rd * t;
    float lines = abs(fract(gyroid(p * 4.0) * 1.5) - 0.5);
    float3 surf = mix(float3(0.02), uBone.rgb * 0.35, smoothstep(0.08, 0.0, lines)) * hit * fog;
    float3 col = surf + glow * uGlow * fog;
    col = col / (1.0 + col);
    col = pow(col, float3(0.9));
    return half4(half3(col), 1.0);
}
`;

const SLASH2 = String.fromCharCode(47, 47);

export const TUNNEL_SOURCE_LINES: readonly string[] = [
  `${SLASH2} Raymarched gyroid tunnel flythrough, lit by orange rings.`,
  "uniform float3 iResolution;",
  "uniform float uT;",
  "uniform float uSpeed;",
  "uniform float uGlow;",
  "uniform float4 uHot;",
  "uniform float4 uBone;",
  "float2 path(float z) { return float2(sin(z * 0.19) * 1.6, cos(z * 0.15) * 1.1); }",
  "float gyroid(float3 p) { return dot(sin(p), cos(p.yzx)); }",
  "float map(float3 p) {",
  "    float3 q = p; q.xy -= path(p.z);",
  "    float tube = 1.9 - length(q.xy);",
  "    float g = gyroid(p * 1.35) / 1.35;",
  "    return (tube + g * 0.35) * 0.7;",
  "}",
  "half4 main(float2 coord) {",
  "    float2 uv = (coord - 0.5 * iResolution.xy) / iResolution.y;",
  "    uv.y = -uv.y;",
  "    float z = uT * uSpeed;",
  "    float3 ro = float3(path(z), z);",
  "    float3 ta = float3(path(z + 1.5), z + 1.5);",
  "    float3 fw = normalize(ta - ro);",
  "    float3 rt = normalize(cross(float3(0.0, 1.0, 0.0), fw));",
  "    float3 up = cross(fw, rt);",
  "    float roll = sin(z * 0.11) * 0.35;",
  "    float2 ruv = float2(uv.x * cos(roll) - uv.y * sin(roll), uv.x * sin(roll) + uv.y * cos(roll));",
  "    float3 rd = normalize(fw + ruv.x * rt + ruv.y * up);",
  "    float t = 0.0;",
  "    float3 glow = float3(0.0);",
  "    float hit = 0.0;",
  "    for (int i = 0; i < 80; i++) {",
  "        float3 p = ro + rd * t;",
  "        float d = map(p);",
  `        ${SLASH2} rings every 2.5 units along z, pulsing`,
  "        float ring = abs(fract(p.z * 0.4) - 0.5);",
  "        float band = exp(-ring * 40.0);",
  "        glow += uHot.rgb * band * 0.012 / (0.05 + abs(d) * 6.0);",
  "        glow += uBone.rgb * 0.0025 / (0.03 + abs(d) * 20.0);",
  "        if (d < 0.002) { hit = 1.0; break; }",
  "        t += d;",
  "        if (t > 30.0) break;",
  "    }",
  "    float fog = exp(-t * 0.09);",
  "    float3 p = ro + rd * t;",
  "    float lines = abs(fract(gyroid(p * 4.0) * 1.5) - 0.5);",
  "    float3 surf = mix(float3(0.02), uBone.rgb * 0.35, smoothstep(0.08, 0.0, lines)) * hit * fog;",
  "    float3 col = surf + glow * uGlow * fog;",
  "    col = col / (1.0 + col);",
  "    col = pow(col, float3(0.9));",
  "    return half4(half3(col), 1.0);",
  "}",
];
