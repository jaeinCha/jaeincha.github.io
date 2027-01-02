/** Draws the simulation with three.js. Geometry comes straight from the MuJoCo model. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BELT, MARKERS, ROOM } from './model.ts';
import { frames } from './kinematics.ts';
import { JOINTS } from './robot.ts';
import type { Warehouse } from './warehouse.ts';
import { LookPass, type Look } from './look';

const BOX = 6, CAPSULE = 3, CYLINDER = 5; // MuJoCo geom types
const ORANGE = 0xff7a3d;
const BLUE = 0x3d8bff;
const GREEN = 0x5ce08a;

/** A texture painted on a canvas. */
function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const speckle = (c: CanvasRenderingContext2D, w: number, h: number, n: number, color: string) => {
  c.fillStyle = color;
  for (let i = 0; i < n; i++) c.fillRect((i * 97.13) % w, (i * 57.77 + (i % 13) * 31) % h, 1 + (i % 3), 1);
};

const cardboard = () => paint(256, 256, (c) => {
  c.fillStyle = '#b98f5f';
  c.fillRect(0, 0, 256, 256);
  speckle(c, 256, 256, 1500, 'rgba(90,60,30,.16)');
  c.fillStyle = 'rgba(232,214,180,.75)';
  c.fillRect(0, 112, 256, 32);
  c.fillStyle = '#f4f2ec';
  c.fillRect(160, 164, 72, 58);
  c.fillStyle = '#333';
  for (let i = 0; i < 15; i++) c.fillRect(168 + i * 4, 172, 1 + (i % 3), 26);
  c.fillRect(168, 206, 40, 4);
});

const concrete = () => paint(1024, 768, (c) => {
  const m = 1024 / (2 * ROOM.x); // pixels per meter
  c.fillStyle = '#7d848d';
  c.fillRect(0, 0, 1024, 768);
  speckle(c, 1024, 768, 9000, 'rgba(40,45,55,.10)');
  speckle(c, 1024, 768, 6000, 'rgba(255,255,255,.08)');
  c.strokeStyle = 'rgba(50,55,65,.35)';
  c.lineWidth = 2;
  for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(i * 256, 0); c.lineTo(i * 256, 768); c.stroke(); }
  for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(0, i * 256); c.lineTo(1024, i * 256); c.stroke(); }
  const rect = (x0: number, y0: number, x1: number, y1: number) => c.strokeRect((x0 + ROOM.x) * m, (ROOM.y - y1) * m, (x1 - x0) * m, (y1 - y0) * m);
  c.strokeStyle = '#e8b931';
  c.lineWidth = 7;
  rect(-0.55, -1.2, 0.55, 1.2);
  rect(2.95, -0.7, 3.8, 0.7);
  rect(-3.75, BELT.from - 0.12, -2.8, BELT.to + 0.12);
});

const beltTexture = () => {
  const t = paint(64, 256, (c) => {
    c.fillStyle = '#23272d';
    c.fillRect(0, 0, 64, 256);
    c.fillStyle = '#343a42';
    for (let y = 0; y < 256; y += 32) c.fillRect(0, y, 64, 5);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 4);
  return t;
};

/** A black and white square code, different for each marker. */
const marker = (id: number) => paint(96, 96, (c) => {
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 96, 96);
  c.fillStyle = '#111';
  c.fillRect(10, 10, 76, 76);
  c.fillStyle = '#fff';
  for (let i = 0; i < 16; i++) if (((id * 2654435761 + 40503 * (id + 3)) >>> (i + 6)) & 1) c.fillRect(22 + (i % 4) * 13, 22 + (i >> 2) * 13, 13, 13);
});

export type Layer = 'plans' | 'camera' | 'spheres' | 'frames' | 'uncertainty';
/** The position uncertainty is a few millimeters, so it's drawn larger. */
export const UNCERTAINTY_SCALE = 20;

export class WarehouseView {
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  layers: Record<Layer, boolean> = { plans: true, camera: true, spheres: false, frames: false, uncertainty: false };
  follow = false;
  look: Look = 'film';
  /** Blue ink for the dithered look. */
  day = false;
  private lookPass = new LookPass();
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private meshes: { mesh: THREE.Mesh; id: number }[] = [];
  private belt: THREE.Texture;
  private overlay = new THREE.Group();
  private planKey = '';
  private ghost: THREE.Mesh;
  private pose = new THREE.Matrix4();
  private cloud = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: GREEN, size: 0.014, toneMapped: false }));
  private found = new THREE.Group();
  private outline = new THREE.LineBasicMaterial({ color: GREEN, depthTest: false, transparent: true, toneMapped: false });
  private seen: unknown = null;
  private spheres = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.3, toneMapped: false }),
    80,
  );
  private axes: THREE.AxesHelper[] = [];
  private ellipse = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48),
    new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false }),
  );

  constructor(canvas: HTMLCanvasElement, sim: Warehouse) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const environment = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    this.scene.background = new THREE.Color(0x1b212b);
    this.scene.fog = new THREE.Fog(0x1b212b, 8, 15);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 60);
    this.camera.up.set(0, 0, 1);
    this.camera.position.set(0.9, -5.6, 3.5);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, -0.2, 0.55);
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 11;
    this.controls.enablePan = false;
    this.controls.update();

    const sun = new THREE.DirectionalLight(0xfff1dd, 2.6);
    sun.position.set(2.5, -3.5, 6.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 15 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    const fill = new THREE.DirectionalLight(0x9dc4ff, 0.7);
    fill.position.set(-4, 3, 4);
    this.scene.add(sun, fill, new THREE.HemisphereLight(0xdfe9ff, 0x5a5550, 0.5));

    this.belt = beltTexture();
    this.load(sim);
    this.addRoom();

    this.ghost = new THREE.Mesh(
      new RoundedBoxGeometry(0.96, 0.76, 0.3, 3, 0.05),
      new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    this.overlay.renderOrder = 2;
    this.axes = JOINTS.map(() => {
      const a = new THREE.AxesHelper(0.22);
      (a.material as THREE.LineBasicMaterial).depthTest = false;
      a.matrixAutoUpdate = false;
      return a;
    });
    this.spheres.frustumCulled = this.cloud.frustumCulled = false;
    this.scene.add(this.overlay, this.ghost, this.cloud, this.found, this.spheres, this.ellipse, ...this.axes);
  }

  /** Shows another simulation, whose boxes may be other sizes. */
  load(sim: Warehouse) {
    for (const { mesh } of this.meshes) {
      mesh.geometry.dispose();
      this.scene.remove(mesh);
    }
    this.meshes = [];
    this.addModel(sim);
  }

  private addModel(sim: Warehouse) {
    const { model } = sim;
    const card = new THREE.MeshStandardMaterial({ map: cardboard(), roughness: 0.92 });
    for (let id = 0; id < model.ngeom; id++) {
      const name: string = model.geom(id).name;
      const [a, b, c]: number[] = Array.from(model.geom_size.subarray(3 * id, 3 * id + 3));
      const rgba: number[] = Array.from(model.geom_rgba.subarray(4 * id, 4 * id + 4));
      if (name === 'floor' || rgba[3] === 0) continue;
      const type = model.geom_type[id];
      let shape: THREE.BufferGeometry;
      if (type === BOX) shape = new RoundedBoxGeometry(2 * a, 2 * b, 2 * c, 3, Math.min(name.startsWith('box') ? 0.006 : 0.035, a, b, c));
      else if (type === CAPSULE) shape = new THREE.CapsuleGeometry(a, 2 * b, 8, 28).rotateX(Math.PI / 2);
      else if (type === CYLINDER) shape = new THREE.CylinderGeometry(a, a, 2 * b, 40).rotateX(Math.PI / 2);
      else continue;
      const color = new THREE.Color().setRGB(rgba[0], rgba[1], rgba[2], THREE.SRGBColorSpace);
      const glow = name === 'look_lens' || name === 'look_stripe';
      const material = name.startsWith('box')
        ? card
        : new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.12, emissive: glow ? color : 0x000000, emissiveIntensity: glow ? 0.8 : 0 });
      const mesh = new THREE.Mesh(shape, material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
      this.meshes.push({ mesh, id });
    }
  }

  private addRoom() {
    const standard = (color: number, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = mesh.castShadow = true;
      this.scene.add(mesh);
      return mesh;
    };
    add(new THREE.PlaneGeometry(2 * ROOM.x, 2 * ROOM.y), new THREE.MeshStandardMaterial({ map: concrete(), roughness: 0.75 }), 0, 0, 0).castShadow = false;
    add(new THREE.PlaneGeometry(60, 60), standard(0x3a414c), 0, 0, -0.01).castShadow = false;

    // Low walls that carry the localization markers.
    const wall = standard(0xdfe4ea);
    const H = 0.62;
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(2 * ROOM.x + 0.16, 0.08, H), wall, 0, s * (ROOM.y + 0.04), H / 2);
      add(new THREE.BoxGeometry(0.08, 2 * ROOM.y, H), wall, s * (ROOM.x + 0.04), 0, H / 2);
    }
    MARKERS.forEach(([x, y], i) => {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshStandardMaterial({ map: marker(i), side: THREE.DoubleSide, roughness: 0.6 }));
      const side = Math.abs(y) === ROOM.y;
      plate.position.set(side ? x : x - Math.sign(x) * 0.006, side ? y - Math.sign(y) * 0.006 : y, 0.36);
      plate.up.set(0, 0, 1);
      plate.lookAt(side ? x : 0, side ? 0 : y, 0.36);
      this.scene.add(plate);
    });

    // The rack: posts, and boxes that are only for show.
    for (const x of [-0.27, 0.27]) for (const y of [-0.92, 0, 0.92]) add(new THREE.BoxGeometry(0.05, 0.05, 1.8), standard(0x24549c, 0.5), x, y, 0.9);
    const card = new THREE.MeshStandardMaterial({ map: cardboard(), roughness: 0.92 });
    [[0.12, 5], [0.55, 4], [0.98, 5], [1.38, 3]].forEach(([z, n], row) => {
      for (let k = 0; k < n; k++) {
        const h = 0.2 + 0.05 * ((k * 7 + row * 3) % 3);
        add(new RoundedBoxGeometry(0.42, 0.27, h, 2, 0.006), card, 0.02 * ((k + row) % 3) - 0.02, -0.72 + (k * 1.44) / (n - 1), z + 0.02 + h / 2);
      }
    });

    // The moving belt surface.
    add(new THREE.PlaneGeometry(2 * BELT.half - 0.08, BELT.to - BELT.from - 0.02), new THREE.MeshStandardMaterial({ map: this.belt, roughness: 0.9 }), BELT.x, (BELT.from + BELT.to) / 2, BELT.top + 0.002).castShadow = false;
  }

  private drawPlans(sim: Warehouse) {
    const { basePath, tree, armPath, rawPath } = sim.view;
    const key = this.layers.plans ? [basePath.length, basePath[0], tree.length, armPath[0], armPath.at(-1)].join('|') : '';
    if (key === this.planKey) return;
    this.planKey = key;
    for (const child of [...this.overlay.children] as THREE.Mesh[]) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
      this.overlay.remove(child);
    }
    if (!this.layers.plans) return;
    const tube = (points: number[][], radius: number, color: number, opacity = 1, onTop = true) => {
      if (points.length < 2) return;
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
      const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: !onTop, toneMapped: false });
      this.overlay.add(new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 6, radius, 8), material));
    };
    tube(basePath.map(([x, y]) => [x, y, 0.02]), 0.016, BLUE, 0.85, false);
    if (tree.length) {
      const g = new THREE.BufferGeometry().setFromPoints(tree.flatMap(([a, b]) => [new THREE.Vector3(...a), new THREE.Vector3(...b)]));
      this.overlay.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthTest: false })));
    }
    tube(rawPath, 0.004, 0xffd166, 0.8);
    tube(armPath, 0.011, ORANGE);
  }

  private drawLayers(sim: Warehouse) {
    // Camera points, and the boxes worked out from them.
    this.cloud.visible = this.found.visible = this.layers.camera;
    if (this.seen !== sim.detections) {
      this.seen = sim.detections;
      this.cloud.geometry.dispose();
      this.cloud.geometry = new THREE.BufferGeometry().setFromPoints(sim.cloud.map((p) => new THREE.Vector3(...p)));
      for (const child of [...this.found.children] as THREE.LineSegments[]) {
        child.geometry.dispose();
        this.found.remove(child);
      }
      for (const b of sim.detections) {
        const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(2 * b.half[0], 2 * b.half[1], 2 * b.half[2]));
        const line = new THREE.LineSegments(edges, this.outline);
        line.position.set(...b.center);
        line.rotation.z = b.yaw;
        this.found.add(line);
      }
    }

    this.spheres.visible = this.layers.spheres;
    if (this.layers.spheres) {
      const list = sim.collisionSpheres().slice(0, 80);
      list.forEach(({ p, r }, i) => this.spheres.setMatrixAt(i, this.pose.makeScale(r, r, r).setPosition(...p)));
      this.spheres.count = list.length;
      this.spheres.instanceMatrix.needsUpdate = true;
    }

    const fs = this.layers.frames ? frames(sim.believed) : [];
    this.axes.forEach((a, i) => {
      a.visible = i >= 2 && this.layers.frames;
      if (!a.visible) return;
      const { p, R } = fs[i];
      a.matrix.set(R[0], R[1], R[2], p[0], R[3], R[4], R[5], p[1], R[6], R[7], R[8], p[2], 0, 0, 0, 1);
      a.matrixWorldNeedsUpdate = true;
    });

    this.ellipse.visible = this.layers.uncertainty;
    if (this.layers.uncertainty) {
      const [[a, b], [, c]] = sim.ekf.P;
      const mid = (a + c) / 2;
      const spread = Math.hypot((a - c) / 2, b);
      const size = (v: number) => 3 * UNCERTAINTY_SCALE * Math.sqrt(Math.max(1e-10, v));
      this.ellipse.scale.set(size(mid + spread), size(mid - spread), 1);
      this.ellipse.rotation.z = Math.atan2(2 * b, a - c) / 2;
      this.ellipse.position.set(sim.ekf.x[0], sim.ekf.x[1], 0.012);
    }
  }

  /** Draws the current state. `width` and `height` are in CSS pixels. */
  render(sim: Warehouse, width: number, height: number) {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const size = this.renderer.getSize(new THREE.Vector2());
    if (size.x !== width || size.y !== height || this.renderer.getPixelRatio() !== ratio) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(width, height, false);
      this.camera.aspect = width / height;
      // Keep the whole room in view on narrow screens.
      this.camera.fov = width / height > 1.4 ? 42 : 56;
      this.camera.updateProjectionMatrix();
    }
    const { geom_xpos: p, geom_xmat: m } = sim.data;
    for (const { mesh, id } of this.meshes) {
      const a = 3 * id;
      const r = 9 * id;
      this.pose.set(m[r], m[r + 1], m[r + 2], p[a], m[r + 3], m[r + 4], m[r + 5], p[a + 1], m[r + 6], m[r + 7], m[r + 8], p[a + 2], 0, 0, 0, 1);
      mesh.matrix.copy(this.pose);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.visible = p[a] < ROOM.x + 1; // delivered boxes are parked far away
    }
    this.belt.offset.y = -((sim.time * BELT.speed * this.belt.repeat.y) / (BELT.to - BELT.from)) % 1;
    const [x, y, yaw] = sim.ekf.x;
    this.ghost.visible = this.layers.plans;
    this.ghost.position.set(x, y, 0.2);
    this.ghost.rotation.set(0, 0, yaw);
    this.drawPlans(sim);
    this.drawLayers(sim);
    if (this.follow) {
      const move = new THREE.Vector3(x, y, 0.7).sub(this.controls.target).multiplyScalar(0.08);
      this.controls.target.add(move);
      this.camera.position.add(move);
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.lookPass.render(this.renderer, this.look, this.day);
  }

  dispose() {
    this.controls.dispose();
    this.lookPass.dispose();
    this.renderer.dispose();
  }
}
