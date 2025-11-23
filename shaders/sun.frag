#version 330 core

// Calm Solar Bloom — slow, warm sunburst with gentle audio response.
// Bass: soft expansion of core/corona
// Mid: slight spiral twist
// Treble: rare tiny sparkles at corona edge

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];

in vec2 TexCoord;
out vec4 FragColor;

void main(){
    vec2 uv = (gl_FragCoord.xy - 0.5*u_resolution.xy) / min(u_resolution.x, u_resolution.y);
    float r = length(uv);
    float angle = atan(uv.y, uv.x);

    // Mild radial symmetry (8 spokes) with softening
    float seg = 3.14159 * 2.0 / 8.0;
    angle = mod(angle, seg) - 0.5*seg;

    // Slow time and gentle audio influence
    float t = u_time * 0.15;
    float bassPulse = 0.2 + u_bass * 0.6;
    float twist = angle + t*0.4 + u_mid * 0.3;

    // Corona intensity
    float core = exp(-r * (3.0 - bassPulse*0.5));
    float rays = sin(twist * 5.0 + r * 8.0) * 0.5 + 0.5;
    rays = pow(rays, 2.5);
    float corona = core + rays * (0.3 + u_bass*0.4);

    // Color palette
    vec3 coreCol = vec3(1.0, 0.82, 0.2);
    vec3 coronaCol = vec3(1.0, 0.65, 0.18);
    vec3 glowCol = vec3(1.0, 0.92, 0.75);

    vec3 color = coreCol * core + coronaCol * corona;

    // Treble sparkles at edge (rare)
    float spark = step(0.998, fract(sin(dot(uv*15.0, vec2(12.9898,78.233)) + t*1.5) * 43758.5453)) * u_treble;
    color += spark * glowCol * 0.4;

    // Soft vignette
    float vig = smoothstep(1.1, 0.35, r);
    color *= vig;

    // Final gentle glow
    color += u_rms * 0.15;

    FragColor = vec4(color, 1.0);
}
