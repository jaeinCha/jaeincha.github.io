/**
 * Redraws the finished 3D view with the site's picture looks: film color and
 * grain (the default), or 1-bit dots with the "Dithered view" switch. The film
 * numbers match src/lib/film.ts, so the view matches the still before it.
 */
import * as THREE from 'three';

export type Look = 'film' | 'dither';

const fragmentShader = /* glsl */ `
  uniform sampler2D view;
  uniform vec2 size;     // in device pixels
  uniform float ratio;   // device pixels per CSS pixel
  uniform float seed;
  uniform bool dither;
  uniform bool day;

  const vec3 LUMA = vec3(0.3, 0.59, 0.11);
  const vec3 WHITE = vec3(0.961, 0.961, 0.949);
  const vec3 BLUE = vec3(0.294, 0.42, 1.0);
  const vec3 BLUE_INK = vec3(0.184, 0.31, 0.878);

  vec3 at(vec2 p) { return texture2D(view, p / size).rgb; }
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  vec3 film(vec2 p) {
    vec3 a = at(p);
    float hot = 0.0;
    for (int i = 0; i < 12; i++) {
      float t = float(i) * 2.4;
      vec3 c = at(p + vec2(cos(t), sin(t)) * (2.0 + float(i)) * ratio);
      hot += clamp((dot(c, vec3(0.3333)) - 0.72) / 0.28, 0.0, 1.0) / 12.0;
    }
    a = 1.0 - (1.0 - a) * (1.0 - hot * vec3(0.16, 0.055, 0.015)); // a red glow round bright edges
    a = pow(clamp(a, 0.0, 1.0), vec3(1.12));
    a = mix(a, a * a * (3.0 - 2.0 * a), 0.55);
    float l = dot(a, LUMA);
    a = mix(vec3(l), a, 0.8);
    a += (1.0 - l) * (1.0 - l) * vec3(-0.012, 0.014, 0.012) + l * l * vec3(0.022, 0.006, -0.045);
    vec2 d = p / size - 0.5;
    a = (0.03 + a * 0.93) * (1.0 - 0.3 * pow(dot(d, d) * 2.0, 1.3));
    vec2 g = floor(p / ratio) + seed;
    float grain = (hash(g) + hash(g + 41.7) + hash(g + 97.3) - 1.5) * 2.0;
    return a + grain * 0.05 * (0.55 + 1.5 * sqrt(l) * (1.0 - 0.75 * l));
  }

  float bayer(vec2 p) {
    float v = 0.0;
    float weight = 16.0;
    for (int i = 0; i < 3; i++) {
      vec2 b = mod(floor(p / exp2(float(i))), 2.0);
      v += weight * (b.x == b.y ? b.y : 2.0 + b.y);
      weight /= 4.0;
    }
    return (v + 0.5) / 64.0;
  }

  vec3 dots(vec2 p) {
    float cell = max(1.0, floor(2.0 * ratio + 0.5));
    vec2 c = floor(p / cell);
    vec2 m = (c + 0.5) * cell;
    vec3 a = at(m);
    float l = dot(a, LUMA);
    float right = dot(at(m + vec2(cell, 0.0)), LUMA);
    float up = dot(at(m + vec2(0.0, cell)), LUMA);
    bool on = (day ? 0.22 + 0.84 * pow(l, 0.62) : pow(l, 0.85) * 0.86) > bayer(c) * 0.96 + 0.02;
    float edge = max(abs(l - right), abs(l - up));
    if (day && edge > 0.1) return vec3(0.0); // solid black outlines on paper
    if (edge > 0.15) on = l < 0.42; // outlines
    float low = min(a.r, min(a.g, a.b));
    float high = max(a.r, max(a.g, a.b));
    bool subject = low > 0.74 || high - low > 0.5;
    if (day) return on ? WHITE : (subject ? vec3(0.0) : BLUE_INK); // ink on paper
    return on ? (subject ? WHITE : BLUE) : vec3(0.0);
  }

  void main() { gl_FragColor = vec4(dither ? dots(gl_FragCoord.xy) : film(gl_FragCoord.xy), 1.0); }
`;

export class LookPass {
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private scene = new THREE.Scene();
  private copy = new THREE.FramebufferTexture(1, 1);
  private material = new THREE.ShaderMaterial({
    uniforms: {
      view: { value: this.copy },
      size: { value: new THREE.Vector2(1, 1) },
      ratio: { value: 1 },
      seed: { value: 0 },
      dither: { value: false },
      day: { value: false },
    },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  constructor() {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  /** Call right after drawing the scene to the canvas. */
  render(renderer: THREE.WebGLRenderer, look: Look, day: boolean) {
    const u = this.material.uniforms;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (!size.equals(u.size.value)) {
      this.copy.dispose();
      this.copy = new THREE.FramebufferTexture(size.x, size.y);
      u.view.value = this.copy;
      u.size.value.copy(size);
    }
    renderer.copyFramebufferToTexture(this.copy);
    u.ratio.value = renderer.getPixelRatio();
    u.seed.value = Math.floor(performance.now() / 80) % 500; // new grain 12 times a second
    u.dither.value = look === 'dither';
    u.day.value = day;
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.copy.dispose();
    this.material.dispose();
  }
}
