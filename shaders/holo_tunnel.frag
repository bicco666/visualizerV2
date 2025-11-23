#version 330 core

// Holo Tunnel — 8-way symmetry tunnel with bass zoom bursts, mid twist, treble glints.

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
    float angle = atan(uv.y, uv.x);
    float radius = length(uv);

    // 8-way symmetry
    float seg = 3.14159 * 2.0 / 8.0;
    angle = mod(angle, seg) - seg*0.5;

    // Bass zoom bursts
    float zoom = 1.0 / (radius + 0.2 + u_bass*0.25);
    float twist = angle + u_time*0.2 + u_mid*0.35;

    float stripes = sin(twist*5.0 + zoom*6.0 + u_time*1.5);
    stripes = abs(stripes);

    vec3 base = vec3(0.05,0.08,0.12);
    vec3 neon = mix(vec3(0.1,0.8,1.0), vec3(0.9,0.2,1.0), 0.5 + 0.5*sin(u_time*0.2));

    float glow = pow(stripes, 2.0) * zoom * (0.6 + u_bass*0.8 + u_rms*0.5);
    vec3 color = base + neon * glow;

    // Treble glints
    float spark = step(0.995, fract(sin(dot(uv*20.0, vec2(12.9898,78.233)) + u_time*3.0) * 43758.5453)) * u_treble;
    color += spark * vec3(1.0,0.9,0.8);

    // Vignette
    float vig = smoothstep(1.4, 0.4, radius);
    color *= vig;

    FragColor = vec4(color, 1.0);
}
