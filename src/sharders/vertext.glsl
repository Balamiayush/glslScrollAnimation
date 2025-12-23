varying vec2 vUv;
uniform float uTime;
uniform float uScrollWave;
void main() {
  vUv = uv;

  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  mvPosition.zy += sin((uv.y + uv.x + uTime + uScrollWave) * 10.0) * 1.;
  gl_Position = projectionMatrix * mvPosition;
}
