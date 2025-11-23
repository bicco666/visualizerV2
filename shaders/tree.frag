#version 330 core

// Simplified tree preset: show wald.png full-screen (no overlays).
// Keeps uniforms for compatibility but only uses u_bgTex.

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];
uniform sampler2D u_bgTex;
uniform float u_bgAspect; // width / height of texture

in vec2 TexCoord;
out vec4 FragColor;

void main(){
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float screenAspect = u_resolution.x / u_resolution.y;
    float imgAspect = (u_bgAspect > 0.0) ? u_bgAspect : 1.0;

    vec2 texUV = uv;
    float scaleX = 1.0;
    float scaleY = 1.0;
    if (screenAspect > imgAspect) {
        // screen wider than image: fit height
        scaleX = imgAspect / screenAspect;
    } else {
        // screen taller than image: fit width
        scaleY = screenAspect / imgAspect;
    }
    texUV = (texUV - 0.5) / vec2(scaleX, scaleY) + 0.5;
    texUV = clamp(texUV, 0.0, 1.0);

    vec3 bg = texture(u_bgTex, texUV).rgb;
    FragColor = vec4(bg, 1.0);
}
