#version 330 core

// Snowfall with static mountain silhouette and crystal flakes.
// Bass: only lights up flakes (no movement change).
// Mid/Treble: very subtle influence.

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];

in vec2 TexCoord;
out vec4 FragColor;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }

// Crystal flake SDF (simple hex/star)
float crystal(vec2 p, float r){
    p = vec2(abs(p.x), p.y);
    float a = atan(p.y, p.x+1e-6);
    float k = 3.14159/3.0;
    a = mod(a, k) - 0.5*k;
    vec2 rp = vec2(cos(a), sin(a)) * length(p);
    float d = abs(rp.y) + rp.x * 0.2 - r;
    return d;
}

vec3 snowLayer(vec2 uv, float speed, float size, float depth){
    vec2 p = uv;
    p.y += u_time * speed;
    vec2 cell = floor(p * size);
    vec2 f = fract(p * size) - 0.5;
    float n = hash(cell);
    float r = mix(0.02, 0.05, n) * (1.0 - depth);
    float d = crystal(f, r);
    float alpha = smoothstep(0.0, -0.005, d);
    vec3 col = mix(vec3(0.85,0.9,1.0), vec3(0.95,0.98,1.0), n);
    // Bass lights up flakes
    col += vec3(0.8,0.9,1.0) * u_bass * 0.8 * alpha;
    return col * alpha * (0.6 + depth*0.4);
}

float mountain(vec2 uv){
    // static mountain silhouette
    float peak1 = 0.4 - abs(uv.x + 0.2)*1.2;
    float peak2 = 0.3 - abs(uv.x - 0.4)*1.0;
    float ridge = max(peak1, peak2);
    return smoothstep(ridge-0.02, ridge+0.02, uv.y);
}

void main(){
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    uv.x = (uv.x - 0.5) * (u_resolution.x/u_resolution.y) + 0.5;

    // Background gradient
    vec3 sky = mix(vec3(0.04,0.06,0.12), vec3(0.12,0.16,0.26), uv.y);

    // Mountain silhouette (static)
    float m = mountain(uv*vec2(1.0,1.0));
    vec3 mountCol = vec3(0.08,0.1,0.12);
    vec3 bg = mix(sky, mountCol, m);

    vec3 col = bg;

    // Gentle snow layers (slow)
    col += snowLayer(uv, 0.05, 30.0, 0.0);
    col += snowLayer(uv, 0.07, 22.0, 0.2);
    col += snowLayer(uv, 0.09, 16.0, 0.4);
    col += snowLayer(uv, 0.11, 12.0, 0.6);
    col += snowLayer(uv, 0.13, 9.0, 0.8);

    // Slight vignette
    float vig = smoothstep(1.3, 0.5, length((uv*2.0-1.0)));
    col *= vig;

    FragColor = vec4(col,1.0);
}
