/**
 * The logo intro on the home page, 5 seconds. The two halves of the nut draw
 * themselves, show changing robot scenes while they slide together, fill with
 * ink, and fly to the logo's place as the page appears dot by dot.
 * Everything is drawn on a coarse grid, so each frame is true 1-bit.
 */
type Point = [number, number];

/** Timeline, in milliseconds. `names` is how long "Jaein" and "Cha" stay beside their halves. */
const T = { draw: 800, cuts: 850, cut: 250, slide: 2850, lock: 3100, fill: 3600, spike: 3850, hold: 4050, drain: 4350, land: 5000, names: 2350 };

/**
 * The scene in each half on each beat, until the fill covers them. Four
 * cuts a second is at most two flashes a second, under the accessibility limit
 * of three.
 */
const CUTS = [
  ['rover', 'humanoid'], ['manipulator', 'team'], ['humanoid', 'rover'], ['team', 'manipulator'],
  ['rover', 'humanoid'], ['manipulator', 'rover'], ['humanoid', 'team'],
  ['rover', 'rover'], ['humanoid', 'humanoid'], ['manipulator', 'manipulator'], ['team', 'team'],
];
/** What to center in each scene, in dots. */
const FOCUS: Record<string, number> = { rover: 415, humanoid: 405, manipulator: 420, team: 235 };
const HORIZON = 167;
type Color = readonly [number, number, number];
const BLACK: Color = [0, 0, 0];
const PAPER: Color = [245, 245, 242];

// The logo's outline, in the same units as src/assets/logo-64.svg.
const arc = (a: number, b: number, n = 60) =>
  Array.from({ length: n + 1 }, (_, i): Point => {
    const r = ((a + ((b - a) * i) / n) * Math.PI) / 180;
    return [42 * Math.cos(r), 42 * Math.sin(r)];
  });
const LEFT: Point[] = [[23.97, -34.48], [58.64, -71.64], [50, -86.6], [-50, -86.6], [-100, 0], [-53.47, 80.6], ...arc(128.2, 304.8)];
/** The right half, with the spike grown by `s` from 0 to 1. */
const rightHalf = (s: number): Point[] => {
  const e = Math.min(1, s * 3);
  const spike: Point[] = s > 0 ? [[64.91 + 39.09 * s, -60.78 - 42.22 * s], [64.91 + 15.09 * e, -60.78 + 26.18 * e]] : [];
  return [[32.74, -26.3], [64.91, -60.78], ...spike, [100, 0], [50, 86.6], [-43.07, 86.6], ...arc(111.8, -38.8)];
};
/** How far the halves start apart: along the cut and across it. */
const APART: Point = [0.682 * 38 + 0.731 * 7, -0.731 * 38 + 0.682 * 7];

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** An 8 by 8 Bayer matrix: the order in which dots turn on. */
const BAYER = Float32Array.from({ length: 64 }, (_, i) => {
  let v = 0;
  for (let bit = 0; bit < 3; bit++) {
    const x = ((i & 7) >> bit) & 1;
    const y = ((i >> 3) >> bit) & 1;
    v += (x ^ y ? (y ? 3 : 2) : y ? 1 : 0) * 4 ** (2 - bit);
  }
  return (v + 0.5) / 64;
});
const threshold = (x: number, y: number) => BAYER[(y & 7) * 8 + (x & 7)];

/** Dots along a closed outline, in order, as x, y pairs. */
function outline(points: Point[], k: number) {
  const dots: number[] = [];
  points.forEach((p, i) => {
    let [x0, y0] = p.map((v) => Math.round(v * k));
    const [x1, y1] = points[(i + 1) % points.length].map((v) => Math.round(v * k));
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    while (x0 !== x1 || y0 !== y1) {
      dots.push(x0, y0);
      const q = 2 * e;
      if (q >= dy) { e += dy; x0 += sx; }
      if (q <= dx) { e += dx; y0 += sy; }
    }
  });
  return dots;
}

/** Dots inside a closed outline, as x, y pairs. */
function inside(points: Point[], k: number) {
  const dots: number[] = [];
  const P = points.map(([x, y]) => [x * k, y * k]);
  const ys = P.map((p) => p[1]);
  for (let y = Math.ceil(Math.min(...ys)); y <= Math.max(...ys); y++) {
    const xs: number[] = [];
    P.forEach(([ax, ay], i) => {
      const [bx, by] = P[(i + 1) % P.length];
      if (ay <= y !== by <= y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i]); x <= xs[i + 1]; x++) dots.push(x, y);
  }
  return dots;
}

/** Loads a scene at one pixel per dot (the files are doubled). */
async function loadScene(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const c = document.createElement('canvas');
  const w = (c.width = image.naturalWidth / 2);
  const h = (c.height = image.naturalHeight / 2);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, w, h);
  return { w, h, data: ctx.getImageData(0, 0, w, h).data };
}

/** Plays the intro over the page. `target` is the logo it lands on. Resolves when it's over. */
export async function playIntro(target: SVGSVGElement, scenes: Record<string, string>) {
  const pics: Record<string, Awaited<ReturnType<typeof loadScene>>> = {};
  const loading = Promise.all(
    // A scene that fails to load just stays empty.
    Object.entries(scenes).map(([name, src]) => loadScene(src).then((p) => (pics[name] = p), () => undefined)),
  );

  const root = document.createElement('div');
  root.className = 'intro';
  root.innerHTML =
    '<canvas aria-hidden="true"></canvas><span class="intro-name">Cha</span><span class="intro-name">Jaein</span>' +
    '<button type="button" class="intro-skip">Skip intro</button>';
  const canvas = root.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  const names = [...root.querySelectorAll<HTMLElement>('.intro-name')];
  const skip = root.querySelector('button')!;
  document.body.append(root);
  target.style.visibility = 'hidden';

  const [INK, BG] = document.documentElement.dataset.theme === 'dark' ? [PAPER, BLACK] : [BLACK, PAPER];
  let W = 0, H = 0, D = 2; // size in dots, and pixels per dot
  let k = 1, cx = 0, cy = 0; // the logo's scale and center
  let buffer: ImageData;
  let halves: { line: number[]; fill: number[] }[];
  const half = (p: Point[]) => ({ line: outline(p, k), fill: inside(p, k) });

  function size() {
    D = innerHeight > 1150 && innerWidth > 1700 ? 3 : 2;
    W = Math.ceil(innerWidth / D);
    H = Math.ceil(innerHeight / D);
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = `${W * D}px`;
    canvas.style.height = `${H * D}px`;
    k = Math.min(1.04, W / 300, H / 270);
    cx = Math.round(W / 2);
    cy = Math.round(H / 2);
    buffer = ctx.createImageData(W, H);
    halves = [half(LEFT), half(rightHalf(0))];
  }

  function put(x: number, y: number, r: number, g: number, b: number) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    buffer.data[i] = r;
    buffer.data[i + 1] = g;
    buffer.data[i + 2] = b;
    buffer.data[i + 3] = 255;
  }

  let flyer: SVGSVGElement | null = null;

  function render(t: number) {
    // The page color, then it dissolves dot by dot to show the page.
    const gone = span(t, T.drain, T.land);
    for (let y = 0, i = 0; y < H; y++) {
      for (let x = 0; x < W; x++, i += 4) {
        buffer.data[i] = BG[0];
        buffer.data[i + 1] = BG[1];
        buffer.data[i + 2] = BG[2];
        buffer.data[i + 3] = gone > threshold(x, y) ? 0 : 255;
      }
    }

    const apart = t < T.lock ? 1 - 0.78 * inOut(span(t, T.draw, T.slide)) - 0.22 * span(t, T.slide, T.lock) ** 3 : 0;
    if (t < T.drain) {
      const spike = 1 - (1 - span(t, T.fill, T.spike)) ** 3;
      const open = span(t, T.draw, T.cuts + 60);
      const fill = t < T.hold ? span(t, T.lock, T.fill) : 1 - span(t, T.hold, T.drain);
      const pair = CUTS[Math.min(CUTS.length - 1, Math.max(0, Math.floor((t - T.cuts) / T.cut)))];
      const shapes = spike > 0 ? [halves[0], half(rightHalf(spike))] : halves;
      shapes.forEach((shape, side) => {
        const dir = side ? 1 : -1;
        const ox = Math.round(cx + dir * APART[0] * apart * k);
        const oy = Math.round(cy + dir * APART[1] * apart * k);
        const pic = t < T.fill ? pics[pair[side]] : undefined;
        const px = Math.round(FOCUS[pair[side]] - cx - (pair[0] === pair[1] ? 0 : dir * 80 * k));
        const py = Math.round(HORIZON - cy - 14 * k);
        for (let i = 0; open > 0 && i < shape.fill.length; i += 2) {
          const x = shape.fill[i] + ox;
          const y = shape.fill[i + 1] + oy;
          const b = threshold(x, y);
          if (fill > b) put(x, y, ...INK);
          else if (pic && open > b) {
            const u = x + px;
            const v = y + py;
            if (u < 0 || v < 0 || u >= pic.w || v >= pic.h) continue;
            const j = (v * pic.w + u) * 4;
            put(x, y, pic.data[j], pic.data[j + 1], pic.data[j + 2]);
          }
        }
        const drawn = Math.floor((shape.line.length / 2) * inOut(span(t, 0, T.draw))) * 2;
        for (let i = 0; i < drawn; i += 2) put(shape.line[i] + ox, shape.line[i + 1] + oy, ...INK);
      });
    }
    ctx.putImageData(buffer, 0, 0);

    names.forEach((name, side) => {
      name.style.visibility = t > 220 && t < T.names ? 'visible' : 'hidden';
      const s = (apart - 1) * (side ? 1 : -1) * k;
      name.style.left = `${((side ? cx + 122 * k : cx - 128 * k) + APART[0] * s) * D}px`;
      name.style.top = `${((side ? cy - 126 * k : cy + 88 * k) + APART[1] * s) * D}px`;
    });

    // The outline shrinks from the center to its place in the page.
    if (t >= T.drain) {
      if (!flyer) {
        flyer = target.cloneNode(true) as SVGSVGElement;
        flyer.querySelector('.sh')?.remove();
        flyer.setAttribute('class', 'intro-flyer');
        flyer.style.visibility = 'visible';
        flyer.querySelectorAll('path').forEach((p) => p.setAttribute('vector-effect', 'non-scaling-stroke'));
        flyer.querySelector('g')!.setAttribute('stroke-width', '1.6');
        root.append(flyer);
      }
      const r = target.getBoundingClientRect();
      const from = k * D;
      const e = inOut(span(t, T.drain, T.land));
      const width = 220 * (from + (r.width / 220 - from) * e);
      const x0 = cx * D - 106 * from;
      const y0 = cy * D - 112 * from;
      flyer.style.width = flyer.style.height = `${width}px`;
      flyer.style.left = `${x0 + (r.left - x0) * e}px`;
      flyer.style.top = `${y0 + (r.top - y0) * e}px`;
    }
    skip.style.visibility = t < T.drain ? 'visible' : 'hidden';
  }

  return new Promise<void>((resolve) => {
    let over = false;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish();
    function finish() {
      if (over) return;
      over = true;
      removeEventListener('resize', size);
      removeEventListener('keydown', onKey);
      root.remove();
      target.style.visibility = '';
      // The logo's shading settles in last.
      target.querySelector('.sh')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'steps(4)' });
      resolve();
    }
    addEventListener('resize', size);
    addEventListener('keydown', onKey);
    skip.addEventListener('click', finish);
    size();
    render(0);
    void loading.then(() => {
      let start = 0;
      const step = (now: number) => {
        if (over) return;
        start ||= now;
        if (now - start >= T.land) return finish();
        render(now - start);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  });
}
