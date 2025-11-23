#version 330 core

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];

in vec2 TexCoord;
out vec4 FragColor;

vec3 mod289(vec3 x) { return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ *ns.x + ns.yyyy;
    vec4 y = y_ *ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

void main() {
    vec2 uv = (gl_FragCoord.xy / u_resolution.xy) * 2.0 - 1.0;
    uv.x *= u_resolution.x / u_resolution.y;

    float timeSlow = u_time * 0.2;
    // Bass swells the water height field; mid ripples, treble sparkles
    float baseRipples = snoise(vec3(uv * 1.2, timeSlow)) * 0.4;
    float bassWave = snoise(vec3(uv * 0.6 + u_bass * 0.4, timeSlow * 0.5)) * (0.3 + u_bass);
    float midRipples = snoise(vec3(uv * 3.0, timeSlow * 1.3)) * (0.15 + u_mid * 0.3);
    float height = baseRipples + bassWave + midRipples;

    // Normal approximation for specular highlights
    float dx = height - snoise(vec3(uv + vec2(0.003, 0.0), timeSlow));
    float dy = height - snoise(vec3(uv + vec2(0.0, 0.003), timeSlow));
    vec3 normal = normalize(vec3(dx, dy, 0.04));

    // Lighting: soft blue ambient + rim light from top
    vec3 lightDir = normalize(vec3(-0.3, 0.7, 0.6));
    float diff = max(0.0, dot(normal, lightDir));
    float rim = pow(1.0 - max(0.0, normal.z), 2.5);

    vec3 deep = vec3(0.02, 0.12, 0.18);
    vec3 midc = vec3(0.05, 0.28, 0.35);
    vec3 foam = vec3(0.75, 0.95, 1.0);
    vec3 baseColor = mix(deep, midc, clamp(height * 0.8 + 0.5, 0.0, 1.0));
    vec3 color = baseColor + foam * (diff * 0.5 + rim * 0.6);

    // Treble sparkles on crest
    float sparkle = step(0.995, fract(sin(dot(uv, vec2(21.7, 43.3)) + u_time * 4.0) * 43758.5453 + u_treble * 12.0));
    color += sparkle * vec3(0.8, 0.9, 1.0) * u_treble;

    // Vignette for focus
    float r = length(uv);
    float vignette = smoothstep(1.1, 0.4, r);
    color *= vignette;

    FragColor = vec4(color, 1.0);
}
