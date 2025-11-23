#version 330 core

// Cyber Grid — neon circuit lattice with audio-driven waves and spark hits.
// Bass: grid pulses and wave amplitude
// Mid: grid warp
// Treble: spark hits on nodes

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];

in vec2 TexCoord;
out vec4 FragColor;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }

void main(){
    vec2 uv = (gl_FragCoord.xy - 0.5*u_resolution.xy) / min(u_resolution.x, u_resolution.y);
    uv *= 1.2;

    // Grid coordinates
    vec2 g = uv * 6.0;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;

    // Audio-driven wave distortion
    float wave = sin(length(uv)*8.0 - u_time*2.5 - u_bass*2.0) * (0.08 + u_bass*0.15);
    f += wave;
    f += (u_mid*0.1) * vec2(sin(u_time*0.4 + g.y*1.1), cos(u_time*0.35 + g.x*0.9));

    // Grid lines
    float lineX = smoothstep(0.06, 0.0, abs(f.x));
    float lineY = smoothstep(0.06, 0.0, abs(f.y));
    float grid = max(lineX, lineY);

    // Node sparks on treble
    float node = step(0.98, hash(cell + floor(u_time*5.0))) * u_treble;

    // Color palette
    vec3 base = vec3(0.02,0.04,0.08);
    vec3 neon1 = vec3(0.1,0.8,1.0);
    vec3 neon2 = vec3(1.0,0.25,0.6);
    vec3 neon = mix(neon1, neon2, 0.5 + 0.5*sin(u_time*0.4));

    vec3 color = base;
    color += grid * neon * (0.5 + u_bass*0.6 + u_rms*0.3);
    color += node * vec3(0.9, 0.85, 0.8);

    // Vignette
    float vig = smoothstep(1.6, 0.5, length(uv));
    color *= vig;

    FragColor = vec4(color, 1.0);
}
