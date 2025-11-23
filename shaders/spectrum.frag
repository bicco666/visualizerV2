#version 330 core

// Neon Spectrum — equalizer bars with floor beams, inspired by retro neon palettes.

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_rms;
uniform float u_bass;
uniform float u_mid;
uniform float u_treble;
uniform float u_bands[8];

in vec2 TexCoord;
out vec4 FragColor;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }

vec3 palette(float t){
    // Magenta -> Purple -> Cyan -> Magenta loop
    return mix(vec3(0.9,0.2,0.7), vec3(0.2,0.8,1.0), smoothstep(0.0,1.0,t));
}

void main(){
    vec2 uv = (gl_FragCoord.xy - 0.5*u_resolution.xy) / u_resolution.y; // normalized by height
    vec2 scr = gl_FragCoord.xy / u_resolution.xy;

    // Background gradient
    vec3 color = mix(vec3(0.02,0.02,0.06), vec3(0.08,0.06,0.12), scr.y);

    // Equalizer bars
    int bandCount = 8;
    float barWidth = 1.6 / float(bandCount);
    for(int i=0;i<bandCount;i++){
        float band = u_bands[i];
        float x0 = -0.8 + barWidth * float(i);
        float x1 = x0 + barWidth*0.8;
        float barCenter = 0.5*(x0+x1);
        float w = barWidth*0.45;
        // height driven by band + bass for boost
        float h = 0.15 + band * 1.2 + u_bass*0.3;
        // bar rectangle
        float dx = abs(uv.x - barCenter);
        float dy = uv.y + 0.45; // raise bars to center-ish
        float inBar = step(dx, w) * step(dy, h);
        if(inBar>0.0){
            float tcol = clamp(band + 0.3*u_mid + 0.2*u_treble, 0.0, 1.0);
            vec3 barCol = palette(tcol);
            float topGlow = smoothstep(h, h-0.1, dy) * 0.6;
            color = mix(color, barCol, 0.7*inBar);
            color += barCol * topGlow;
        }
    }

    // Floor beams (mirrored lines)
    float beamY = scr.y;
    if(beamY < 0.5){
        float t = beamY/0.5;
        float glow = exp(-t*4.0) * (0.2 + u_bass*0.4 + u_rms*0.2);
        float lines = 0.0;
        for(int k=0;k<40;k++){
            float fx = float(k)/40.0;
            float offset = hash(vec2(fx, u_time*0.1)) * 0.02;
            float lx = abs(scr.x - fx - offset);
            lines += smoothstep(0.02, 0.0, lx) * glow;
        }
        color += vec3(1.0,0.3,0.8) * lines;
        color += vec3(0.2,0.8,1.0) * lines * 0.6;
    }

    // Subtle treble sparkle
    float spark = step(0.998, hash(scr*vec2(80.0,50.0) + u_time*1.5)) * u_treble;
    color += spark * vec3(1.0,0.9,1.0) * 0.4;

    // Vignette
    float vig = smoothstep(0.95, 0.5, length(scr - 0.5));
    color *= vig;

    FragColor = vec4(color, 1.0);
}
