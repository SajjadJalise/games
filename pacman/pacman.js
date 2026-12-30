'use strict';
/* Pac-Man '80 — arcade tribute, hand-built. Type "pacman" in the terminal. */
(function () {
  var canvas = document.getElementById('pacCanvas');
  var overlay = document.getElementById('pacOverlay');
  if (!canvas || !overlay) return;
  var ctx = canvas.getContext('2d');
  var TILE = 20, COLS = 28, ROWS = 31, W = COLS * TILE, H = ROWS * TILE + 40;
  canvas.width = W; canvas.height = H;
  var MAP = [
    '############################',
    '#............##............#',
    '#.####.#####.##.#####.####.#',
    '#o####.#####.##.#####.####o#',
    '#.####.#####.##.#####.####.#',
    '#..........................#',
    '#.####.##.########.##.####.#',
    '#.####.##.########.##.####.#',
    '#......##....##....##......#',
    '######.##### ## #####.######',
    '######.##### ## #####.######',
    '######.##          ##.######',
    '######.## ###--### ##.######',
    '######.## #      # ##.######',
    '      .   #      #   .      ',
    '######.## #      # ##.######',
    '######.## ######## ##.######',
    '######.##          ##.######',
    '######.## ######## ##.######',
    '######.##### ## #####.######',
    '#............##............#',
    '#.####.#####.##.#####.####.#',
    '#.####.#####.##.#####.####.#',
    '#o..##.......  .......##..o#',
    '###.##.##.########.##.##.###',
    '###.##.##.########.##.##.###',
    '#......##....##....##......#',
    '#.##########.##.##########.#',
    '#.##########.##.##########.#',
    '#..........................#',
    '############################'
  ];
  var DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  var pellets, pac, ghosts, score, lives, level, state, frightT, fruit, running = false, raf, lastT = 0, msg = '', msgT = 0;
  function tile(x, y) {
    if (y === 14 && (x < 0 || x >= COLS)) return ' ';
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
    return MAP[y][x];
  }
  function walkable(x, y, ghost) {
    var t = tile(x, y);
    if (t === '#') return false;
    if (t === '-' && !ghost) return false;
    return true;
  }
  function reset(full) {
    pellets = {};
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var t = MAP[y][x];
      if (t === '.' || t === 'o') pellets[x + ',' + y] = t;
    }
    pac = { x: 14, y: 23.5, dir: 'left', want: 'left', speed: 7.2, mouth: 0 };
    ghosts = [
      { name: 'blinky', color: '#ff0000', x: 14, y: 11.5, dir: 'left', home: [25, 0], out: true, delay: 0 },
      { name: 'pinky', color: '#ffb8ff', x: 14, y: 14.5, dir: 'up', home: [2, 0], out: false, delay: 1 },
      { name: 'inky', color: '#00ffff', x: 12, y: 14.5, dir: 'up', home: [27, 30], out: false, delay: 3 },
      { name: 'clyde', color: '#ffb847', x: 16, y: 14.5, dir: 'up', home: [0, 30], out: false, delay: 5 }
    ];
    frightT = 0; fruit = null;
    if (full) { score = 0; lives = 3; level = 1; }
    state = 'ready'; msg = 'READY!'; msgT = 1.6;
    if (window.__pacScoreStart) window.__pacScoreStart();
  }
  function center(e) { return Math.abs(e.x - Math.round(e.x)) < 0.08 && Math.abs(e.y - Math.round(e.y)) < 0.08; }
  function move(e, dt, speed, ghost) {
    var d = DIRS[e.dir];
    var nx = e.x + d[0] * speed * dt, ny = e.y + d[1] * speed * dt;
    var tx = Math.round(nx + d[0] * 0.45), ty = Math.round(ny + d[1] * 0.45);
    if (!walkable(tx, ty, ghost)) {
      e.x = Math.round(e.x); e.y = Math.round(e.y); return false;
    }
    e.x = nx; e.y = ny;
    if (e.x < -0.5) e.x = COLS - 0.5;
    if (e.x > COLS - 0.5) e.x = -0.5;
    return true;
  }
  function ghostTarget(g) {
    if (frightT > 0) return [Math.random() * COLS, Math.random() * ROWS];
    var scatter = (performance.now() / 1000 % 27) > 20;
    if (scatter) return g.home;
    if (g.name === 'blinky') return [pac.x, pac.y];
    if (g.name === 'pinky') { var d = DIRS[pac.dir]; return [pac.x + d[0] * 4, pac.y + d[1] * 4]; }
    if (g.name === 'inky') return [pac.x + (pac.x - ghosts[0].x), pac.y + (pac.y - ghosts[0].y)];
    return Math.hypot(g.x - pac.x, g.y - pac.y) > 8 ? [pac.x, pac.y] : g.home;
  }
  function update(dt) {
    if (msgT > 0) msgT -= dt;
    if (state === 'ready') { if (msgT <= 0) state = 'playing'; return; }
    if (state !== 'playing') return;
    if (frightT > 0) frightT -= dt;
    /* pac turn */
    if (pac.want !== pac.dir && center(pac)) {
      var d = DIRS[pac.want];
      if (walkable(Math.round(pac.x) + d[0], Math.round(pac.y) + d[1], false)) {
        pac.x = Math.round(pac.x); pac.y = Math.round(pac.y); pac.dir = pac.want;
      }
    }
    if (move(pac, dt, pac.speed, false)) pac.mouth += dt * 14;
    var key = Math.round(pac.x) + ',' + Math.round(pac.y);
    if (pellets[key] && Math.hypot(pac.x - Math.round(pac.x), pac.y - Math.round(pac.y)) < 0.4) {
      if (pellets[key] === 'o') { score += 50; frightT = 7; ghosts.forEach(function (g) { g.eaten = false; }); }
      else score += 10;
      delete pellets[key];
      var left = Object.keys(pellets).length;
      if (left === 170 || left === 70) fruit = { x: 14, y: 17.5, t: 9 };
      if (left === 0) { level++; reset(false); msg = 'LEVEL ' + level; return; }
    }
    if (fruit) {
      fruit.t -= dt; if (fruit.t <= 0) fruit = null;
      else if (Math.hypot(pac.x - fruit.x, pac.y - fruit.y) < 0.6) { score += 100 * level; fruit = null; }
    }
    ghosts.forEach(function (g) {
      if (!g.out) {
        g.delay -= dt;
        g.y = 14.5 + Math.sin(performance.now() / 180 + g.x) * 0.18;
        if (g.delay <= 0) { g.x = 14; g.y = 11.5; g.out = true; g.dir = Math.random() < 0.5 ? 'left' : 'right'; }
        return;
      }
      if (center(g)) {
        g.x = Math.round(g.x); g.y = Math.round(g.y);
        var target = g.eaten ? [14, 11] : ghostTarget(g);
        var best = null, bestD = 1e9;
        Object.keys(DIRS).forEach(function (dn) {
          var dd = DIRS[dn];
          if (dd[0] === -DIRS[g.dir][0] && dd[1] === -DIRS[g.dir][1]) return;
          var tx = g.x + dd[0], ty = g.y + dd[1];
          if (!walkable(tx, ty, g.eaten)) return;
          var dist = Math.hypot(tx - target[0], ty - target[1]) + (frightT > 0 && !g.eaten ? Math.random() * 6 : 0);
          if (dist < bestD) { bestD = dist; best = dn; }
        });
        if (best) g.dir = best;
        if (g.eaten && g.x === 14 && g.y === 11) { g.eaten = false; g.out = false; g.delay = 0.5; g.x = 14; g.y = 14.5; }
      }
      move(g, dt, g.eaten ? 13 : (frightT > 0 ? 4.6 : 6.7 + level * 0.25), g.eaten);
      if (Math.hypot(g.x - pac.x, g.y - pac.y) < 0.62) {
        if (frightT > 0 && !g.eaten) { g.eaten = true; score += 200; }
        else if (!g.eaten) {
          lives--;
          if (lives < 0) {
            state = 'over';
            if (window.__pacGameOver) window.__pacGameOver(score);
          } else { var s = score, l = lives, lv = level; reset(false); score = s; lives = l; level = lv; }
        }
      }
    });
  }
  function draw() {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.font = 'bold 17px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
    ctx.fillText('SCORE ' + score, 10, 24);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffb8ff';
    ctx.fillText('LEVEL ' + level, W / 2, 24);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffe600';
    ctx.fillText('●'.repeat(Math.max(0, lives)), W - 10, 24);
    var oy = 40;
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      if (MAP[y][x] === '#') {
        ctx.strokeStyle = '#2121ff'; ctx.lineWidth = 2;
        ctx.strokeRect(x * TILE + 3.5, oy + y * TILE + 3.5, TILE - 7, TILE - 7);
      } else if (MAP[y][x] === '-') {
        ctx.fillStyle = '#ffb8de'; ctx.fillRect(x * TILE, oy + y * TILE + 9, TILE, 3);
      }
    }
    Object.keys(pellets).forEach(function (k) {
      var p = k.split(','), x = +p[0], y = +p[1];
      ctx.fillStyle = '#ffb8ae';
      ctx.beginPath();
      ctx.arc(x * TILE + 10, oy + y * TILE + 10, pellets[k] === 'o' ? (Math.sin(performance.now() / 160) > 0 ? 7 : 3) : 2.6, 0, 7);
      ctx.fill();
    });
    if (fruit) {
      ctx.font = '19px serif'; ctx.textAlign = 'center';
      ctx.fillText('🍒', fruit.x * TILE + 10, oy + fruit.y * TILE + 17);
    }
    /* ghosts */
    ghosts.forEach(function (g) {
      var cx = g.x * TILE + 10, cy = oy + g.y * TILE + 10;
      var fright = frightT > 0 && !g.eaten;
      ctx.fillStyle = g.eaten ? 'transparent' : (fright ? (frightT < 2 && Math.sin(performance.now() / 120) > 0 ? '#fff' : '#2121ff') : g.color);
      if (!g.eaten) {
        ctx.beginPath();
        ctx.arc(cx, cy - 1, 9, Math.PI, 0);
        ctx.lineTo(cx + 9, cy + 9);
        for (var i = 0; i < 4; i++) ctx.lineTo(cx + 9 - (i * 2 + 1) * 2.25, cy + 5), ctx.lineTo(cx + 9 - (i * 2 + 2) * 2.25, cy + 9);
        ctx.closePath(); ctx.fill();
      }
      if (fright && !g.eaten) {
        ctx.fillStyle = '#ffb8ae';
        ctx.beginPath(); ctx.arc(cx - 4, cy - 3, 2, 0, 7); ctx.arc(cx + 4, cy - 3, 2, 0, 7); ctx.fill();
        ctx.strokeStyle = '#ffb8ae'; ctx.lineWidth = 1.6; ctx.beginPath();
        ctx.moveTo(cx - 6, cy + 4);
        for (var j = 0; j < 4; j++) ctx.lineTo(cx - 6 + (j * 2 + 1) * 1.6, cy + 1), ctx.lineTo(cx - 6 + (j * 2 + 2) * 1.6, cy + 4);
        ctx.stroke();
      } else {
        var d = DIRS[g.dir];
        [-4, 4].forEach(function (off) {
          ctx.fillStyle = '#fff'; ctx.beginPath();
          ctx.ellipse(cx + off + d[0] * 2, cy - 3 + d[1] * 2, 3.2, 4, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#2121ff'; ctx.beginPath();
          ctx.arc(cx + off + d[0] * 3.4, cy - 3 + d[1] * 3.4, 2, 0, 7); ctx.fill();
        });
      }
    });
    /* pac */
    if (state !== 'over') {
      var px = pac.x * TILE + 10, py = oy + pac.y * TILE + 10;
      var ang = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[pac.dir];
      var mouth = Math.abs(Math.sin(pac.mouth)) * 0.32 + 0.04;
      ctx.fillStyle = '#ffe600'; ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, 9.5, ang + mouth * Math.PI, ang + (2 - mouth) * Math.PI);
      ctx.closePath(); ctx.fill();
    }
    if (state === 'ready') {
      ctx.font = 'bold 20px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe600';
      ctx.fillText('READY!', W / 2, oy + 17.5 * TILE + 7);
    }
    if (state === 'title') {
      ctx.fillStyle = 'rgba(0,0,0,.82)'; ctx.fillRect(0, oy, W, ROWS * TILE);
      ctx.textAlign = 'center';
      ctx.font = 'bold 54px monospace'; ctx.fillStyle = '#ffe600';
      ctx.fillText('PAC-MAN', W / 2, oy + 190);
      ctx.font = 'bold 17px monospace'; ctx.fillStyle = '#fff';
      ctx.fillText('1980 · arrows / WASD · eat all dots', W / 2, oy + 232);
      ctx.fillStyle = Math.sin(performance.now() / 280) > 0 ? '#ffe600' : '#8a7a00';
      ctx.fillText('PRESS ENTER', W / 2, oy + 292);
    }
    if (state === 'over') {
      ctx.fillStyle = 'rgba(0,0,0,.78)'; ctx.fillRect(0, oy, W, ROWS * TILE);
      ctx.textAlign = 'center';
      ctx.font = 'bold 48px monospace'; ctx.fillStyle = '#ff0000';
      ctx.fillText('GAME OVER', W / 2, oy + 280);
      ctx.font = 'bold 19px monospace'; ctx.fillStyle = '#ffe600';
      ctx.fillText('SCORE ' + score, W / 2, oy + 322);
    }
  }
  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.04, (now - lastT) / 1000 || 0.016);
    lastT = now; update(dt); draw();
    raf = requestAnimationFrame(frame);
  }
  function begin() {
    if (state === 'title' || state === 'over') reset(true);
  }
  document.addEventListener('keydown', function (e) {
    if (overlay.hidden) return;
    var map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
    if (map[e.code]) { e.preventDefault(); pac.want = map[e.code]; if (state === 'title') begin(); }
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); begin(); }
  });
  canvas.addEventListener('pointerdown', function (e) {
    if (state === 'title' || state === 'over') { begin(); return; }
    var r = canvas.getBoundingClientRect();
    var dx = (e.clientX - r.left) / r.width * COLS - pac.x;
    var dy = (e.clientY - r.top) / r.height * ROWS - pac.y;
    pac.want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  });
  var touchStart = null;
  canvas.addEventListener('touchstart', function (e) { touchStart = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  canvas.addEventListener('touchend', function (e) {
    if (!touchStart) return;
    var dx = e.changedTouches[0].clientX - touchStart[0], dy = e.changedTouches[0].clientY - touchStart[1];
    if (Math.hypot(dx, dy) > 18) pac.want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    touchStart = null;
  }, { passive: true });
  reset(true); state = 'title';
  window.SajjadPac = {
    start: function () { if (!running) { running = true; lastT = performance.now(); raf = requestAnimationFrame(frame); } },
    stop: function () { running = false; cancelAnimationFrame(raf); },
    restart: function () { reset(true); }
  };
})();
