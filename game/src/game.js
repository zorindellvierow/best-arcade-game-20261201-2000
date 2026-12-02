// Prism Break — the game itself: loop, states, collisions, scoring, waves.
// A Breakout-style arcade game with a twist: prism bricks split the ball,
// gravity bricks bend it, and falling capsules hand out wide paddles,
// multiball, slow balls and extra lives. Score on top, lives top-left,
// wave top-right, game over with the final score — as the bounty asks.

import { Sfx } from './audio.js';
import { Input } from './input.js';
import { LEVELS } from './levels.js';
import { Ball, Paddle, Brick, Particle, PowerUp, POWERUP_STYLE, clamp, circleRectHit } from './entities.js';

const W = 960;
const H = 640;
const HUD_H = 56;
const WALL = 14;
const PADDLE_Y = H - 42;
const BRICK_TOP = HUD_H + 26;
const BRICK_GAP = 5;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sfx = new Sfx();
const input = new Input(canvas);

const params = new URLSearchParams(location.search);
const shot = params.get('shot'); // start | play | end — screenshot staging
const seed = Number(params.get('seed') || '1');

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(seed || 1);

// A quiet starfield behind the play, seeded so screenshots are stable.
const stars = Array.from({ length: 90 }, () => ({
  x: rng() * W,
  y: rng() * H,
  r: 0.6 + rng() * 1.6,
  tw: rng() * Math.PI * 2,
}));

const game = {
  state: 'title', // title | serve | playing | gameover
  paused: false,
  score: 0,
  best: 0,
  lives: 3,
  waveNum: 1,
  combo: 0,
  mult: 1,
  balls: [],
  bricks: [],
  particles: [],
  powerups: [],
  texts: [],
  paddle: new Paddle(W / 2 - 55, PADDLE_Y),
  banner: null,
  bannerT: 0,
  slowTimer: 0,
  time: 0,
};

function baseSpeed() {
  return Math.min(620, 400 + 18 * (game.waveNum - 1));
}

function currentSpeed() {
  return game.slowTimer > 0 ? baseSpeed() * 0.7 : baseSpeed();
}

function loadWave() {
  const level = LEVELS[(game.waveNum - 1) % LEVELS.length];
  const rows = level.rows;
  const cols = rows[0].length;
  const bw = (W - WALL * 2 - 40 - BRICK_GAP * (cols - 1)) / cols;
  const bh = 22;
  game.bricks = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.' || ch === ' ') continue;
      game.bricks.push(new Brick(
        WALL + 20 + c * (bw + BRICK_GAP),
        BRICK_TOP + r * (bh + BRICK_GAP),
        bw,
        bh,
        ch,
      ));
    }
  });
  game.powerups = [];
  showBanner(`WAVE ${game.waveNum}`, level.name);
}

function showBanner(text, sub) {
  game.banner = { text, sub: sub || '' };
  game.bannerT = 1.8;
}

function addText(x, y, text, color) {
  game.texts.push({ x, y, text, color: color || '#ffffff', life: 1.1 });
}

function burst(x, y, color, n) {
  for (let i = 0; i < (n || 14); i++) game.particles.push(new Particle(x, y, color));
}

function resetServe() {
  game.balls = [new Ball(game.paddle.cx, PADDLE_Y - 10, 0, 0, currentSpeed())];
  game.combo = 0;
  game.mult = 1;
  game.state = 'serve';
}

function startGame() {
  input.clearQueued();
  game.score = 0;
  game.lives = 3;
  game.waveNum = 1;
  game.combo = 0;
  game.mult = 1;
  game.slowTimer = 0;
  game.particles = [];
  game.powerups = [];
  game.texts = [];
  game.paddle = new Paddle(W / 2 - 55, PADDLE_Y);
  loadWave();
  resetServe();
}

function launchBall() {
  const ball = game.balls[0];
  if (!ball) return;
  const angle = -Math.PI / 2 + (rng() - 0.5) * 0.5;
  ball.vx = Math.cos(angle) * ball.speed;
  ball.vy = Math.sin(angle) * ball.speed;
  game.state = 'playing';
  input.clearQueued();
  sfx.launch();
}

function breakBrick(brick, ball) {
  const broke = brick.hit();
  burst(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.fill, broke ? 16 : 6);
  if (!broke) {
    sfx.brick(1);
    return;
  }
  game.combo += 1;
  game.mult = Math.min(5, 1 + Math.floor(game.combo / 4));
  const pts = brick.score * game.mult;
  game.score += pts;
  addText(brick.x + brick.w / 2, brick.y, `+${pts}`, brick.fill);
  sfx.brick(game.mult);
  if (brick.type === 'P' && game.balls.length < 5) {
    const nb = new Ball(brick.x + brick.w / 2, brick.y + brick.h / 2, -ball.vx, ball.vy, ball.speed);
    game.balls.push(nb);
    addText(brick.x + brick.w / 2, brick.y + 18, 'SPLIT!', '#ffd23f');
  }
  if (Math.random() < 0.16) {
    const kinds = ['W', 'M', 'S', 'W', 'M', 'S', 'E'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    game.powerups.push(new PowerUp(brick.x + brick.w / 2, brick.y + brick.h / 2, kind));
  }
  if (game.bricks.every((b) => b.dead)) waveClear();
}

function waveClear() {
  const bonus = 500 + 100 * game.waveNum;
  game.score += bonus;
  game.waveNum += 1;
  game.balls = [];
  game.powerups = [];
  sfx.waveClear();
  loadWave();
  resetServe();
  addText(W / 2, H / 2 - 40, `WAVE BONUS +${bonus}`, '#7dff9e');
}

function loseBall(ball) {
  game.balls = game.balls.filter((b) => b !== ball);
  burst(ball.x, H - 20, '#7de8ff', 10);
  if (game.balls.length > 0) return;
  game.lives -= 1;
  game.combo = 0;
  game.mult = 1;
  sfx.loseLife();
  if (game.lives <= 0) {
    game.state = 'gameover';
    game.best = Math.max(game.best, game.score);
    input.clearQueued();
    sfx.gameOver();
  } else {
    resetServe();
  }
}

function applyPowerUp(kind) {
  const style = POWERUP_STYLE[kind];
  addText(game.paddle.cx, PADDLE_Y - 30, style.name, style.color);
  sfx.power();
  if (kind === 'W') game.paddle.widen(12);
  else if (kind === 'M') {
    const copies = game.balls.slice();
    for (const b of copies) {
      if (game.balls.length >= 5) break;
      game.balls.push(new Ball(b.x, b.y, -b.vx, b.vy, b.speed));
    }
  } else if (kind === 'S') game.slowTimer = 8;
  else if (kind === 'E') game.lives = Math.min(5, game.lives + 1);
}

function updatePaddle(dt) {
  if (input.mouseSeen && input.mouseX !== null) {
    game.paddle.moveTo(input.mouseX, WALL, W - WALL);
  }
  const speed = 560;
  if (input.left) game.paddle.moveTo(game.paddle.cx - speed * dt, WALL, W - WALL);
  if (input.right) game.paddle.moveTo(game.paddle.cx + speed * dt, WALL, W - WALL);
  game.paddle.update(dt);
}

function updateBall(ball, dt) {
  const prevX = ball.x;
  const prevY = ball.y;
  ball.setSpeed(currentSpeed());

  // Gravity bricks bend the ball toward themselves while it is near.
  for (const brick of game.bricks) {
    if (brick.dead || brick.type !== 'G') continue;
    const cx = brick.x + brick.w / 2;
    const cy = brick.y + brick.h / 2;
    const dx = cx - ball.x;
    const dy = cy - ball.y;
    const d = Math.hypot(dx, dy);
    if (d > 12 && d < 120) {
      const pull = 260 * (1 - d / 120) * dt;
      ball.vx += (dx / d) * pull;
      ball.vy += (dy / d) * pull;
      ball.setSpeed(currentSpeed());
    }
  }

  ball.update(dt);

  if (ball.x - ball.r < WALL) { ball.x = WALL + ball.r; ball.vx = Math.abs(ball.vx); sfx.wall(); }
  if (ball.x + ball.r > W - WALL) { ball.x = W - WALL - ball.r; ball.vx = -Math.abs(ball.vx); sfx.wall(); }
  if (ball.y - ball.r < HUD_H) { ball.y = HUD_H + ball.r; ball.vy = Math.abs(ball.vy); sfx.wall(); }

  if (circleRectHit(ball.x, ball.y, ball.r, game.paddle.x, game.paddle.y, game.paddle.w, game.paddle.h) && ball.vy > 0) {
    const offset = clamp((ball.x - game.paddle.cx) / (game.paddle.w / 2), -1, 1);
    const angle = offset * (Math.PI / 3);
    ball.vy = -Math.abs(Math.cos(angle)) * ball.speed;
    ball.vx = Math.sin(angle) * ball.speed;
    ball.y = game.paddle.y - ball.r - 1;
    game.combo = 0;
    game.mult = 1;
    sfx.paddle();
    if (Math.abs(offset) > 0.75) {
      game.score += 25;
      addText(ball.x, ball.y - 14, 'EDGE SAVE +25', '#8ef6ff');
    }
  }

  for (const brick of game.bricks) {
    if (brick.dead) continue;
    if (!circleRectHit(ball.x, ball.y, ball.r, brick.x, brick.y, brick.w, brick.h)) continue;
    const overlapX = Math.min(ball.x + ball.r, brick.x + brick.w) - Math.max(ball.x - ball.r, brick.x);
    const overlapY = Math.min(ball.y + ball.r, brick.y + brick.h) - Math.max(ball.y - ball.r, brick.y);
    const cameFromSide = overlapX < overlapY;
    if (cameFromSide) ball.vx = prevX < brick.x + brick.w / 2 ? -Math.abs(ball.vx) : Math.abs(ball.vx);
    else ball.vy = prevY < brick.y + brick.h / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy);
    breakBrick(brick, ball);
    break;
  }

  if (ball.y - ball.r > H) loseBall(ball);
}

function update(dt) {
  game.time += dt;
  if (game.bannerT > 0) game.bannerT -= dt;
  if (game.slowTimer > 0) game.slowTimer -= dt;
  for (const p of game.particles) p.update(dt);
  game.particles = game.particles.filter((p) => !p.dead);
  for (const t of game.texts) t.life -= dt;
  game.texts = game.texts.filter((t) => t.life > 0);

  if (game.state === 'title') {
    if (input.pressedAny()) startGame();
    return;
  }
  if (game.state === 'gameover') {
    if (input.pressed('KeyR') || input.pressed('Enter') || input.pressed('Space') || input.pressed('Mouse')) startGame();
    return;
  }
  if (input.pressed('KeyP')) game.paused = !game.paused;
  if (input.pressed('KeyM')) sfx.toggleMute();
  if (game.paused) return;

  updatePaddle(dt);
  if (game.state === 'serve') {
    const ball = game.balls[0];
    if (ball) {
      ball.x = game.paddle.cx;
      ball.y = PADDLE_Y - 10;
    }
    if (input.pressed('Space') || input.pressed('Mouse') || input.pressed('Enter')) launchBall();
    return;
  }

  for (const ball of game.balls.slice()) updateBall(ball, dt);
  for (const pu of game.powerups) pu.update(dt);
  game.powerups = game.powerups.filter((pu) => {
    if (pu.y > H + 20) return false;
    if (circleRectHit(pu.x, pu.y, 10, game.paddle.x, game.paddle.y - 6, game.paddle.w, game.paddle.h + 12)) {
      applyPowerUp(pu.kind);
      return false;
    }
    return true;
  });
}

function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a0e24');
  grad.addColorStop(1, '#05060f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  for (const s of stars) {
    const a = 0.35 + 0.3 * Math.sin(game.time * 1.5 + s.tw);
    ctx.globalAlpha = Math.max(0.1, a);
    ctx.fillStyle = '#bcd2ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(64, 110, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(WALL - 6, HUD_H, W - WALL * 2 + 12, H - HUD_H - 8);
}

function drawHUD() {
  ctx.fillStyle = 'rgba(3, 5, 16, 0.9)';
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.strokeStyle = '#2b3a6e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, HUD_H);
  ctx.lineTo(W, HUD_H);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff5d8f';
  ctx.font = 'bold 22px Verdana, sans-serif';
  ctx.textAlign = 'left';
  let hearts = '';
  for (let i = 0; i < Math.max(0, game.lives); i++) hearts += '♥';
  ctx.fillText(hearts || '—', 20, HUD_H / 2 + 1);
  ctx.fillStyle = '#7d8cc0';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.fillText('LIVES', 20, HUD_H - 10);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCORE ${String(game.score).padStart(6, '0')}`, W / 2, HUD_H / 2 - 4);
  if (game.mult > 1) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.fillText(`COMBO x${game.mult}`, W / 2, HUD_H - 10);
  }

  ctx.fillStyle = '#8ef6ff';
  ctx.font = 'bold 22px Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`WAVE ${game.waveNum}`, W - 20, HUD_H / 2 + 1);
  ctx.fillStyle = '#7d8cc0';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.fillText(LEVELS[(game.waveNum - 1) % LEVELS.length].name, W - 20, HUD_H - 10);

  if (!sfx.enabled) {
    ctx.fillStyle = '#7d8cc0';
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MUTED (M)', W / 2, 12);
  }
}

function drawPanel(title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 5, 16, 0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent || '#ffffff';
  ctx.font = 'bold 54px Verdana, sans-serif';
  ctx.fillText(title, W / 2, H / 2 - 84);
  ctx.fillStyle = '#cdd6ff';
  ctx.font = '20px Verdana, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H / 2 - 20 + i * 34));
}

function drawTitle() {
  for (const b of game.bricks) {
    ctx.globalAlpha = 0.45;
    b.draw(ctx);
  }
  ctx.globalAlpha = 1;
  drawPanel('PRISM BREAK', [
    'Break the shards. Bend the ball. Chase the combo.',
    '',
    'CLICK OR PRESS SPACE TO START',
    'Move: mouse or arrow keys  ·  P pause  ·  M mute',
  ], '#8ef6ff');
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 16px Verdana, sans-serif';
  ctx.fillText(game.best > 0 ? `BEST ${String(game.best).padStart(6, '0')}` : 'A NEW ARCADE GAME — 6 WAVES, PRISMS & GRAVITY', W / 2, H / 2 + 132);
}

function drawGameOver() {
  for (const b of game.bricks) {
    ctx.globalAlpha = 0.35;
    b.draw(ctx);
  }
  ctx.globalAlpha = 1;
  drawPanel('GAME OVER', [
    `FINAL SCORE  ${String(game.score).padStart(6, '0')}`,
    `WAVE REACHED  ${game.waveNum}`,
    game.score >= game.best && game.score > 0 ? '★ NEW BEST ★' : `BEST  ${String(game.best).padStart(6, '0')}`,
    '',
    'PRESS R OR CLICK TO PLAY AGAIN',
  ], '#ff5d8f');
}

function render() {
  drawBackground();
  for (const b of game.bricks) b.draw(ctx);
  for (const p of game.powerups) p.draw(ctx);
  game.paddle.draw(ctx);
  for (const ball of game.balls) ball.draw(ctx);
  for (const p of game.particles) p.draw(ctx);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const t of game.texts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
    ctx.fillStyle = t.color;
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  drawHUD();
  // The wave banner only belongs over live play, never over the title or
  // game-over panels (it would bleed through them).
  if (game.banner && game.bannerT > 0 && (game.state === 'serve' || game.state === 'playing')) {
    ctx.globalAlpha = Math.min(1, game.bannerT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Verdana, sans-serif';
    ctx.fillText(game.banner.text, W / 2, H / 2 - 60);
    ctx.fillStyle = '#8ef6ff';
    ctx.font = 'bold 16px Verdana, sans-serif';
    ctx.fillText(game.banner.sub, W / 2, H / 2 - 24);
    ctx.globalAlpha = 1;
  }
  if (game.paused && game.state === 'playing') {
    drawPanel('PAUSED', ['Press P to resume'], '#8ef6ff');
  }
  if (game.state === 'title') drawTitle();
  if (game.state === 'gameover') drawGameOver();
  if (game.state === 'serve') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cdd6ff';
    ctx.font = 'bold 17px Verdana, sans-serif';
    ctx.fillText('CLICK OR PRESS SPACE TO LAUNCH', W / 2, H - 110);
  }
}

// ---- screenshot staging: ?shot=start|play|end&seed=1 renders one fixed frame ----
function stageShot() {
  if (shot === 'start') {
    loadWave();
    game.state = 'title';
    game.score = 0;
    game.lives = 3;
    game.waveNum = 1;
  } else if (shot === 'play') {
    game.waveNum = 2;
    loadWave();
    // A mid-wave scene: some shards already broken, ball in flight.
    game.bricks.forEach((b, i) => {
      if (rng() < 0.38) b.hp = 0;
    });
    game.score = 1250;
    game.lives = 3;
    game.combo = 6;
    game.mult = 2;
    game.state = 'playing';
    const ball = new Ball(480, 380, 260, -320, currentSpeed());
    ball.trail = [
      { x: 430, y: 440 }, { x: 442, y: 428 }, { x: 454, y: 416 },
      { x: 466, y: 404 }, { x: 474, y: 392 },
    ];
    game.balls = [ball];
    game.paddle.moveTo(430, WALL, W - WALL);
    game.powerups = [new PowerUp(620, 300, 'M')];
    burst(300, 160, '#3fa9f5', 8);
    addText(300, 140, '+100', '#3fa9f5');
  } else if (shot === 'end') {
    game.waveNum = 3;
    loadWave();
    game.bricks.forEach((b, i) => {
      if (rng() < 0.45) b.hp = 0;
    });
    game.score = 2840;
    game.best = 2840;
    game.lives = 0;
    game.balls = [];
    game.state = 'gameover';
  } else {
    return false;
  }
  render();
  return true;
}

loadWave();
if (shot) {
  stageShot();
} else {
  let last = performance.now();
  const loop = (t) => {
    const dt = Math.min(0.033, Math.max(0, (t - last) / 1000));
    last = t;
    update(dt);
    render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

window.__prism = { game, startGame, loadWave };
