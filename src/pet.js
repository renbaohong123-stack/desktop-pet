import { CONFIG, RARITY } from "./config.js";
import { pickLine } from "./speech.js";
import { getCustomLines, displayName } from "./store.js";

const TAU = Math.PI * 2;
const FOOT_PAD = (256 - 248) / 256; // 素材脚底距画布底部的留白比例
const HIT_W = 0.34;

let uid = 0;

export class Pet {
  constructor(def, x, y) {
    this.uid = ++uid;
    this.def = def;
    this.image = def.image;
    this.rarity = RARITY[def.rarity];

    this.x = x;
    this.y = y;
    this.homeX = x;

    this.vx = 0;
    this.vy = 0;
    this.rot = 0;
    this.spin = 0;

    this.state = "fall";
    this.t = 0;
    this.hopY = 0;

    this.facing = Math.random() < 0.5 ? -1 : 1;
    this.scale = 0.92 + Math.random() * 0.14;
    this.sx = 1;
    this.sy = 1;

    this.walkDir = 1;
    this.idleWait = 1.4 + Math.random() * 2.4;
    this.lineIndex = 0;
    this.introduced = false;
    this.lastLine = "";
    this.said = [];
    this.discovered = false;
    this.dragging = false;
    this.bounces = 0;
    this.flyT = 0;
    this.bornAt = performance.now();
  }

  get drawH() {
    return CONFIG.baseHeight * this.scale;
  }

  get drawW() {
    return this.drawH * (this.image.width / this.image.height);
  }

  get top() {
    return this.y - this.drawH * (1 - FOOT_PAD) - this.hopY;
  }

  hitTest(px, py) {
    const hw = this.drawW * HIT_W;
    const top = this.top - 4;
    const bottom = this.y + 10;
    if (py < top || py > bottom) return false;
    const nx = (px - this.x) / hw;
    const t = Math.min(1, Math.max(0, (py - top) / Math.max(1, bottom - top)));
    const widthAt = 0.55 + 0.55 * Math.sin(t * Math.PI * 0.9);
    return Math.abs(nx) <= widthAt;
  }

  startFall(spin) {
    this.state = "fall";
    this.t = 0;
    this.vy = 0;
    this.vx = (Math.random() - 0.5) * 60;
    this.spin = spin;
  }

  land(stage) {
    this.y = stage.groundY;
    this.state = "land";
    this.t = 0;
    this.rot = 0;
    this.spin = 0;
    this.vy = 0;
    this.vx = 0;
    this.hopY = 0;

    stage.burst(this.x + (Math.random() - 0.5) * this.drawW * 0.4, this.groundY, {
      count: 6,
      color: "#c9c4b4",
      speed: 90,
      size: 2.4,
      life: 0.5,
    });

    if (this.rarity.sparkle > 0) {
      stage.burst(this.x, this.y - this.drawH * 0.55, {
        count: this.rarity.sparkle,
        color: this.rarity.color,
        speed: 165,
        size: 4,
        life: 1.3,
        gravity: 45,
      });
      stage.burst(this.x, this.y - this.drawH * 0.5, {
        count: Math.ceil(this.rarity.sparkle / 2),
        color: "#fffdf4",
        speed: 110,
        size: 2.6,
        life: 0.9,
        gravity: 30,
      });
    }
    if (this.rarity.ring) stage.ring(this.x, this.groundY, this.rarity.color);
  }

  startWalk() {
    this.state = "walk";
    this.t = 0;
    this.walkDir = Math.random() < 0.5 ? -1 : 1;
    this.facing = this.walkDir;
    this.walkTime = 2 + Math.random() * 2.6;
  }

  turnAround() {
    this.walkDir *= -1;
    this.facing = this.walkDir;
  }

  // 甩出去：初速由松手时的拖拽速度决定
  throwOut(vx, vy) {
    this.state = "fly";
    this.t = 0;
    this.flyT = 0;
    this.bounces = 0;
    this.vx = Math.max(-2200, Math.min(2200, vx));
    this.vy = Math.max(-2000, Math.min(2000, vy));
    this.spin = Math.max(-9, Math.min(9, this.vx * 0.006));
    this.rot = 0;
    this.sx = 1;
    this.sy = 1;
    this.hopY = 0;
  }

  react(stage) {
    if (this.state === "drag" || this.state === "fall" || this.state === "fly") return null;
    this.state = "react";
    this.t = 0;
    this.hopY = 0;
    stage.burst(this.x, this.y - this.drawH * 0.9, {
      count: 4,
      color: this.rarity.color,
      speed: 110,
      size: 2.2,
      life: 0.6,
    });

    // 第一次打招呼先自报家门，之后随机说，且不重复最近说过的
    if (!this.introduced) {
      this.introduced = true;
      this.lastLine = `我是${displayName(this.def)}`;
      this.said.push(this.lastLine);
      return this.lastLine;
    }
    const line = pickLine(this.def, this.said, getCustomLines(this.def.id));
    this.lastLine = line;
    this.said.push(line);
    if (this.said.length > 6) this.said.shift();
    return line;
  }

  update(dt, stage, pets) {
    this.t += dt;

    switch (this.state) {
      case "fall": {
        this.vy += CONFIG.gravity * dt;
        this.y += this.vy * dt;
        this.x += this.vx * dt;
        this.rot += this.spin * dt;
        const minX = 70 + this.drawW * HIT_W;
        const maxX = stage.w - 70 - this.drawW * HIT_W;
        if (this.x < minX) {
          this.x = minX;
          this.vx = Math.abs(this.vx) * 0.6;
        }
        if (this.x > maxX) {
          this.x = maxX;
          this.vx = -Math.abs(this.vx) * 0.6;
        }
        if (this.y >= stage.groundY) this.land(stage);
        break;
      }

      case "land": {
        const d = 0.3;
        const t = Math.min(1, this.t / d);
        if (t < 0.42) {
          const k = t / 0.42;
          this.sy = 1 - 0.17 * k;
          this.sx = 1 + 0.17 * k;
        } else {
          const u = (t - 0.42) / 0.58;
          const w = Math.sin(u * Math.PI);
          this.sy = 0.83 + 0.17 * u + 0.05 * w;
          this.sx = 1.17 - 0.17 * u - 0.045 * w;
        }
        if (t >= 1) {
          this.sx = 1;
          this.sy = 1;
          this.state = "idle";
          this.t = 0;
          this.idleWait = 1.6 + Math.random() * 2.6;
        }
        break;
      }

      case "idle": {
        const p = Math.sin((this.t * TAU) / 2.6);
        this.sy = 1 + 0.019 * p;
        this.sx = 1 - 0.009 * p;
        if (this.t > this.idleWait) {
          if (Math.random() < 0.6) this.startWalk();
          else {
            this.t = 0;
            this.idleWait = 2 + Math.random() * 3.5;
          }
        }
        break;
      }

      case "walk": {
        const p = this.t * (TAU / 0.34);
        const s = Math.abs(Math.sin(p));
        this.sy = 1 - 0.022 * s;
        this.sx = 1 + 0.022 * s;
        this.hopY = s * 3;
        this.rot = Math.sin(p) * 0.022 * this.walkDir;
        this.x += CONFIG.walkSpeed * this.walkDir * dt;

        // 先夹住位置，再判断是否逆着走，避免在边界上每帧反复转身造成抖动
        const minX = 70 + this.drawW * HIT_W;
        const maxX = stage.w - 70 - this.drawW * HIT_W;
        if (this.x <= minX) {
          this.x = minX;
          if (this.walkDir < 0) this.turnAround();
        } else if (this.x >= maxX) {
          this.x = maxX;
          if (this.walkDir > 0) this.turnAround();
        }

        const drift = this.x - this.homeX;
        if ((drift > 210 && this.walkDir > 0) || (drift < -210 && this.walkDir < 0)) {
          this.turnAround();
        }

        if (this.t > this.walkTime) {
          this.state = "idle";
          this.t = 0;
          this.hopY = 0;
          this.rot = 0;
          this.sx = 1;
          this.sy = 1;
          this.idleWait = 2 + Math.random() * 4;
        }
        break;
      }

      case "drag": {
        this.sy = 1.02;
        this.sx = 0.99;
        break;
      }

      case "fly": {
        // 抛物飞行：撞四壁回弹，靠空气阻力 + 时长上限收势
        this.flyT += dt;
        this.vy += CONFIG.gravity * 0.5 * dt;
        this.vx *= Math.pow(0.55, dt); // 空气阻力
        this.spin *= Math.pow(0.75, dt);
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.rot += this.spin * dt;

        const g = stage.groundY;
        const hw = this.drawW * 0.26;
        const headTop = this.drawH * (1 - FOOT_PAD);

        // 飞太久就松开手，让它自然落下收尾
        if (this.flyT > 2.2) {
          this.vx = 0;
          this.spin = 0;
          this.vy = Math.max(this.vy, 0);
          this.state = "fall";
          this.t = 0;
          break;
        }

        if (this.x < hw) {
          this.x = hw;
          this.vx = Math.abs(this.vx) * 0.62;
          this.spin *= 0.6;
          stage.burst(this.x, this.y - this.drawH * 0.5, {
            count: 3,
            color: "#cfc9b8",
            speed: 70,
            size: 2,
            life: 0.4,
          });
        } else if (this.x > stage.w - hw) {
          this.x = stage.w - hw;
          this.vx = -Math.abs(this.vx) * 0.62;
          this.spin *= 0.6;
          stage.burst(this.x, this.y - this.drawH * 0.5, {
            count: 3,
            color: "#cfc9b8",
            speed: 70,
            size: 2,
            life: 0.4,
          });
        }

        if (this.y < headTop) {
          this.y = headTop;
          this.vy = Math.abs(this.vy) * 0.42;
          this.spin *= 0.7;
        }

        if (this.y >= g) {
          this.y = g;
          if (this.vy > 220 && this.bounces < 8) {
            // 有劲儿就再弹起来，横向速度保留一部分
            this.bounces++;
            this.vy = -this.vy * 0.5;
            this.vx *= 0.88;
            this.spin *= 0.75;
            stage.burst(this.x, g, {
              count: 4,
              color: "#c9c4b4",
              speed: 80,
              size: 2.2,
              life: 0.45,
            });
          } else {
            // 贴地滑行：靠摩擦力慢慢停，不是一碰就死
            this.vy = 0;
            this.vx *= Math.pow(0.22, dt);
            this.spin *= Math.pow(0.3, dt);
            if (Math.abs(this.vx) < 70) {
              this.vx = 0;
              this.spin = 0;
              this.rot = 0;
              this.bounces = 0;
              this.state = "land";
              this.t = 0;
              break;
            }
          }
        }
        break;
      }

      case "react": {
        const t = Math.min(1, this.t / 0.42);
        this.hopY = Math.sin(t * Math.PI) * 22;
        const s = Math.sin(t * Math.PI);
        this.sy = 1 + 0.05 * s;
        this.sx = 1 - 0.035 * s;
        if (t >= 1) {
          this.hopY = 0;
          this.sx = 1;
          this.sy = 1;
          this.state = "idle";
          this.t = 0;
          this.idleWait = 2 + Math.random() * 3;
        }
        break;
      }
    }
  }

  draw(ctx) {
    const w = this.drawW;
    const h = this.drawH;
    ctx.save();
    ctx.translate(this.x, this.y - this.hopY);
    ctx.rotate(this.rot);
    ctx.scale(this.facing * this.sx, this.sy);
    ctx.drawImage(this.image, -w / 2, -h * (1 - FOOT_PAD), w, h);
    ctx.restore();
  }
}
