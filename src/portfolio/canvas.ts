/** Shared canvas helpers for the portfolio demos. */

/**
 * Reads theme colors. Canvas can't use CSS custom properties, so each one is resolved through a hidden element's color.
 */
export function colorReader(root: HTMLElement) {
  const probe = document.createElement('span');
  probe.hidden = true;
  root.append(probe);
  return (name: string) => {
    probe.style.color = `var(${name})`;
    return getComputedStyle(probe).color;
  };
}

/** Sizes a canvas for the screen's pixel density and returns its context. */
export function fitCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/**
 * A fill made of 2-pixel square dots: 'open' fills a quarter of the area,
 * 'closed' is an even checkerboard.
 */
export function dots(ctx: CanvasRenderingContext2D, color: string, density: 'open' | 'closed') {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 4;
  const t = tile.getContext('2d')!;
  t.fillStyle = color;
  t.fillRect(2, 0, 2, 2);
  if (density === 'closed') t.fillRect(0, 2, 2, 2);
  return ctx.createPattern(tile, 'repeat')!;
}

/** Redraws when the element's width or the Blue switch changes. */
export function redrawOn(element: HTMLElement, draw: () => void) {
  let width = 0;
  new ResizeObserver(() => {
    if (element.clientWidth === width) return;
    width = element.clientWidth;
    draw();
  }).observe(element);
  window.addEventListener('themechange', draw);
}
