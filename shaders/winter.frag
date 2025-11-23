#version 330 core

// Winter still with pink snowflakes that light up on bass.

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform sampler2D u_bgTex;
uniform float u_bgAspect; // width/height

in vec2 TexCoord;
out vec4 FragColor;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }

float snowCrystal(vec2 p, float r){
    p = vec2(abs(p.x), p.y);
    float a = atan(p.y, p.x+1e-6);
    float k = 3.14159/3.0;
    a = mod(a, k) - 0.5*k;
    vec2 rp = vec2(cos(a), sin(a)) * length(p);
    float d = abs(rp.y) + rp.x * 0.2 - r;
    return d;
}

vec3 snowLayer(vec2 uv, float speed, float size, float depth){
    vec2 p = uv;
    p.y += u_time * speed;
    vec2 cell = floor(p * size);
    vec2 f = fract(p * size) - 0.5;
    float n = hash(cell);
    float r = mix(0.02, 0.05, n) * (1.0 - depth);
    float d = snowCrystal(f, r);
    float alpha = smoothstep(0.0, -0.005, d);
    vec3 col = vec3(1.0, 0.4, 0.7); // pink
    // Bass lights them up
    col *= 0.4 + u_bass * 1.4;
    return col * alpha * (0.6 + depth*0.4);
}

void main(){
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float screenAspect = u_resolution.x / u_resolution.y;
    float imgAspect = (u_bgAspect > 0.0) ? u_bgAspect : 1.0;
    vec2 texUV = uv;
    float scaleX = 1.0, scaleY = 1.0;
    if (screenAspect > imgAspect) scaleX = imgAspect / screenAspect; else scaleY = screenAspect / imgAspect;
    texUV = (texUV - 0.5) / vec2(scaleX, scaleY) + 0.5;
    texUV = clamp(texUV, 0.0, 1.0);

    vec3 bg = texture(u_bgTex, texUV).rgb;

    // Snow layers
    vec3 snow = vec3(0.0);
    snow += snowLayer(uv, 0.05, 30.0, 0.0);
    snow += snowLayer(uv, 0.07, 22.0, 0.2);
    snow += snowLayer(uv, 0.09, 16.0, 0.4);
    snow += snowLayer(uv, 0.11, 12.0, 0.6);
    snow += snowLayer(uv, 0.13, 9.0, 0.8);

    vec3 color = bg + snow;

    FragColor = vec4(color, 1.0);
}
