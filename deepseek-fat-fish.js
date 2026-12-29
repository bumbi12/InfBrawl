export default {
  id: 'deepseek-fat-fish',
  name: 'DeepSeek Fat Fish',
  color: '#2b7de9',
  hp: 1020,
  baseSpeed: 168,
  radius: 33,

  initState() {
    return {
      heat: 0,       // Nhiệt nồi (đủ 7 tầng -> Nồi Sôi)
      boilTimer: 0,  // Thời gian Nồi Canh Bùng Sôi (3.5s)
      bubbles: []
    };
  },

  isChanneling() {
    return false;
  },

  update(self, enemy, dt, api) {
    self.cd -= dt;
    if (self.boilTimer > 0) self.boilTimer = Math.max(0, self.boilTimer - dt);

    const speedMul = self.boilTimer > 0 ? 1.15 : 1;
    const wall = api.move(self, dt, self.base * speedMul);
    if (wall) {
      api.burst(self.x, self.y, '#74c0fc', 7, 120);
    }

    if (Math.random() < dt * (self.boilTimer > 0 ? 12 : 5) && self.bubbles.length < 20) {
      const a = Math.random() * Math.PI * 2;
      const distR = self.r + 6 + Math.random() * 22;
      self.bubbles.push({
        x: self.x + Math.cos(a) * distR,
        y: self.y + Math.sin(a) * distR,
        r: 3 + Math.random() * 5,
        vy: -22 - Math.random() * 18,
        life: 0.85
      });
    }
    self.bubbles.forEach(b => { b.y += b.vy * dt; b.life -= dt; });
    self.bubbles = self.bubbles.filter(b => b.life > 0);

    const range = (self.boilTimer > 0 ? 2.35 : 1.95) * api.M;
    if (self.cd <= 0 && !enemy.def.isInvulnerable?.(enemy) && api.dist(self, enemy) <= range) {
      self.cd = self.boilTimer > 0 ? 0.72 : 0.92;
      self.heat = Math.min(7, self.heat + 1);

      if (self.heat >= 7) {
        self.heat = 0;
        self.boilTimer = 3.5;
        self.shield = Math.max(self.shield, self.max * 0.08);
        const dmg = 115;
        const heal = Math.round(self.max * 0.06);
        self.hp = Math.min(self.max, self.hp + heal);

        api.setShake(0.24);
        api.ring(self, '#4dabf7', 155);
        api.burst(enemy.x, enemy.y, '#74c0fc', 22, 230);
        api.say(self, `NỒI SÔI +${heal}`, '#1c64c8');
        api.hurt(enemy, dmg);
      } else {
        const dmg = self.boilTimer > 0 ? 62 : 48;
        const heal = self.boilTimer > 0 ? 10 : 6;
        self.hp = Math.min(self.max, self.hp + heal);
        api.ring(enemy, '#4dabf7', 58);
        api.say(enemy, `-${dmg}`, '#1c64c8');
        api.hurt(enemy, dmg);
      }
    }
  },

  drawUnder(self, enemy, ctx, api) {
    const t = api.last * 0.004;
    api.circle(self.x, self.y, self.r + 12 + Math.sin(t) * 3, 'rgba(77,171,247,0.16)');
    if (self.boilTimer > 0) {
      api.circle(self.x, self.y, 2.35 * api.M, null, 'rgba(116,192,252,0.3)');
    }
  },

  drawOver(self, enemy, ctx, api) {
    self.bubbles.forEach(b => {
      ctx.globalAlpha = Math.max(0, b.life);
      api.circle(b.x, b.y, b.r, 'rgba(165,216,255,0.45)', '#d0ebff');
    });
    ctx.globalAlpha = 1;

    api.circle(self.x, self.y, self.r + 2, null, '#1864ab');
  },

  hasTrail(self) {
    return self.boilTimer > 0;
  },

  getEnergyPercent(self) {
    return self.boilTimer > 0 ? (self.boilTimer / 3.5) * 100 : (self.heat / 7) * 100;
  },

  getStatusText(self) {
    if (self.boilTimer > 0) return `Nồi Canh Bùng Sôi: ${Math.ceil(self.boilTimer)}s`;
    return `Nhiệt nồi ${self.heat}/7 · Đánh trúng +1 nhiệt`;
  }
};
