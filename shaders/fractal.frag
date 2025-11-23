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

vec3 palette(float t) {
    vec3 a = vec3(0.5, 0.5, 0.5);
    vec3 b = vec3(0.5, 0.5, 0.5);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.263, 0.416, 0.557);
    return a + b * cos(6.28318 * (c * t + d));
}

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);

    // Kaleidoscope warp driven only by bass (very calm)
    float angle = atan(uv.y, uv.x);
    float radius = length(uv);
    float bassBoom = smoothstep(0.25, 0.6, u_bass) * (0.25 + u_bass * 0.8);
    int sectors = 8;
    angle = mod(angle + u_time * 0.04 + bassBoom * 0.25, 6.28318 / float(sectors));
    uv = vec2(cos(angle), sin(angle)) * radius * (1.0 + bassBoom * 0.12);

    // Audio-driven zoom and pan (bass only, very slow)
    float zoom = 1.0 + u_bass * 1.2 + bassBoom * 0.2;
    vec2 pan = vec2(0.0); // remove mid-driven pan for calmness

    vec2 c = uv * zoom + pan;
    vec2 z = vec2(0.0);

    int iterations = 0;
    const int max_iter = 100;

    for (int i = 0; i < max_iter; i++) {
        if (length(z) > 2.0) break;
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
        iterations = i;
    }

    float t = float(iterations) / float(max_iter);
    // Reduce treble influence for calmer colors
    t += u_treble * 0.03;

    vec3 color = palette(t);

    // Bass halo (very soft)
    float burst = exp(-3.0 * radius) * (0.15 + bassBoom * 0.35);
    color += burst * vec3(0.6, 0.5, 0.25);

    // Minimal glow
    color += u_rms * 0.1;

    FragColor = vec4(color, 1.0);
}
