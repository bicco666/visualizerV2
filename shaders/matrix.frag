#version 330 core

// Sophisticated Cyberpunk Matrix Rain with depth layering, atmospheric effects, and subtle audio reactivity

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];

in vec2 TexCoord;
out vec4 FragColor;

// Noise functions for procedural effects
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}
float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p *= 2.0;
        a *= 0.5;
    }
    return v;
}

// Procedural glyph pattern (4x6 bitmap-like)
float glyphPattern(vec2 cell, vec2 uvInCell) {
    float h = hash(cell);
    vec2 g = floor(uvInCell * vec2(4.0, 6.0));
    float id = floor(h * 16.0);
    float bit = fract(sin(dot(g, vec2(12.9898, 78.233)) + id * 3.14) * 43758.5453);
    return step(0.5, bit);
}

void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float aspect = u_resolution.x / u_resolution.y;
    vec2 nrm = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);

    // Subtle camera movement for depth
    vec2 camOffset = vec2(sin(u_time * 0.1) * 0.01, cos(u_time * 0.15) * 0.005);

    // Audio reactivity scalars
    float bass = smoothstep(0.0, 1.0, u_bass) * 0.6; // Spawn rate and speed
    float mid = smoothstep(0.0, 1.0, u_mid) * 0.4;   // Brightness and opacity
    float treble = smoothstep(0.0, 1.0, u_treble) * 0.3; // Glitch effects

    vec3 col = vec3(0.0);
    vec3 baseBg = vec3(0.005, 0.01, 0.015); // Darker base for depth

    // Multiple depth layers (5 layers for sophisticated depth)
    const int layers = 5;
    for (int L = 0; L < layers; L++) {
        float depth = float(L) / float(layers - 1); // 0 to 1
        float layerScale = mix(0.5, 1.5, depth);
        float speed = mix(0.2, 1.0, depth) * (0.3 + bass * 0.4);
        float opacity = mix(0.1, 0.8, 1.0 - depth) * (0.9 + mid * 0.5);

        vec2 luv = uv + camOffset * (1.0 - depth); // Parallax effect
        luv.x *= aspect;
        luv *= layerScale;

        // Grid setup
        float cols = 32.0;
        vec2 grid = luv * vec2(cols, 50.0);
        vec2 cell = floor(grid);
        vec2 f = fract(grid);

        // Time-based animation with column offset
        float cSeed = hash(vec2(cell.x, float(L) * 17.3));
        float yPos = f.y - u_time * speed - cSeed;
        float yOff = fract(yPos);
        vec2 cellAnimated = vec2(cell.x, floor(yPos * 50.0));

        // Glyph rendering
        float gInt = glyphPattern(cellAnimated + float(L) * 3.1, vec2(f.x, yOff));

        // Trail effect with exponential fade
        float trail = exp(-yOff * 10.0) * (0.8 + bass * 0.4);
        float head = smoothstep(0.03, 0.0, yOff);

        // Color gradients: bright lime foreground to deep emerald background
        vec3 headColor = mix(vec3(0.0, 0.8, 0.0), vec3(0.0, 1.0, 0.4), depth * 0.5 + mid * 0.3);
        vec3 trailColor = mix(vec3(0.0, 0.2, 0.0), vec3(0.0, 0.5, 0.2), depth * 0.7 + bass * 0.2);

        vec3 layerCol = trailColor * trail * gInt + headColor * head * gInt;
        col += layerCol * opacity;
    }

    // Atmospheric fog using procedural noise
    vec2 fogUV = uv * 3.0 + u_time * 0.05;
    float fog = fbm(fogUV) * 0.3;
    fog *= smoothstep(0.0, 0.5, length(nrm)); // More fog towards edges
    col += fog * vec3(0.0, 0.1, 0.0);

    // Glitch artifacts and scanline distortions based on treble
    if (treble > 0.1) {
        float glitch = noise(gl_FragCoord.xy * 0.01 + u_time * 10.0) * treble * 0.2;
        col += glitch * vec3(0.0, 1.0, 0.0);
        float scanline = sin(gl_FragCoord.y * 0.1 + u_time * 5.0) * treble * 0.1;
        col += scanline * vec3(0.0, 0.5, 0.0);
    }

    // Subtle grain
    float grain = (noise(gl_FragCoord.xy * 0.3) - 0.5) * 0.02;
    col += grain;

    // Background blend
    col = baseBg + col;

    // Vignette for depth
    float vig = 1.0 - smoothstep(0.7, 1.2, length(nrm));
    col *= vig;

    // Tone mapping
    col = clamp(col, 0.0, 1.0);

    FragColor = vec4(col, 1.0);
}
