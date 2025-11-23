#version 330 core

// Forest Background with 6 Random Stars: HD forest background with 6 random stars that sparkle on bass peaks.
// Bass: lights up and sparkles stars
// Mid/Treble: no influence

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];
uniform sampler2D u_bgTex;

in vec2 TexCoord;
out vec4 FragColor;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }

void main(){
    vec2 uv = (gl_FragCoord.xy - 0.5*u_resolution.xy)/min(u_resolution.x,u_resolution.y);

    // Background from texture
    vec2 uv_img = gl_FragCoord.xy / u_resolution.xy;
    vec3 texBg = texture(u_bgTex, uv_img).rgb;
    vec3 color = texBg; // Ensure background is properly displayed

    // 6 Random stars that sparkle with bass
    for(int i = 0; i < 6; i++){
        vec2 seed = vec2(float(i), 0.0);
        vec2 starPos = (hash(seed) * 2.0 - 1.0) * vec2(1.0, 0.5); // Random positions
        float dist = length(uv - starPos);
        float star = exp(-dist * dist * 200.0); // Small bright spot
        float sparkle = u_bass * 3.0 + sin(u_time * 5.0 + float(i) * 1.5) * 0.5; // Bass reactivity and flicker
        color += vec3(1.0, 1.0, 0.8) * star * max(0.0, sparkle);
    }

    FragColor = vec4(color,1.0);
}