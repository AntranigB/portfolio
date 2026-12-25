/* Decorative motion: a circuit trace that follows scrolling, tilting cards, and an ECG illustration.
   With reduced motion on, the trace is already complete and nothing else moves. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, name, parent) => { const node = document.createElementNS(NS, tag); node.setAttribute('class', name); parent.append(node); return node; };

  // Turn corner points into a path with 45-degree bends, like a real circuit board.
  function chamfer(points, size = 14) {
    let d = `M${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length - 1; i++) {
      const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
      const before = Math.hypot(b.x - a.x, b.y - a.y), after = Math.hypot(c.x - b.x, c.y - b.y);
      const cut = Math.min(size, before / 2, after / 2);
      if (!before || !after) continue;
      d += ` L${b.x + (a.x - b.x) / before * cut} ${b.y + (a.y - b.y) / before * cut} L${b.x + (c.x - b.x) / after * cut} ${b.y + (c.y - b.y) / after * cut}`;
    }
    const end = points[points.length - 1];
    return d + ` L${end.x} ${end.y}`;
  }

  // plan() returns {points, stops:[{x, y, stub, element}]} in the host's own coordinates.
  function circuit(host, plan) {
    const svg = make('svg', 'circuit', host);
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    let total = 0, drawn = 0, goal = 0, frame = 0, samples = [], stops = [], line, tip;
    function layout() {
      svg.replaceChildren();
      const {points, stops: planned} = plan();
      svg.setAttribute('width', host.clientWidth); svg.setAttribute('height', host.clientHeight);
      const d = chamfer(points);
      make('path', 'circuit-base', svg).setAttribute('d', d);
      line = make('path', 'circuit-live', svg); line.setAttribute('d', d);
      total = line.getTotalLength(); line.style.strokeDasharray = total;
      samples = Array.from({length: Math.ceil(total / 8) + 1}, (_, i) => { const at = Math.min(total, i * 8), p = line.getPointAtLength(at); return {at, x: p.x, y: p.y}; });
      stops = planned.map(stop => {
        const near = samples.reduce((best, p) => Math.hypot(p.x - stop.x, p.y - stop.y) < Math.hypot(best.x - stop.x, best.y - stop.y) ? p : best);
        const group = make('g', 'circuit-stop', svg);
        if (stop.stub) make('path', 'circuit-stub', group).setAttribute('d', `M${stop.x} ${stop.y}V${stop.stub}`);
        const pad = make('circle', 'circuit-pad', group); pad.setAttribute('cx', stop.x); pad.setAttribute('cy', stop.y); pad.setAttribute('r', 6);
        return {at: near.at, group, element: stop.element};
      });
      tip = make('circle', 'circuit-tip', svg); tip.setAttribute('r', 4);
      aim(); if (reduced.matches) drawn = goal; paint();
    }
    function aim() {
      if (reduced.matches) { goal = total; return; }
      const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
      const focus = innerHeight * .72 - host.getBoundingClientRect().top;
      goal = 0;
      if (atEnd) goal = total; else for (const p of samples) { if (p.y > focus) break; goal = p.at; }
    }
    function paint() {
      line.style.strokeDashoffset = total - drawn;
      const p = line.getPointAtLength(drawn);
      tip.setAttribute('cx', p.x); tip.setAttribute('cy', p.y);
      tip.style.opacity = drawn > 0 && drawn < total ? 1 : 0;
      stops.forEach(stop => { const lit = drawn >= stop.at - 4; stop.group.classList.toggle('lit', lit); stop.element.classList.toggle('circuit-lit', lit); });
    }
    let last = 0;
    function step(now) {
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      const gap = goal - drawn;
      drawn = Math.abs(gap) < 1 ? goal : drawn + gap * (1 - Math.exp(-dt * 5));
      paint(); frame = drawn === goal ? 0 : requestAnimationFrame(step);
    }
    function wake() { aim(); if (reduced.matches) { drawn = goal; paint(); } else if (!frame && drawn !== goal) { last = performance.now(); frame = requestAnimationFrame(step); } }
    addEventListener('scroll', wake, {passive: true});
    reduced.addEventListener('change', wake);
    new ResizeObserver(() => { layout(); wake(); }).observe(host);
  }

  // Portfolio: snake through the gaps between rows, with a pad above every card.
  const grid = document.querySelector('.grid');
  if (grid && !grid.querySelector('.ai-card')) {
    const cards = [...grid.querySelectorAll('.card')];
    circuit(grid, () => {
      const rows = [];
      cards.forEach(card => { const row = rows.at(-1); if (row && Math.abs(row[0].offsetTop - card.offsetTop) < 4) row.push(card); else rows.push([card]); });
      const side = Math.min(20, (innerWidth - grid.clientWidth) / 4), left = -side, right = grid.clientWidth + side;
      const lift = Math.min(20, parseFloat(getComputedStyle(grid).rowGap) / 2 || 12);
      const points = [], stops = [];
      rows.forEach((row, index) => {
        const y = row[0].offsetTop - lift, forward = index % 2 === 0;
        points.push({x: forward ? left : right, y}, {x: forward ? right : left, y});
        (forward ? row : [...row].reverse()).forEach(card => stops.push({x: card.offsetLeft + card.offsetWidth / 2, y, stub: card.offsetTop, element: card}));
      });
      points.push({x: points.at(-1).x, y: grid.clientHeight + lift}, {x: grid.clientWidth / 2, y: grid.clientHeight + lift});
      return {points, stops};
    });
  }

  // Home: run from the photo down the edge of the featured list.
  const featured = document.querySelector('.featured');
  if (featured) circuit(featured, () => {
    const box = featured.getBoundingClientRect(), photo = document.querySelector('.headshot-frame')?.getBoundingClientRect();
    const x = innerWidth > 700 ? 8 : 10, items = [...featured.querySelectorAll('li')];
    const wide = photo && innerWidth > 700;
    const from = wide ? {x: photo.left + photo.width / 2 - box.left, y: photo.bottom - box.top} : {x, y: 4};
    const stops = items.map(item => { const r = item.getBoundingClientRect(); return {x, y: r.top - box.top + 27, element: item}; });
    const bend = from.y + 22;
    return {points: [from, ...(wide ? [{x: from.x, y: bend}, {x, y: bend}] : []), {x, y: stops.at(-1).y}], stops};
  });

  // Cards lean toward a mouse pointer.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) document.querySelectorAll('.grid .card').forEach(card => {
    card.addEventListener('pointermove', event => {
      if (reduced.matches || event.pointerType !== 'mouse') return;
      const box = card.getBoundingClientRect();
      const px = (event.clientX - box.left) / box.width - .5, py = (event.clientY - box.top) / box.height - .5;
      card.style.transform = `perspective(900px) rotateX(${(-py * 9).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });

  // Heart-rate page: a drawn ECG, not recorded data. 5.33% is the study's average increase.
  document.querySelectorAll('[data-ecg]').forEach(figure => {
    const canvas = figure.querySelector('canvas'), ctx = canvas.getContext('2d'), readout = figure.querySelector('.ecg-rate');
    const pause = figure.querySelector('.ecg-pause'), modes = [...figure.querySelectorAll('[data-bpm]')];
    let bpm = Number(modes[0].dataset.bpm), phase = 0, x = 0, last = 0, frame = 0, visible = false, paused = reduced.matches, trail = [];
    const bump = (p, center, width, height) => height * Math.exp(-(((p - center) / width) ** 2));
    const wave = p => bump(p, .2, .028, .13) - bump(p, .335, .009, .14) + bump(p, .36, .011, 1) - bump(p, .387, .011, .27) + bump(p, .62, .048, .26);
    function draw() {
      const w = canvas.width, h = canvas.height, style = getComputedStyle(figure);
      ctx.clearRect(0, 0, w, h); ctx.strokeStyle = style.getPropertyValue('--trace'); ctx.lineWidth = 2.5 * (devicePixelRatio || 1); ctx.lineJoin = 'round';
      ctx.beginPath(); let pen = false;
      trail.forEach((value, i) => { const ahead = (i - x + w) % w; if (value === undefined || ahead < w * .04 && ahead > 0) { pen = false; return; } const y = h * .72 - value * h * .55; if (pen) ctx.lineTo(i, y); else ctx.moveTo(i, y); pen = true; });
      ctx.stroke();
    }
    function advance(seconds) {
      const w = canvas.width, count = Math.max(1, Math.round(seconds * w / 5)), each = seconds / count;
      for (let i = 0; i < count; i++) { phase = (phase + each * bpm / 60) % 1; x = (x + 1) % w; trail[x] = wave(phase); }
    }
    function step(now) { advance(Math.min(.1, Math.max(.001, (now - last) / 1000))); last = now; draw(); frame = requestAnimationFrame(step); }
    function sync() {
      const run = visible && !paused && !document.hidden;
      if (run && !frame) { last = performance.now(); frame = requestAnimationFrame(step); }
      if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
      pause.textContent = paused ? 'Play' : 'Pause';
    }
    function size() { canvas.width = Math.round(canvas.clientWidth * (devicePixelRatio || 1)); canvas.height = Math.round(canvas.clientHeight * (devicePixelRatio || 1)); trail = Array(canvas.width).fill(undefined); x = 0; phase = 0; advance(5); draw(); }
    modes.forEach(button => button.addEventListener('click', () => {
      bpm = Number(button.dataset.bpm); modes.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      readout.textContent = `${bpm.toFixed(1)} bpm`; if (paused) size();
    }));
    pause.addEventListener('click', () => { paused = !paused; sync(); });
    document.addEventListener('visibilitychange', sync);
    new ResizeObserver(size).observe(canvas);
    new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; sync(); }).observe(canvas);
    new MutationObserver(draw).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'data-tropical']});
    sync();
  });
})();
