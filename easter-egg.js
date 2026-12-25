/* Hidden beach-cleanup game. No requests are sent by the site.
   Open it with the Konami code, or by tapping the home page photo five times. */
(() => {
  const sequence = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  const W = 480, H = 300, SHORE = 52, ROUND = 30, SPEED = 190;
  const COLORS = ['#e2574c','#2f7fd1','#f4f7fa','#8a4fc4'];
  let entered = [], lastKeyAt = 0, panel, game;

  function createGame(canvas, status, start) {
    const ctx = canvas.getContext('2d');
    const keys = new Set();
    let rover, litter, crabs, score, left, target, frame = 0, last = 0, wave = 0, stun = 0;
    const read = () => { try { return Number(localStorage.getItem('portfolio-rover-best')) || 0; } catch { return 0; } };
    const save = value => { try { localStorage.setItem('portfolio-rover-best', String(value)); } catch {} };
    const spot = () => ({x: 24 + Math.random() * (W - 48), y: SHORE + 26 + Math.random() * (H - SHORE - 50), color: COLORS[Math.floor(Math.random() * COLORS.length)]});
    function reset() {
      rover = {x: W / 2, y: H / 2 + 30, angle: 0};
      litter = Array.from({length: 7}, spot);
      crabs = [{x: 60, y: 110, v: 62}, {x: W - 70, y: 235, v: -78}];
      score = 0; left = ROUND; target = null; stun = 0; keys.clear();
    }
    function draw() {
      ctx.fillStyle = '#ecd6a4'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#dcc188';
      for (let i = 0; i < 70; i++) ctx.fillRect((i * 83) % W, SHORE + 14 + (i * 47) % (H - SHORE - 14), 2, 2);
      ctx.fillStyle = '#3aa6c4'; ctx.beginPath(); ctx.moveTo(0, 0);
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, SHORE - 6 + Math.sin(x / 34 + wave) * 5);
      ctx.lineTo(W, 0); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath();
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, SHORE - 5 + Math.sin(x / 34 + wave) * 5);
      ctx.stroke();
      litter.forEach(item => {
        ctx.fillStyle = item.color; ctx.strokeStyle = '#4a4030'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.rect(item.x - 4, item.y - 6, 8, 13); ctx.rect(item.x - 2, item.y - 10, 4, 4); ctx.fill(); ctx.stroke();
      });
      ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      crabs.forEach(crab => ctx.fillText('🦀', crab.x, crab.y));
      ctx.save(); ctx.translate(rover.x, rover.y); ctx.rotate(rover.angle); ctx.globalAlpha = stun > 0 ? .55 : 1;
      ctx.fillStyle = '#23272d'; [[-15,-15],[5,-15],[-15,10],[5,10]].forEach(([x, y]) => ctx.fillRect(x, y, 11, 6));
      ctx.fillStyle = '#c9d0d8'; ctx.fillRect(-17, -10, 34, 21);
      ctx.fillStyle = '#1c4a86'; ctx.fillRect(-13, -7, 21, 15);
      ctx.strokeStyle = '#7fb2ea'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-6,-7); ctx.lineTo(-6,8); ctx.moveTo(1,-7); ctx.lineTo(1,8); ctx.moveTo(-13,.5); ctx.lineTo(8,.5); ctx.stroke();
      ctx.fillStyle = '#e2574c'; ctx.fillRect(14, -12, 5, 25); ctx.restore();
      ctx.fillStyle = '#10212c'; ctx.font = '600 17px sans-serif';
      ctx.textAlign = 'left'; ctx.fillText('Plastic: ' + score, 12, 17);
      ctx.textAlign = 'right'; ctx.fillText(Math.ceil(left) + ' s', W - 12, 17);
    }
    function step(now) {
      const dt = Math.min(Math.max(0, now - last) / 1000, .25); last = now;
      wave += dt * 1.6; left = Math.max(0, left - dt); stun = Math.max(0, stun - dt);
      let dx = Number(keys.has('right')) - Number(keys.has('left')), dy = Number(keys.has('down')) - Number(keys.has('up'));
      if (dx || dy) target = null;
      else if (target && Math.hypot(target.x - rover.x, target.y - rover.y) > 5) { dx = target.x - rover.x; dy = target.y - rover.y; }
      const length = Math.hypot(dx, dy);
      if (length && !stun) {
        rover.angle = Math.atan2(dy, dx);
        rover.x = Math.min(W - 20, Math.max(20, rover.x + dx / length * SPEED * dt));
        rover.y = Math.min(H - 20, Math.max(SHORE + 18, rover.y + dy / length * SPEED * dt));
      }
      litter = litter.map(item => { if (Math.hypot(item.x - rover.x, item.y - rover.y) > 23) return item; score++; return spot(); });
      crabs.forEach(crab => {
        crab.x += crab.v * dt;
        if (crab.x < 18 || crab.x > W - 18) { crab.v *= -1; crab.x = Math.min(W - 18, Math.max(18, crab.x)); }
        if (!stun && Math.hypot(crab.x - rover.x, crab.y - rover.y) < 25) { stun = .9; score = Math.max(0, score - 1); rover.y = Math.min(H - 20, Math.max(SHORE + 18, rover.y + (rover.y >= crab.y ? 34 : -34))); }
      });
      draw();
      if (left > 0) { frame = requestAnimationFrame(step); return; }
      frame = 0;
      const best = Math.max(read(), score); save(best);
      status.textContent = `Time! The rover picked up ${score} ${score === 1 ? 'piece' : 'pieces'} of plastic. Your best is ${best}.`;
      start.textContent = 'Play again'; start.hidden = false; start.focus();
    }
    const names = {arrowup:'up', w:'up', arrowdown:'down', s:'down', arrowleft:'left', a:'left', arrowright:'right', d:'right'};
    const aim = event => { const box = canvas.getBoundingClientRect(); target = {x: (event.clientX - box.left) / box.width * W, y: (event.clientY - box.top) / box.height * H}; };
    canvas.addEventListener('pointerdown', event => { if (frame) { event.preventDefault(); aim(event); } });
    canvas.addEventListener('pointermove', event => { if (frame && (event.buttons || event.pointerType === 'mouse')) aim(event); });
    const key = (event, down) => {
      const name = names[event.key.toLowerCase()];
      if (!name || !frame || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault(); if (down) keys.add(name); else keys.delete(name);
    };
    panel.addEventListener('keydown', event => key(event, true));
    panel.addEventListener('keyup', event => key(event, false));
    const scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * scale; canvas.height = H * scale; ctx.scale(scale, scale);
    reset(); draw();
    return {
      play() { cancelAnimationFrame(frame); reset(); start.hidden = true; status.textContent = 'Collect the plastic. Dodge the crabs!'; canvas.focus(); last = performance.now(); frame = requestAnimationFrame(step); },
      stop() { cancelAnimationFrame(frame); frame = 0; keys.clear(); start.hidden = false; }
    };
  }

  function open() {
    if (document.querySelector('dialog[open]')) return;
    if (!panel) {
      panel = document.createElement('dialog');
      panel.className = 'easter-egg';
      panel.setAttribute('aria-labelledby', 'easter-egg-title');
      panel.innerHTML = '<h2 id="easter-egg-title">You found the beach! 🥚</h2><p>My Nexus team built a rover to clean plastic off beaches. You have 30 seconds to drive it.</p><canvas class="egg-game" tabindex="0" role="img" aria-label="Beach cleanup game. Steer the rover with the arrow keys."></canvas><p class="egg-status" role="status">Use the arrow keys, your mouse, or your finger.</p><div class="egg-actions"><button type="button" class="egg-play">Start driving</button><button type="button" class="egg-close">Back to exploring</button></div><p class="egg-email-note"><a class="egg-email">Tell me you found it ✉</a></p>';
      const email = document.querySelector('footer a[href^="mailto:"]')?.getAttribute('href')?.slice(7).split('?')[0] || 'ab2864@cornell.edu';
      panel.querySelector('.egg-email').href = 'mailto:' + email + '?subject=' + encodeURIComponent('I found your portfolio Easter egg!') + '&body=' + encodeURIComponent('Hi Antranig,\n\nI found the hidden rover game on your portfolio! :)\n\n');
      document.body.append(panel);
      const start = panel.querySelector('.egg-play');
      game = createGame(panel.querySelector('canvas'), panel.querySelector('.egg-status'), start);
      start.addEventListener('click', () => game.play());
      panel.querySelector('.egg-close').addEventListener('click', () => panel.close());
      panel.addEventListener('close', () => game.stop());
    }
    const opener = document.activeElement;
    panel.addEventListener('close', () => opener?.focus?.(), {once: true});
    panel.showModal();
    panel.querySelector('.egg-play').focus();
  }

  document.addEventListener('keydown', event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (event.target.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]')) { entered = []; return; }
    const now = Date.now();
    if (now - lastKeyAt > 10000) entered = [];
    lastKeyAt = now;
    entered.push(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    while (entered.length && !entered.every((value, index) => value === sequence[index])) entered.shift();
    if (entered.length !== sequence.length) return;
    entered = [];
    open();
  });

  // Phones have no arrow keys: five quick taps on the home photo also work.
  const photo = document.querySelector('.home .headshot-frame');
  let taps = 0, lastTapAt = 0;
  photo?.addEventListener('click', () => {
    const now = Date.now();
    taps = now - lastTapAt < 1200 ? taps + 1 : 1;
    lastTapAt = now;
    photo.classList.remove('egg-wiggle'); void photo.offsetWidth; photo.classList.add('egg-wiggle');
    if (taps >= 5) { taps = 0; open(); }
  });
})();
