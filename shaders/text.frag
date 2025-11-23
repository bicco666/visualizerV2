#version 330 core

// Text Morph — neon ribbon typography with audio-warp and glow trails.
// Bass: vertical warp + thickness pulse
// Mid: ribbon twist
// Treble: sparkle highlights

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];

in vec2 TexCoord;
out vec4 FragColor;

// Simple hash noise
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }

// Signed distance for a scrolling ribbon line
float ribbon(vec2 uv){
    float w = 0.08 + u_bass*0.08;                 // thickness grows with bass
    float wave = sin(uv.x*8.0 + u_time*1.2 + u_mid*2.0)*0.1;
    float y = uv.y + wave;
    return abs(y) - w;
}

void main(){
    // Centered UV
    vec2 uv = (gl_FragCoord.xy - 0.5*u_resolution.xy) / min(u_resolution.x, u_resolution.y);

    // Scroll effect to imply moving text forms
    uv.x += u_time*0.25;

    // Kaleidoscope-style mirror for variety
    uv.x = abs(fract(uv.x*0.5)-0.5)*2.0 - 0.5;

    // Base ribbon sdf
    float d = ribbon(uv);
    float glow = smoothstep(0.15, 0.0, abs(d));
    float core = smoothstep(0.02 + u_treble*0.02, 0.0, abs(d));

    // Color palette: neon cyan/magenta/violet
    vec3 c1 = vec3(0.1,0.8,1.0);
    vec3 c2 = vec3(1.0,0.2,0.8);
    vec3 c3 = vec3(0.6,0.3,1.0);
    float blend = 0.5 + 0.5*sin(u_time*0.6 + u_mid*2.0);
    vec3 base = mix(c1, c2, blend);
    base = mix(base, c3, 0.5 + 0.5*sin(u_time*0.3 + uv.x*3.0));

    vec3 color = base * core + base * glow * 0.5;

    // Sparkles on treble
    float spark = step(0.995, hash(uv*vec2(30.0, 40.0) + u_time*3.0)) * u_treble;
    color += spark * vec3(1.0, 0.9, 1.0);

    // Background soft gradient
    vec3 bg = mix(vec3(0.02,0.03,0.08), vec3(0.05,0.05,0.12), 0.5 + uv.y*0.5);
    color = mix(bg, color, core + glow);

    FragColor = vec4(color, 1.0);
}
