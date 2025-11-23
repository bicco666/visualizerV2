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

void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    vec3 color = mix(vec3(0.01, 0.02, 0.06), vec3(0.02, 0.08, 0.12), uv.y);

    // Draw waveform lines
    float line_width = 0.0035;
    vec3 line_color = vec3(0.1, 0.9, 0.6);

    // Horizontal lines for bands
    for (int i = 0; i < 8; i++) {
        float y_pos = float(i + 1) / 9.0;
        float amplitude = u_bands[i] * 0.5;
        float wave = sin(uv.x * 8.0 + u_time * 1.5 + float(i)*0.8) * amplitude;

        float dist = abs(uv.y - y_pos - wave);
        if (dist < line_width) {
            color = mix(color, line_color, 1.0 - dist / line_width);
        }
    }

    // Vertical oscilloscope-like waveform
    float center_y = 0.5;
    float wave_y = center_y + sin(uv.x * 14.0 + u_time * 1.8) * u_rms * 0.25;
    float dist_center = abs(uv.y - wave_y);
    if (dist_center < line_width * 2.5) {
        color = mix(color, vec3(0.9, 0.6, 0.2), 1.0 - dist_center / (line_width * 2.5));
    }

    // Add some particles or dots
    // Soft particles
    for (int i = 0; i < 14; i++) {
        float x = fract(sin(float(i) * 12.9898) * 43758.5453 + u_time*0.2);
        float y = center_y + sin(x * 6.28 + u_time * 1.2) * u_mid * 0.15;
        vec2 pos = vec2(x, y);
        float dist = length(uv - pos);
        color += exp(-dist*120.0) * vec3(1.0, 0.9, 0.8) * (0.4 + u_treble*0.3);
    }

    FragColor = vec4(color, 1.0);
}
