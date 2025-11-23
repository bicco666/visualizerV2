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

// Simple hash function
float hash(float n) {
    return fract(sin(n) * 43758.5453);
}

float hash(vec2 p){
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453);
}

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);
    vec3 color = vec3(0.02, 0.03, 0.05); // dark base

    const int num_particles = 60;

    for (int i = 0; i < num_particles; i++) {
        vec2 seed = vec2(float(i), float(i) * 1.618);
        vec2 pos = hash2(seed) * 0.6;

        // Audio-driven movement (calmer)
        float speed = 0.25 + u_bass * 0.6;
        pos += vec2(sin(u_time * speed + float(i)), cos(u_time * speed * 0.5 + float(i))) * 0.08;
        pos = fract(pos + 0.5) - 0.5;

        vec2 diff = uv - pos;
        float dist = length(diff);

        float size = 0.015 + u_mid * 0.03 + u_bands[i % 8] * 0.015;

        float glow = exp(-dist * 30.0) * size;

        float hcol = hash(seed);
        vec3 pcolor = mix(vec3(0.1, 0.6, 1.0), vec3(0.2, 0.9, 0.6), hcol);
        pcolor *= (0.6 + u_bass*0.6 + u_rms*0.3);
        pcolor += u_treble * 0.2;

        color += glow * pcolor;
    }

    color += u_rms * 0.1 * vec3(0.6, 0.8, 1.0);

    FragColor = vec4(color, 1.0);
}
