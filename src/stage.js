import { CONFIG } from "./config.js";

const TAU = Math.PI * 2;

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.particles = [];
    this.rings = [];
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const prevW = this.w;
    const prevH = this.h;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = dpr;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.canvas.style.width = this.w + "px";
    this.canvas.style.height = this.h + "px";
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (prevW && this.onResize) this.onResize(prevW, prevH);
  }

  get groundY() {
    return this.h - CONFIG.dockHeight;
  }

  burst(
    x,
    y,
    { count = 8, color = "#b4b2a9", speed = 120, size = 3, life = 0.7, gravity = 520 } = {}
  ) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const s = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 40,
        life,
        max: life,
        color,
        size: size * (0.6 + Math.random() * 0.8),
        spin: (Math.random() - 0.5) * 6,
        rot: Math.random() * TAU,
        star: Math.random() < 0.55,
        g: gravity,
      });
    }
  }

  ring(x, y, color) {
    this.rings.push({ x, y, r: 6, max: 60, life: 0.45, t: 0, color });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      const floor = this.groundY - 1;
      if (p.y > floor) {
        p.y = floor;
        p.vy *= -0.32;
        p.vx *= 0.82;
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      if (r.t >= r.life) {
        this.rings.splice(i, 1);
        continue;
      }
      r.r = 6 + (r.max - 6) * (r.t / r.life);
    }
  }

  render(pets) {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);

    this.drawGround();

    for (const pet of pets) this.drawShadow(pet);
    for (const pet of pets) pet.draw(ctx);

    for (const r of this.rings) {
      const k = 1 - r.t / r.life;
      ctx.save();
      ctx.globalAlpha = 0.5 * k;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2 * k + 0.5;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.28, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      const k = p.life / p.max;
      ctx.save();
      ctx.globalAlpha = Math.max(0, k);
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.star) {
        const s = p.size * 1.9;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(0, 0, s, 0);
        ctx.quadraticCurveTo(0, 0, 0, s);
        ctx.quadraticCurveTo(0, 0, -s, 0);
        ctx.quadraticCurveTo(0, 0, 0, -s);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawGround() {
    const { ctx } = this;
    const gy = this.groundY;
    const grad = ctx.createLinearGradient(0, gy - 26, 0, gy);
    grad.addColorStop(0, "rgba(120, 104, 72, 0)");
    grad.addColorStop(1, "rgba(120, 104, 72, 0.07)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, gy - 26, this.w, 26);
    ctx.fillStyle = "rgba(120, 104, 72, 0.12)";
    ctx.fillRect(0, gy, this.w, 1);
  }

  drawShadow(pet) {
    const { ctx } = this;
    const h = Math.max(0, this.groundY - pet.y);
    const k = Math.max(0.22, 1 - h / 620);
    const w = pet.drawW * 0.36 * (1.02 - (1 - k) * 0.18);
    ctx.save();
    ctx.globalAlpha = 0.17 * k;
    ctx.fillStyle = "#2c2c2a";
    ctx.beginPath();
    ctx.ellipse(pet.x, this.groundY + 1, w, 7 * k + 2, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
