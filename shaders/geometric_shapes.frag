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

// Function to draw a circle
float circle(vec2 uv, vec2 center, float radius) {
    return 1.0 - smoothstep(radius - 0.01, radius + 0.01, length(uv - center));
}

// Function to draw a square
float square(vec2 uv, vec2 center, float size) {
    vec2 d = abs(uv - center) - size;
    return 1.0 - length(max(d, 0.0)) - min(max(d.x, d.y), 0.0);
}

// Function to draw a triangle
float triangle(vec2 uv, vec2 center, float size) {
    vec2 p = uv - center;
    p.x *= 0.866; // cos(30)
    p.y -= size * 0.5;
    float a = atan(p.y, p.x);
    float r = length(p);
    float d = cos(floor(0.5 + a / (3.14159 * 2.0 / 3.0)) * (3.14159 * 2.0 / 3.0) - a) * r;
    return 1.0 - smoothstep(size - 0.01, size + 0.01, d);
}

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);
    vec2 uv_px = gl_FragCoord.xy / u_resolution.xy;
    vec3 color = mix(vec3(0.02,0.03,0.06), vec3(0.05,0.07,0.1), 0.5 + 0.5*uv.y);

    // Draw circles
    for (int i = 0; i < 5; i++) {
        vec2 pos = vec2(sin(u_time * 0.25 + float(i)), cos(u_time * 0.35 + float(i))) * 0.45;
        float rad = 0.08 + u_bass * 0.15 + u_bands[i % 8] * 0.05;
        float c = circle(uv, pos, rad);
        color += c * vec3(0.2 + float(i) * 0.2, 0.5, 1.0 - float(i) * 0.2);
    }

    // Draw squares
    for (int i = 0; i < 3; i++) {
        vec2 pos = vec2(cos(u_time * 0.18 + float(i) * 2.0), sin(u_time * 0.22 + float(i) * 2.0)) * 0.28;
        float sz = 0.04 + u_mid * 0.08;
        float s = square(uv, pos, sz);
        color += s * vec3(1.0, 0.3 + float(i) * 0.3, 0.2);
    }

    // Draw triangles
    for (int i = 0; i < 4; i++) {
        vec2 pos = vec2(sin(u_time * 0.28 + float(i) * 1.5), cos(u_time * 0.3 + float(i) * 1.5)) * 0.35;
        float sz = 0.06 + u_treble * 0.06;
        float t = triangle(uv, pos, sz);
        color += t * vec3(0.5, 1.0, 0.3 + float(i) * 0.2);
    }

    // Add waveform-style bar overlay at bottom driven by u_bands (calm)
    float barBaseY = -0.85;
    float barHeight = 0.12;
    for (int i = 0; i < 8; i++) {
        float x0 = -0.95 + float(i) * 0.24;
        float x1 = x0 + 0.18;
        float h = barHeight * (0.2 + u_bands[i] * 2.5 + u_bass * 1.2);
        float inX = step(x0, uv.x) * step(uv.x, x1);
        float inY = step(barBaseY, uv.y) * step(uv.y, barBaseY + h);
        float bar = inX * inY;
        vec3 barColor = mix(vec3(0.1, 0.3, 0.8), vec3(0.9, 0.2, 0.7), float(i) / 7.0);
        barColor += u_rms * 0.3;
        color = mix(color, barColor, bar);
    }

    // Add some glow based on RMS
    color += u_rms * 0.5 * vec3(1.0, 1.0, 1.0);

    FragColor = vec4(color, 1.0);
}
