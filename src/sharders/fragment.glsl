varying vec2 vUv;
varying vec3 vPosition;

uniform sampler2D uTexture;
uniform vec2 uMouse;
uniform float uHover;
uniform float uRGBShift;
uniform float uTime;
uniform float uScrollWave;
uniform float uRGBIntensity;

// Chromatic aberration effect
vec4 chromaticAberration(sampler2D tex, vec2 uv, float intensity) {
  vec2 direction = uv - uMouse;
  
  // RGB channel offsets
  vec2 offset = normalize(direction) * intensity * uRGBShift;
  
  float r = texture2D(tex, uv + offset).r;
  float g = texture2D(tex, uv).g;
  float b = texture2D(tex, uv - offset).b;
  
  return vec4(r, g, b, 1.0);
}

// Glow effect for hover
float glow(vec2 uv, vec2 center, float radius, float intensity) {
  float dist = distance(uv, center);
  return intensity * exp(-dist / radius);
}

// Vignette effect
float vignette(vec2 uv, float strength) {
  float dist = distance(uv, vec2(0.5));
  return 1.0 - dist * strength;
}

void main() {
  vec2 uv = vUv;
  
  // Slight UV distortion during scroll
  float scrollDistortion = sin(uv.x * 5.0 + uTime) * cos(uv.y * 5.0 + uTime) * 0.005 * uScrollWave;
  uv += scrollDistortion;
  
  // Apply chromatic aberration on hover
  vec4 color;
  if (uRGBShift > 0.01) {
    color = chromaticAberration(uTexture, uv, uRGBIntensity);
  } else {
    color = texture2D(uTexture, uv);
  }
  
  // Add glow effect on hover
  float glowEffect = glow(vUv, uMouse, 0.3, 0.4) * uHover;
  color.rgb += vec3(glowEffect * 0.2);
  
  // Brightness boost on hover
  color.rgb += uHover * 0.1;
  
  // Subtle vignette
  float vig = vignette(vUv, 0.3);
  color.rgb *= vig;
  
  // Color boost during scroll
  float scrollBoost = uScrollWave * 0.1;
  color.rgb = mix(color.rgb, color.rgb * 1.15, scrollBoost);
  
  // Saturation increase on interaction
  float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
  color.rgb = mix(vec3(gray), color.rgb, 1.0 + uHover * 0.3);
  
  gl_FragColor = color;
}