export const AURORA_SKSL = `uniform float3 iResolution;
uniform float iTime;
uniform float4 uColorA;
uniform float4 uColorB;
uniform float uSpeed;

float hash(float2 p) {
    float3 p3 = fract(float3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float noise(float2 p) {
    float2 i = floor(p);
    float2 f = fract(p);
    float2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash(i), hash(i + float2(1.0, 0.0)), u.x),
        mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), u.x),
        u.y
    );
}

float fbm(float2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
        value += amplitude * noise(p);
        p = p * 2.03 + float2(17.0, 9.2);
        amplitude *= 0.5;
    }
    return value;
}

half4 main(float2 coord) {
    float2 uv = coord / iResolution.y;
    float t = iTime * uSpeed;

    float2 q = float2(fbm(uv * 1.6 + t * 0.10), fbm(uv * 1.6 + float2(5.2, 1.3) - t * 0.08));
    float n = fbm(uv * 2.2 + 3.0 * q + float2(0.0, t * 0.15));

    float3 color = mix(float3(0.02, 0.02, 0.05), uColorA.rgb, smoothstep(0.25, 0.85, n));
    color = mix(color, uColorB.rgb, smoothstep(0.55, 1.0, q.x * n * 1.6));

    float vignette = smoothstep(1.4, 0.3, length(coord / iResolution.xy - 0.5) * 1.6);
    return half4(half3(color * vignette), 1.0);
}
`;

export const TORUS_SKSL = `uniform float3 iResolution;
uniform float iTime;

const int STEPS = 80;
const float FAR = 10.0;
const float TAU = 6.2831853;

mat2 rot(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
}

float sdTorus(vec3 p, vec2 t) {
    vec2 q = vec2(length(p.xz) - t.x, p.y);
    return length(q) - t.y;
}

float map(vec3 p) {
    p.xy = rot(iTime * 0.7) * p.xy;
    p.yz = rot(iTime * 0.5) * p.yz;
    float torus = sdTorus(p, vec2(1.0, 0.35));
    float sphere = length(p) - 0.55 - 0.08 * sin(iTime * 3.0);
    return min(torus, sphere);
}

vec3 calcNormal(vec3 p) {
    vec2 e = vec2(0.001, 0.0);
    return normalize(vec3(
        map(p + e.xyy) - map(p - e.xyy),
        map(p + e.yxy) - map(p - e.yxy),
        map(p + e.yyx) - map(p - e.yyx)
    ));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    vec3 ro = vec3(0.0, 0.0, -5.2);
    vec3 rd = normalize(vec3(uv, 1.4));

    float d = 0.0;
    bool hit = false;
    for (int i = 0; i < STEPS; i++) {
        float h = map(ro + rd * d);
        if (h < 0.001) {
            hit = true;
            break;
        }
        d += h;
        if (d > FAR) {
            break;
        }
    }

    vec3 col = mix(vec3(0.05, 0.04, 0.10), vec3(0.14, 0.08, 0.26), uv.y + 0.5);
    if (hit) {
        vec3 p = ro + rd * d;
        vec3 n = calcNormal(p);
        vec3 l = normalize(vec3(0.6, 0.8, -0.5));
        float diffuse = max(dot(n, l), 0.0);
        float specular = pow(max(dot(reflect(-l, n), -rd), 0.0), 32.0);
        float fresnel = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
        vec3 albedo = 0.5 + 0.5 * cos(TAU * (vec3(0.0, 0.33, 0.67) + p.y * 0.3 + iTime * 0.1));
        col = albedo * (0.15 + 0.85 * diffuse) + specular + fresnel * vec3(0.5, 0.4, 1.0);
    }

    fragColor = vec4(pow(col, vec3(0.4545)), 1.0);
}

half4 main(float2 coord) {
    vec4 color = vec4(0.0, 0.0, 0.0, 1.0);
    mainImage(color, float2(coord.x, iResolution.y - coord.y));
    return half4(half3(clamp(color.rgb, 0.0, 1.0)), 1.0);
}
`;
