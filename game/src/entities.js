// Entities for Prism Break: the paddle, the balls, the bricks, the sparks
// and the falling power-up capsules. All drawing is canvas vector art — no
// image files — so the game stays a handful of static files.

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Circle-vs-rectangle test used for ball/brick and ball/paddle hits.
export function circleRectHit(cx, cy, r, rx, ry, rw, rh) {
  const nx = clamp(cx, rx, rx + rw);
  const ny = clamp(cy, ry, ry + rh);
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}

export const BRICK_STYLE = {
  1: { fill: '#3fa9f5', edge: '#9fdcff', hp: 1, score: 50 },
  2: { fill: '#b06df5', edge: '#e3c2ff', hp: 2, score: 100 },
  P: { fill: '#ffd23f', edge: '#fff3b0', hp: 1, score: 150 },
  G: { fill: '#ff5d8f', edge: '#ffc2d4', hp: 1, score: 100 },
};

export class Brick {
  constructor(x, y, w, h, type) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.type = type;
    const style = BRICK_STYLE[type] || BRICK_STYLE[1];
    this.maxHp = style.hp;
    this.hp = style.hp;
    this.score = style.score;
    this.fill = style.fill;
    this.edge = style.edge;
    this.flash = 0;
  }

  get dead() { return this.hp <= 0; }

  hit() {
    this.hp -= 1;
    this.flash = 1;
    return this.dead;
  }

  draw(ctx) {
    if (this.dead) return;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - 0.12);
    const f = this.flash;
    ctx.fillStyle = this.fill;
    ctx.globalAlpha = this.maxHp > 1 && this.hp < this.maxHp ? 0.62 : 1;
    ctx.fillRect(this.x + 1, this.y + 1, this.w - 2, this.h - 2);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = f > 0 ? '#ffffff' : this.edge;
    ctx.lineWidth = f > 0 ? 2.5 : 1.5;
    ctx.strokeRect(this.x + 1.5, this.y + 1.5, this.w - 3, this.h - 3);
    if (this.type === 'P') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(this.x + this.w / 2, this.y + 4);
      ctx.lineTo(this.x + this.w - 6, this.y + this.h / 2);
      ctx.lineTo(this.x + this.w / 2, this.y + this.h - 4);
      ctx.lineTo(this.x + 6, this.y + this.h / 2);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === 'G') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(this.x + this.w / 2, this.y + this.h / 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export class Paddle {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.baseW = 110;
    this.w = 110;
    this.h = 14;
    this.wideTimer = 0;
    this.laserTimer = 0;
  }

  get cx() { return this.x + this.w / 2; }

  moveTo(cx, minX, maxX) {
    this.x = clamp(cx - this.w / 2, minX, maxX - this.w);
  }

  update(dt) {
    if (this.wideTimer > 0) {
      this.wideTimer -= dt;
      if (this.wideTimer <= 0) this.w = this.baseW;
    }
  }

  widen(seconds) {
    this.w = Math.min(190, this.baseW + 46);
    this.wideTimer = seconds;
  }

  draw(ctx) {
    const grad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.h);
    grad.addColorStop(0, '#8ef6ff');
    grad.addColorStop(0.5, '#2fb7ff');
    grad.addColorStop(1, '#1a5cff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(this.x, this.y, this.w, this.h, 7);
    ctx.fill();
    ctx.strokeStyle = '#d8f6ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export class Ball {
  constructor(x, y, vx, vy, speed) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.r = 7;
    this.speed = speed;
    this.trail = [];
  }

  setSpeed(speed) {
    this.speed = speed;
    const len = Math.hypot(this.vx, this.vy) || 1;
    this.vx = (this.vx / len) * speed;
    this.vy = (this.vy / len) * speed;
  }

  update(dt) {
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 10) this.trail.shift();
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  draw(ctx) {
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      ctx.fillStyle = `rgba(120, 220, 255, ${(i / this.trail.length) * 0.25})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.r * (0.4 + 0.6 * (i / this.trail.length)), 0, Math.PI * 2);
      ctx.fill();
    }
    const grad = ctx.createRadialGradient(this.x - 2, this.y - 2, 1, this.x, this.y, this.r + 2);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, '#7de8ff');
    grad.addColorStop(1, '#1a7cff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export class Particle {
  constructor(x, y, color) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 220;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(a) * sp;
    this.vy = Math.sin(a) * sp - 40;
    this.life = 0.5 + Math.random() * 0.3;
    this.maxLife = this.life;
    this.color = color;
    this.size = 2 + Math.random() * 3;
  }

  update(dt) {
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += 320 * dt;
  }

  get dead() { return this.life <= 0; }

  draw(ctx) {
    ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    ctx.globalAlpha = 1;
  }
}

// Falling capsule: W wide paddle, M multiball, S slow ball, E extra life.
export const POWERUP_STYLE = {
  W: { label: 'W', color: '#3fa9f5', name: 'WIDE PADDLE' },
  M: { label: 'M', color: '#ffd23f', name: 'MULTIBALL' },
  S: { label: 'S', color: '#7dff9e', name: 'SLOW BALL' },
  E: { label: '+', color: '#ff5d8f', name: 'EXTRA LIFE' },
};

export class PowerUp {
  constructor(x, y, kind) {
    this.x = x;
    this.y = y;
    this.kind = kind;
    this.vy = 150;
    this.w = 30;
    this.h = 18;
    this.bob = Math.random() * Math.PI * 2;
  }

  update(dt) {
    this.y += this.vy * dt;
    this.bob += dt * 6;
  }

  draw(ctx) {
    const style = POWERUP_STYLE[this.kind];
    ctx.fillStyle = 'rgba(5, 8, 20, 0.9)';
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(this.x - this.w / 2, this.y - this.h / 2, this.w, this.h, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = style.color;
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.label, this.x, this.y + 0.5);
  }
}
