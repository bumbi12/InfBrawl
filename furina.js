export default {
  id: 'furina',
  name: 'Furina',
  color: '#4ea8de',
  hp: 940,
  baseSpeed: 182,
  radius: 29,

  initState() {
    return {
      arkhe: 'ousia', // 'ousia' (công) | 'pneuma' (thủ/hồi)
      switchTimer: 5.0,
      tickTimer: 0,
      charge: 0,
      wave: null,
      bubbles: []
    };
  },

  isChanneling() {
    return false;
  },

  update(self, enemy, dt, api) {
    self.cd -= dt;
    self.tickTimer += dt;
    self.switchTimer -= dt;

    if (self.switchTimer <= 0) {
      self.arkhe = self.arkhe === 'ousia' ? 'pneuma' : 'ousia';
      self.switchTimer = self.arkhe === 'ousia' ? 5.2 : 4.2;
      self.tickTimer = 0;
      if (self.arkhe === 'pneuma') {
        self.shield = Math.max(self.shield, self.max * 0.08);
        api.ring(self, '#72efdd', 105);
        api.say(self, 'Pneuma · Khiên nhẹ', '#1d7874');
      } else {
        api.ring(self, '#4ea8de', 105);
        api.say(self, 'Ousia · Công', '#1b6ca8');
      }
    }

    const tickInterval = self.arkhe === 'ousia' ? 1.65 : 1.75;
    if (self.tickTimer >= tickInterval) {
      self.tickTimer = 0;
      if (self.arkhe === 'ousia' && !enemy.def.isInvulnerable?.(enemy)) {
        if (api.dist(self, enemy) <= 2.8 * api.M) {
          const dot = 16;
          api.burst(enemy.x, enemy.y, '#4ea8de', 6, 105);
          api.say(enemy, `-${dot}`, '#1b6ca8');
          api.hurt(enemy, dot);
        }
      } else if (self.arkhe === 'pneuma') {
        const heal = 20;
        self.hp = Math.min(self.max, self.hp + heal);
        api.ring(self, '#80ffdb', 65);
        api.say(self, `+${heal}`, '#1d7874');
      }
    }

    const wall = api.move(self, dt, self.base);
    if (wall) {
      api.burst(self.x, self.y, '#90e0ef', 7, 120);
      if (Math.random() < 0.35) api.aim(self, enemy);
    }

    if (Math.random() < dt * 5 && self.bubbles.length < 18) {
      self.bubbles.push({
        x: self.x + (Math.random() - 0.5) * 44,
        y: self.y + (Math.random() - 0.5) * 44,
        r: 3 + Math.random() * 5,
        vy: -26 - Math.random() * 22,
        life: 1.0
      });
    }
    self.bubbles.forEach(b => { b.y += b.vy * dt; b.life -= dt; });
    self.bubbles = self.bubbles.filter(b => b.life > 0);

    if (self.cd <= 0 && !enemy.def.isInvulnerable?.(enemy) && api.dist(self, enemy) <= 2.15 * api.M) {
      self.cd = 0.85;
      self.charge++;

      if (self.charge >= 7) {
        self.charge = 0;
        const dmg = 135;
        const heal = Math.round(self.max * 0.07);
        self.hp = Math.min(self.max, self.hp + heal);
        self.wave = { x: self.x, y: self.y, tx: enemy.x, ty: enemy.y, t: 0.42 };
        api.setShake(0.25);
        api.ring(enemy, '#48cae4', 155);
        api.burst(enemy.x, enemy.y, '#90e0ef', 22, 240);
        api.say(self, `SÓNG VỖ +${heal}`, '#1b6ca8');
        api.hurt(enemy, dmg);
      } else {
        const dmg = self.arkhe === 'ousia' ? 52 : 38;
        api.ring(enemy, '#4ea8de', 55);
        api.say(enemy, `-${dmg}`, '#1b6ca8');
        api.hurt(enemy, dmg);
      }
    }

    if (self.wave && (self.wave.t -= dt) <= 0) self.wave = null;
  },

  drawUnder(self, enemy, ctx, api) {
    const phase = api.last * 0.004;
    const col = self.arkhe === 'ousia' ? 'rgba(78,168,222,0.18)' : 'rgba(114,239,221,0.18)';
    api.circle(self.x, self.y, self.r + 16 + Math.sin(phase) * 3, col);

    if (self.arkhe === 'ousia') {
      api.circle(self.x, self.y, 2.8 * api.M, null, 'rgba(78,168,222,0.16)');
    }
  },

  drawOver(self, enemy, ctx, api) {
    self.bubbles.forEach(b => {
      ctx.globalAlpha = Math.max(0, b.life);
      api.circle(b.x, b.y, b.r, null, '#caf0f8');
    });
    ctx.globalAlpha = 1;

    if (self.wave) {
      const p = 1 - self.wave.t / 0.42;
      const cx = self.wave.x + (self.wave.tx - self.wave.x) * p;
      const cy = self.wave.y + (self.wave.ty - self.wave.y) * p;
      ctx.globalAlpha = 1 - p;
      api.circle(cx, cy, 30 + p * 55, 'rgba(72,202,228,0.3)', '#90e0ef');
      ctx.globalAlpha = 1;
    }
  },

  hasTrail(self) {
    return self.arkhe === 'ousia';
  },

  getEnergyPercent(self) {
    return (self.charge / 7) * 100;
  },

  getStatusText(self) {
    const mode = self.arkhe === 'ousia' ? 'Ousia (rỉa gần)' : 'Pneuma (hồi nhẹ)';
    return `${mode} · Sóng vỗ ${self.charge}/7`;
  }
};
