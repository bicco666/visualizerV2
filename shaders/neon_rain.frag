#version 330 core

// Vibrant Cyberpunk Neon Rain with volumetric fog, light trails, and urban atmosphere

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];

in vec2 TexCoord;
out vec4 FragColor;

// Noise functions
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
    for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.0;
        a *= 0.5;
    }
    return v;
}

// Droplet trail function
float dropletTrail(vec2 uv, vec2 dropPos, float speed, float trailLength) {
    float dist = distance(uv, dropPos);
    float trail = smoothstep(0.01, 0.0, dist);
    float yDiff = uv.y - dropPos.y;
    if (yDiff > 0.0 && yDiff < trailLength) {
        trail *= 1.0 - (yDiff / trailLength);
    } else {
        trail = 0.0;
    }
    return trail;
}

void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    vec2 nrm = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);

    // Audio reactivity
    float bass = smoothstep(0.0, 1.0, u_bass) * 0.8;     // Intensity and size
    float mid = smoothstep(0.0, 1.0, u_mid) * 0.6;       // Trail length and saturation
    float treble = smoothstep(0.0, 1.0, u_treble) * 0.5; // Sparks and arcs

    vec3 col = vec3(0.0);

    // Base atmospheric haze
    vec3 bgColor = vec3(0.02, 0.01, 0.05); // Deep purple-black
    col += bgColor;

    // Procedural rain droplets
    const int numDrops = 50;
    for (int i = 0; i < numDrops; i++) {
        float fi = float(i);
        vec2 seed = vec2(fi * 0.1, fi * 0.2);
        vec2 dropPos = vec2(hash(seed), fract(hash(seed + vec2(1.0, 0.0)) + u_time * (0.2 + bass * 0.3)));
        dropPos.x = fract(dropPos.x + u_time * 0.05); // Horizontal drift

        float size = 0.005 + bass * 0.01;
        float trailLength = 0.1 + mid * 0.2;

        // Color based on frequency bands
        vec3 dropColor;
        if (fi < numDrops / 3.0) {
            dropColor = vec3(0.2, 0.5, 1.0); // Blue for low freq
        } else if (fi < 2.0 * numDrops / 3.0) {
            dropColor = vec3(1.0, 0.2, 0.8); // Pink for mid
        } else {
            dropColor = vec3(0.8, 0.2, 1.0); // Purple for high
        }
        dropColor *= (0.8 + mid * 0.4); // Saturation modulation

        // Droplet head
        float head = smoothstep(size, 0.0, distance(uv, dropPos));

        // Trail
        float trail = dropletTrail(uv, dropPos, 0.5 + bass * 0.3, trailLength);

        col += dropColor * (head + trail * 0.5);
    }

    // Volumetric fog using ray marching approximation
    vec2 fogUV = uv * 2.0 + u_time * 0.02;
    float fogDensity = fbm(fogUV) * 0.4;
    fogDensity *= (0.5 + bass * 0.3); // Audio-reactive fog
    vec3 fogColor = vec3(0.1, 0.05, 0.2);
    col = mix(col, fogColor, fogDensity * 0.3);

    // Urban elements: glowing wireframes
    float wireframe = sin(uv.x * 50.0) * sin(uv.y * 30.0 + u_time) * 0.1;
    wireframe = smoothstep(0.05, 0.0, abs(wireframe));
    col += wireframe * vec3(0.5, 0.5, 1.0) * (0.3 + mid * 0.4);

    // Sparks and energy arcs for treble
    if (treble > 0.2) {
        vec2 sparkUV = uv * 10.0 + u_time * 2.0;
        float spark = noise(sparkUV) * treble * 0.5;
        spark = smoothstep(0.7, 1.0, spark);
        col += spark * vec3(1.0, 0.8, 0.2);
    }

    // Particle mist rising
    vec2 mistUV = uv + vec2(0.0, u_time * 0.1);
    float mist = fbm(mistUV * 5.0) * 0.2;
    col += mist * vec3(0.3, 0.6, 1.0) * (0.2 + treble * 0.3);

    // Vignette
    float vig = 1.0 - smoothstep(0.8, 1.1, length(nrm));
    col *= vig;

    // Tone mapping
    col = clamp(col, 0.0, 1.0);

    FragColor = vec4(col, 1.0);
}
