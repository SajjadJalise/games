'use strict';
/* Mario '85 — platform tribute, hand-built. Type "mario" in the terminal. */
(function () {
  var canvas = document.getElementById('marioCanvas');
  var overlay = document.getElementById('marioOverlay');
  if (!canvas || !overlay) return;
  var ctx = canvas.getContext('2d');
  var W = 640, H = 400;
  canvas.width = W; canvas.height = H;
  ctx.imageSmoothingEnabled = false;
  var TILE = 32, ROWS = 12;
  /* # ground/brick  B brick  ? question  P pipe  = block  C coin  G goomba  F flag */
  var MAP = [
    '                                                                                                    ',
    '                                                                                                    ',
    '                                                                                                    ',
    '                    C C C              C C C C                    C C C                              ',
    '          ?                    ?                  ?                          ?                      ',
    '                                                                                                    ',
    '               B?B?B          B B B            B?B B?B          B B B          B?B?B                  ',
    '                                        P                                                          ',
    '     G          G        G        G     P     G        G         G       G        G          F       ',
    '          PP               PP           P           PP              PP           PP          F       ',
    '          PP               PP           P           PP              PP           PP          F       ',
    '####################################################################################################'
  ];
  var COLS = MAP[0].length;
  var solids, coins, goombas, mario, cam, score, coinsGot, lives, state, running = false, raf, lastT = 0, timeLeft, bump = {};
  function tileAt(x, y) {
    if (x < 0 || x >= COLS) return '#';
    if (y < 0 || y >= ROWS) return ' ';
    return MAP[y][x];
  }
  function reset(full) {
    solids = {}; coins = {}; goombas = []; bump = {};
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var t = MAP[y][x];
      if ('#B?P='.indexOf(t) > -1) solids[x + ',' + y] = t;
      if (t === 'C') coins[x + ',' + y] = true;
      if (t === 'G') goombas.push({ x: x + 0.1, y: y + 0.25, vx: -1.1, alive: true, squash: 0 });
    }
    mario = { x: 2, y: 9, vx: 0, vy: 0, w: 0.72, h: 0.92, ground: false, face: 1, run: 0, dead: 0 };
    cam = 0; timeLeft = 300;
    if (full) { score = 0; coinsGot = 0; lives = 3; }
    state = 'ready';
    setTimeout(function () { if (state === 'ready') state = 'playing'; }, 900);
    if (window.__marioScoreStart) window.__marioScoreStart();
  }
  var keys = {};
  function solid(x, y) { return !!solids[Math.floor(x) + ',' + Math.floor(y)]; }
  function collide(e, dt) {
    e.x += e.vx * dt;
    var top = e.y, bot = e.y + e.h - 0.02;
    if (e.vx > 0 && (solid(e.x + e.w, top + 0.05) || solid(e.x + e.w, bot))) { e.x = Math.floor(e.x + e.w) - e.w - 0.001; e.vx = 0; e.hitWall = true; }
    if (e.vx < 0 && (solid(e.x, top + 0.05) || solid(e.x, bot))) { e.x = Math.floor(e.x) + 1.001; e.vx = 0; e.hitWall = true; }
    e.y += e.vy * dt;
    e.ground = false;
    if (e.vy > 0 && (solid(e.x + 0.05, e.y + e.h) || solid(e.x + e.w - 0.05, e.y + e.h))) {
      e.y = Math.floor(e.y + e.h) - e.h; e.vy = 0; e.ground = true;
    }
    if (e.vy < 0 && (solid(e.x + 0.05, e.y) || solid(e.x + e.w - 0.05, e.y))) {
      var tx = Math.floor(e.x + e.w / 2), ty = Math.floor(e.y);
      e.y = ty + 1.001; e.vy = 0;
      if (e === mario) hitBlock(tx, ty);
    }
  }
  function hitBlock(x, y) {
    var k = x + ',' + y, t = solids[k];
    bump[k] = 0.18;
    if (t === '?') {
      solids[k] = '=';
      coinsGot++; score += 200;
    } else if (t === 'B') score += 50;
  }
  function die() {
    if (state !== 'playing') return;
    lives--;
    if (lives < 0) {
      state = 'over';
      if (window.__marioGameOver) window.__marioGameOver(score);
    } else {
      var s = score, c = coinsGot, l = lives;
      reset(false); score = s; coinsGot = c; lives = l;
    }
  }
  function update(dt) {
    if (state !== 'playing') return;
    timeLeft -= dt;
    if (timeLeft <= 0) { die(); return; }
    var accel = mario.ground ? 42 : 28;
    if (keys.left) { mario.vx -= accel * dt; mario.face = -1; }
    if (keys.right) { mario.vx += accel * dt; mario.face = 1; }
    if (!keys.left && !keys.right) mario.vx *= Math.pow(0.0001, dt);
    var max = keys.run ? 9.5 : 6.2;
    mario.vx = Math.max(-max, Math.min(max, mario.vx));
    if (keys.jump && mario.ground) { mario.vy = -14.5; mario.ground = false; }
    mario.vy += (keys.jump && mario.vy < 0 ? 26 : 42) * dt;
    mario.vy = Math.min(mario.vy, 18);
    collide(mario, dt);
    if (Math.abs(mario.vx) > 0.4 && mario.ground) mario.run += dt * Math.abs(mario.vx) * 1.6;
    cam = Math.max(0, Math.min(COLS - W / TILE, mario.x - 6));
    var ck = Math.floor(mario.x + 0.36) + ',' + Math.floor(mario.y + 0.4);
    if (coins[ck]) { delete coins[ck]; coinsGot++; score += 100; }
    Object.keys(bump).forEach(function (k) { bump[k] -= dt; if (bump[k] <= 0) delete bump[k]; });
    goombas.forEach(function (g) {
      if (!g.alive) { g.squash += dt; return; }
      if (Math.abs(g.x - mario.x) > 14) return;
      g.vy = (g.vy || 0) + 42 * dt;
      g.w = 0.8; g.h = 0.75; g.hitWall = false;
      var oldVx = g.vx;
      collide(g, dt);
      if (g.hitWall) g.vx = -oldVx;
      if (mario.x + mario.w > g.x && mario.x < g.x + 0.8 && mario.y + mario.h > g.y && mario.y < g.y + 0.75) {
        if (mario.vy > 2 && mario.y + mario.h - g.y < 0.45) {
          g.alive = false; g.squash = 0; score += 100; mario.vy = keys.jump ? -12 : -8;
        } else die();
      }
    });
    if (mario.x > COLS - 6) {
      score += Math.floor(timeLeft) * 10;
      state = 'won';
      if (window.__marioGameOver) window.__marioGameOver(score);
    }
    if (mario.y > ROWS + 2) die();
  }
  function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
  function drawMario(x, y) {
    var f = mario.face, leg = mario.ground && Math.abs(mario.vx) > 0.4 ? Math.sin(mario.run) : 0;
    ctx.save(); ctx.translate(x + 12, y); ctx.scale(f, 1);
    px(-10, 0, 20, 6, '#e52521'); px(-7, -4, 15, 5, '#e52521');       /* hat */
    px(-8, 6, 16, 10, '#ffcf9e'); px(3, 8, 3, 4, '#202020');          /* face */
    px(-3, 13, 11, 4, '#6b3408');                                      /* moustache */
    px(-9, 16, 18, 9, '#e52521');                                      /* shirt */
    px(-7, 20, 14, 10, '#2456d6'); px(-7, 20, 4, 6, '#2456d6'); px(3, 20, 4, 6, '#2456d6');
    px(-2, 23, 3, 3, '#ffd83d'); px(3, 23, 3, 3, '#ffd83d');
    px(-13, 17 + leg * 3, 5, 9, '#e52521'); px(9, 17 - leg * 3, 5, 9, '#e52521');
    px(-14, 25 + leg * 3, 6, 5, '#fff'); px(9, 25 - leg * 3, 6, 5, '#fff');
    px(-8 + leg * 5, 30, 6, 7, '#2456d6'); px(3 - leg * 5, 30, 6, 7, '#2456d6');
    px(-10 + leg * 5, 37, 9, 5, '#6b3408'); px(2 - leg * 5, 37, 9, 5, '#6b3408');
    ctx.restore();
  }
  function draw() {
    ctx.fillStyle = '#5c94fc'; ctx.fillRect(0, 0, W, H);
    /* clouds + hills */
    ctx.fillStyle = '#fff';
    for (var i = 0; i < 6; i++) {
      var cx = ((i * 173 - cam * 14) % (W + 120) + W + 120) % (W + 120) - 60;
      ctx.beginPath(); ctx.arc(cx, 52 + (i % 3) * 22, 17, 0, 7); ctx.arc(cx + 20, 46 + (i % 3) * 22, 21, 0, 7); ctx.arc(cx + 42, 52 + (i % 3) * 22, 16, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#00a800';
    for (var j = 0; j < 4; j++) {
      var hx = ((j * 311 - cam * 22) % (W + 260) + W + 260) % (W + 260) - 130;
      ctx.beginPath(); ctx.moveTo(hx, H - 32); ctx.lineTo(hx + 90, H - 132); ctx.lineTo(hx + 180, H - 32); ctx.fill();
    }
    var oy = H - ROWS * TILE;
    var x0 = Math.floor(cam), x1 = Math.min(COLS, x0 + W / TILE + 2);
    for (var y = 0; y < ROWS; y++) for (var x = x0; x < x1; x++) {
      var sx = (x - cam) * TILE, sy = oy + y * TILE;
      var t = solids[x + ',' + y];
      if (bump[x + ',' + y]) sy -= Math.sin(bump[x + ',' + y] / 0.18 * Math.PI) * 7;
      if (t === '#') {
        px(sx, sy, TILE, TILE, '#c84c0c'); px(sx, sy, TILE, 7, '#fcbc74');
        ctx.strokeStyle = '#5c1e00'; ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
        px(sx + 6, sy + 16, 5, 5, '#5c1e00'); px(sx + 21, sy + 23, 5, 5, '#5c1e00');
      } else if (t === 'B') {
        px(sx, sy, TILE, TILE, '#c84c0c'); ctx.strokeStyle = '#5c1e00'; ctx.lineWidth = 2;
        ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
        ctx.beginPath(); ctx.moveTo(sx, sy + 11); ctx.lineTo(sx + TILE, sy + 11);
        ctx.moveTo(sx, sy + 22); ctx.lineTo(sx + TILE, sy + 22);
        ctx.moveTo(sx + 16, sy); ctx.lineTo(sx + 16, sy + 11);
        ctx.moveTo(sx + 8, sy + 11); ctx.lineTo(sx + 8, sy + 22);
        ctx.moveTo(sx + 24, sy + 11); ctx.lineTo(sx + 24, sy + 22);
        ctx.moveTo(sx + 16, sy + 22); ctx.lineTo(sx + 16, sy + TILE); ctx.stroke();
      } else if (t === '?' || t === '=') {
        px(sx, sy, TILE, TILE, t === '?' ? '#f8b800' : '#9c4a00');
        ctx.strokeStyle = '#5c1e00'; ctx.lineWidth = 2; ctx.strokeRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
        if (t === '?') { ctx.fillStyle = '#fff'; ctx.font = 'bold 21px monospace'; ctx.textAlign = 'center'; ctx.fillText('?', sx + 16, sy + 24); }
      } else if (t === 'P') {
        px(sx + 2, sy, TILE - 4, TILE, '#00a800'); px(sx + 6, sy, 7, TILE, '#80d010'); px(sx + TILE - 9, sy, 5, TILE, '#005800');
        if (tileAt(x, y - 1) !== 'P') { px(sx - 2, sy, TILE + 4, 13, '#00a800'); px(sx + 3, sy, 8, 13, '#80d010'); ctx.strokeStyle = '#003c00'; ctx.strokeRect(sx - 1.5, sy + 0.5, TILE + 3, 12); }
      }
      if (coins[x + ',' + y]) {
        var wob = Math.abs(Math.sin(performance.now() / 220 + x)) * 7 + 2;
        ctx.fillStyle = '#ffd83d'; ctx.beginPath();
        ctx.ellipse(sx + 16, sy + 16, wob, 10, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#c84c0c'; ctx.stroke();
      }
    }
    /* flag + castle */
    var fx = (COLS - 6 - cam) * TILE;
    px(fx, oy + 3 * TILE, 4, 8 * TILE, '#888');
    ctx.fillStyle = '#00a800'; ctx.beginPath();
    ctx.moveTo(fx, oy + 3 * TILE + 4); ctx.lineTo(fx - 30, oy + 3 * TILE + 17); ctx.lineTo(fx, oy + 3 * TILE + 30); ctx.fill();
    var castX = (COLS - 4 - cam) * TILE;
    px(castX, oy + 8 * TILE, 96, 96, '#c84c0c');
    for (var b = 0; b < 4; b++) px(castX + b * 26, oy + 8 * TILE - 16, 16, 16, '#c84c0c');
    px(castX + 36, oy + 9.4 * TILE, 24, 51, '#000');
    /* goombas */
    goombas.forEach(function (g) {
      if (!g.alive && g.squash > 0.5) return;
      var gx = (g.x - cam) * TILE, gy = oy + g.y * TILE;
      if (gx < -40 || gx > W + 40) return;
      if (!g.alive) { px(gx, gy + 18, 26, 7, '#9c4a00'); return; }
      var step = Math.sin(performance.now() / 130 + g.x * 3) * 3;
      px(gx + 2 + step, gy + 20, 10, 6, '#5c1e00'); px(gx + 15 - step, gy + 20, 10, 6, '#5c1e00');
      ctx.fillStyle = '#c84c0c'; ctx.beginPath(); ctx.arc(gx + 13, gy + 12, 13, Math.PI, 0); ctx.lineTo(gx + 26, gy + 21); ctx.lineTo(gx, gy + 21); ctx.fill();
      px(gx + 6, gy + 13, 14, 8, '#ffcf9e');
      px(gx + 7, gy + 8, 4, 6, '#fff'); px(gx + 16, gy + 8, 4, 6, '#fff');
      px(gx + 8, gy + 10, 3, 4, '#000'); px(gx + 16, gy + 10, 3, 4, '#000');
      ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(gx + 5, gy + 6); ctx.lineTo(gx + 11, gy + 10);
      ctx.moveTo(gx + 22, gy + 6); ctx.lineTo(gx + 16, gy + 10); ctx.stroke();
    });
    if (state !== 'over') drawMario((mario.x - cam) * TILE - 4, oy + mario.y * TILE - 13);
    /* HUD */
    ctx.font = 'bold 17px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
    ctx.fillText('MARIO ' + String(score).padStart(6, '0'), 16, 26);
    ctx.fillStyle = '#ffd83d'; ctx.fillText('●×' + String(coinsGot).padStart(2, '0'), 230, 26);
    ctx.fillStyle = '#fff'; ctx.fillText('WORLD 1-1', 360, 26);
    ctx.textAlign = 'right'; ctx.fillText('TIME ' + Math.max(0, Math.ceil(timeLeft)), W - 16, 26);
    ctx.textAlign = 'left'; ctx.fillText('♥'.repeat(Math.max(0, lives)), 16, 50);
    if (state === 'title') {
      ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.font = 'bold 64px monospace'; ctx.fillStyle = '#e52521';
      ctx.fillText('MARIO', W / 2, 150);
      ctx.font = 'bold 17px monospace'; ctx.fillStyle = '#fff';
      ctx.fillText('1985 · arrows move · SPACE jumps · SHIFT runs', W / 2, 196);
      ctx.fillStyle = Math.sin(performance.now() / 280) > 0 ? '#ffd83d' : '#8a6a00';
      ctx.fillText('PRESS ENTER', W / 2, 256);
    }
    if (state === 'ready') {
      ctx.font = 'bold 24px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.fillText('WORLD 1-1', W / 2, 180);
    }
    if (state === 'over' || state === 'won') {
      ctx.fillStyle = 'rgba(0,0,0,.78)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.font = 'bold 50px monospace'; ctx.fillStyle = state === 'won' ? '#00d800' : '#e52521';
      ctx.fillText(state === 'won' ? 'COURSE CLEAR!' : 'GAME OVER', W / 2, 180);
      ctx.font = 'bold 20px monospace'; ctx.fillStyle = '#ffd83d';
      ctx.fillText('SCORE ' + score, W / 2, 224);
    }
  }
  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.033, (now - lastT) / 1000 || 0.016);
    lastT = now; update(dt); draw();
    raf = requestAnimationFrame(frame);
  }
  function begin() { if (state === 'title' || state === 'over' || state === 'won') reset(true); }
  document.addEventListener('keydown', function (e) {
    if (overlay.hidden) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].indexOf(e.code) > -1) e.preventDefault();
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') keys.jump = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') keys.run = true;
    if (e.code === 'Enter') begin();
  });
  document.addEventListener('keyup', function (e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') keys.jump = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') keys.run = false;
  });
  canvas.addEventListener('pointerdown', function (e) {
    if (state === 'title' || state === 'over' || state === 'won') { begin(); return; }
    var r = canvas.getBoundingClientRect();
    var fx = (e.clientX - r.left) / r.width;
    if (fx < 0.35) keys.left = true;
    else if (fx > 0.65) keys.right = true;
    else keys.jump = true;
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
    canvas.addEventListener(ev, function () { keys.left = keys.right = keys.jump = false; });
  });
  reset(true); state = 'title';
  window.SajjadMario = {
    start: function () { if (!running) { running = true; lastT = performance.now(); raf = requestAnimationFrame(frame); } },
    stop: function () { running = false; cancelAnimationFrame(raf); keys = {}; },
    restart: function () { reset(true); }
  };
})();
