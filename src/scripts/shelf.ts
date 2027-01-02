/**
 * Moves the 3D books. On the Bookshelf page (covers out), the book under the
 * pointer lifts off the shelf and turns with it. On the home page (spines out),
 * it slides out and turns to show its cover.
 */
export function moveBooks(shelf: HTMLElement) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spines = shelf.classList.contains('spines');
  const narrow = matchMedia('(max-width: 640px)'); // spines stay spines on phones
  const caption = spines ? shelf.parentElement?.querySelector<HTMLElement>('.shelf-caption') : null;
  const px = (el: HTMLElement, name: string) => parseFloat(el.style.getPropertyValue(name));

  const books = [...shelf.querySelectorAll<HTMLElement>('.b3')].map((el) => ({
    el,
    solid: el.querySelector<HTMLElement>('.b3-solid')!,
    w: px(el, '--w'),
    d: px(el, '--d'),
    // Each value moves toward its goal.
    now: { out: 0, x: 0, y: 0 },
    goal: { out: 0, x: 0, y: 0 },
  }));
  if (!books.length) return;
  type Moving = (typeof books)[number];

  function draw() {
    for (const { el, solid, w, d, now } of books) {
      const e = now.out * now.out * (3 - 2 * now.out);
      if (spines) {
        el.style.width = `${d + (w * 0.97 + 14 - d) * e}px`;
        solid.style.transform = `translateZ(${-w / 2 + ((w - d) / 2) * e}px) rotateX(${-now.y * 5 * e}deg) rotateY(${90 - 72 * e + now.x * 16 * e}deg)`;
      } else {
        solid.style.transform = `translateY(${-14 * e}px) translateZ(${-d / 2 + 46 * e}px) rotateX(${-now.y * 12 * e}deg) rotateY(${20 * (1 - e) + now.x * 34 * e}deg)`;
      }
      el.style.zIndex = now.out > 0.02 ? '2' : '';
    }
  }

  let frame = 0;
  let last = 0;
  function step(time: number) {
    const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
    const f = still ? 1 : 1 - Math.exp(-dt * 9); // the same speed on any screen
    last = time;
    let moving = false;
    for (const { now, goal } of books) {
      for (const k of ['out', 'x', 'y'] as const) {
        const left = goal[k] - now[k];
        if (Math.abs(left) > 0.001) {
          now[k] += left * f;
          moving = true;
        } else now[k] = goal[k];
      }
    }
    draw();
    frame = moving ? requestAnimationFrame(step) : 0;
  }
  const go = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };

  function pull(book: Moving) {
    if (spines && narrow.matches) return;
    for (const b of books) b.goal = b === book ? { ...b.goal, out: 1 } : { out: 0, x: 0, y: 0 };
    if (caption) {
      caption.querySelector('[data-title]')!.textContent = book.el.dataset.title!;
      caption.querySelector('[data-authors]')!.textContent = book.el.dataset.authors!;
    }
    go();
  }

  for (const b of books) {
    const rest = () => {
      b.goal = { out: spines ? b.goal.out : 0, x: 0, y: 0 };
      go();
    };
    let wasOut = true;
    b.el.addEventListener('pointerdown', () => (wasOut = b.goal.out === 1));
    b.el.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && pull(b));
    b.el.addEventListener('focus', () => pull(b));
    b.el.addEventListener('pointermove', (e) => {
      if (still || e.pointerType === 'touch') return;
      const r = b.el.getBoundingClientRect();
      const across = (at: number, from: number, size: number) => Math.max(-1, Math.min(1, ((at - from) / size) * 2 - 1));
      b.goal.x = across(e.clientX, r.left, r.width);
      b.goal.y = across(e.clientY, r.top, r.height);
      go();
    });
    b.el.addEventListener('pointerleave', rest);
    b.el.addEventListener('blur', rest);
    b.el.addEventListener('click', (e) => {
      // On touch screens, the first tap turns a spine to its cover and the second opens the book.
      if (spines && (e as PointerEvent).pointerType === 'touch' && !wasOut && !narrow.matches) {
        e.preventDefault();
        pull(b);
      }
    });
  }

  const settle = () => {
    if (spines) books.forEach((b, i) => (b.now.out = b.goal.out = i === 0 && !narrow.matches ? 1 : 0));
    draw();
  };
  narrow.addEventListener('change', settle);
  settle();
}
