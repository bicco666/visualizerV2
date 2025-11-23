#version 330 core

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];
// Optional CPU-side pulse from python preset hook (smoothed bass)
uniform float u_bass_pulse;

in vec2 TexCoord;
out vec4 FragColor;

// Simplex noise function
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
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
    vec4 p = permute(permute(permute(
        i.z + vec4(0.0, i1.z, i2.z, 1.0))
        + i.y + vec4(0.0, i1.y, i2.y, 1.0))
        + i.x + vec4(0.0, i1.x, i2.x, 1.0));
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
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);

    // Kaleidoscope: 8-way symmetry (angles wrapped into one octant) — slower drift; bass adds extra swirl
    float angle = atan(uv.y, uv.x);
    float radius = length(uv);
    float bass_spin = u_bass * 1.2; // more bass -> stronger swirl
    angle = mod(angle + u_time * 0.04 + bass_spin * 0.22, 3.14159 / 4.0); // slower drift + bass swirl
    uv = vec2(cos(angle), sin(angle)) * radius;

    // Bass-driven mandala scaling + optional CPU pulse
    float scale = 1.0 + u_bass * 2.2 + u_bass_pulse * 0.55;
    uv *= scale;

    // Slow breathing zoom (gentle inhale/exhale)
    float zoom = 1.0 + sin(u_time * 0.18 + u_bass * 1.4) * 0.32;
    uv /= zoom;

    // Organic distortion with simplex noise driven by mid frequencies (softer)
    vec3 noise_pos = vec3(uv * 2.2, u_time * 0.12);
    float noise = snoise(noise_pos) * (0.25 + u_mid * 0.35);
    uv += vec2(noise * 0.5, noise * 0.35);

    // Fractal-style feedback: re-sample warped coords with RMS amplitude (gentle)
    vec2 feedback_uv = uv + vec2(sin(u_time * 0.4), cos(u_time * 0.4)) * 0.06;
    float feedback = snoise(vec3(feedback_uv, u_time * 0.18)) * u_rms * 0.8;

    // Neon palette selection (cyan, magenta, electric blue, violet, gold)
    vec3 color = vec3(0.0);
    float hue = mod(u_time * 0.05 + radius * 1.4 + feedback * 0.6, 1.0);
    if (hue < 0.2) color = vec3(0.0, 1.0, 1.0); // cyan
    else if (hue < 0.4) color = vec3(1.0, 0.0, 1.0); // magenta
    else if (hue < 0.6) color = vec3(0.0, 0.5, 1.0); // electric blue
    else if (hue < 0.8) color = vec3(0.5, 0.0, 1.0); // violet
    else color = vec3(1.0, 0.8, 0.0); // gold

    // Treble-driven sparkles concentrated at the perimeter
    float sparkle = step(0.97, fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453 + u_treble * 6.0));
    color += sparkle * vec3(0.9);

    // Glow based on all 8 bands (mandala ring energy)
    float glow = 0.0;
    for (int i = 0; i < 8; i++) {
        glow += u_bands[i] * sin(radius * 10.0 + float(i) * 0.5 + u_time);
    }
    color += glow * 0.1;

    FragColor = vec4(color, 1.0);
}
