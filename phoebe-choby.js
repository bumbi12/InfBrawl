export default {
  id: 'phoebe-choby',
  name: 'Phoebe Choby',
  color: '#f2c14e',
  hp: 1060,
  baseSpeed: 222,
  radius: 28,

  initState() {
    return {
      light: 0,        // Tích Quang (đủ 4 tầng -> Phán Quyết)
      staffAngle: 0,
      swingTimer: 0,
      dash: 0,
      beam: null,
      motes: []
    };
  },

  isChanneling(self) {
    return Boolean(self.beam && self.beam.t > 0);
  },

  update(self, enemy, dt, api) {
    if (self.beam) {
      self.beam.t -= dt;
      if (self.beam.t <= 0) self.beam = null;
    }

    self.cd -= dt;
    self.dash -= dt;

    const v = self.base * (self.dash > 0 ? 1.85 : 1);
    const wall = api.move(self, dt, v);
    if (wall) {
      api.burst(self.x, self.y, '#ffe699', 8, 145);
      if (Math.random() < 0.5) {
        api.aim(self, enemy);
        self.dash = 0.3;
        api.ring(self, '#ffe699', 78);
      }
    }

    const toEnemy = Math.atan2(enemy.y - self.y, enemy.x - self.x);
    if (self.swingTimer > 0) {
      self.swingTimer = Math.max(0, self.swingTimer - dt);
      const p = 1 - self.swingTimer / 0.22;
      self.staffAngle = toEnemy - 0.9 + p * 1.8;
    } else {
      self.staffAngle = Math.atan2(self.vy, self.vx);
    }

    if (Math.random() < dt * 8 && self.motes.length < 18) {
      const a = Math.random() * Math.PI * 2;
      self.motes.push({
        x: self.x + Math.cos(a) * 34,
        y: self.y + Math.sin(a) * 34,
        a,
        r: 2.5 + Math.random() * 3.5,
        life: 0.95
      });
    }
    self.motes.forEach(m => {
      m.a += dt * 3.4;
      m.x = self.x + Math.cos(m.a) * (self.r + 14);
      m.y = self.y + Math.sin(m.a) * (self.r + 14);
      m.life -= dt;
    });
    self.motes = self.motes.filter(m => m.life > 0);

    const range = 2.9 * api.M;
    if (self.cd <= 0 && !enemy.def.isInvulnerable?.(enemy) && api.dist(self, enemy) <= range) {
      self.cd = 0.68;
      self.swingTimer = 0.22;
      self.light = Math.min(4, self.light + 1);

      const enemyStunned = (enemy.stun || 0) > 0;

      if (self.light >= 4) {
        self.light = 0;
        const dmg = enemyStunned ? 245 : 210;
        const heal = Math.round(self.max * 0.12);
        self.hp = Math.min(self.max, self.hp + heal);
        self.shield = Math.max(self.shield, self.max * 0.14);
        enemy.stun = Math.max(enemy.stun || 0, 1.2);
        self.beam = { t: 0.45, ang: toEnemy };

        api.setShake(0.32);
        api.ring(enemy, '#ffe699', 180);
        api.burst(enemy.x, enemy.y, '#f2c14e', 30, 290);
        api.say(self, `PHÁN QUYẾT +${heal}`, '#b8820a');
        api.hurt(enemy, dmg);
      } else {
        const baseDmg = 68 + self.light * 8;
        const dmg = Math.round(enemyStunned ? baseDmg * 1.35 : baseDmg);
        const heal = enemyStunned ? 35 : 20;
        self.hp = Math.min(self.max, self.hp + heal);
        api.ring(enemy, '#f2c14e', 65);
        api.burst(enemy.x, enemy.y, '#fff3bf', 10, 165);
        api.say(enemy, `-${dmg}`, '#b8820a');
        api.hurt(enemy, dmg);
      }
    }
  },

  drawUnder(self, enemy, ctx, api) {
    const t = api.last * 0.003;
    api.circle(self.x, self.y, self.r + 14, 'rgba(242,193,78,0.16)');
    if (self.light >= 3) {
      api.circle(self.x, self.y, self.r + 22 + Math.sin(t) * 3, null, 'rgba(255,230,153,0.7)');
    }
  },

  drawOver(self, enemy, ctx, api) {
    self.motes.forEach(m => {
      ctx.globalAlpha = Math.max(0, m.life);
      api.circle(m.x, m.y, m.r, '#fff3bf');
    });
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(self.x, self.y);
    ctx.rotate(self.staffAngle);

    ctx.strokeStyle = '#6f4e37';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(self.r - 12, 0);
    ctx.lineTo(self.r + 44, 0);
    ctx.stroke();

    ctx.strokeStyle = '#ffe699';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(self.r + 50, 0, 13, -1.25, 1.25);
    ctx.stroke();
    api.circle(self.r + 52, 0, 6, '#fff9db');

    if (self.beam && self.beam.t > 0) {
      ctx.globalAlpha = Math.min(1, self.beam.t * 2.5);
      ctx.fillStyle = 'rgba(255,243,191,0.6)';
      ctx.fillRect(self.r + 54, -22, api.W, 44);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(self.r + 54, -8, api.W, 16);
    }
    ctx.restore();
  },

  hasTrail(self) {
    return self.swingTimer > 0 || self.dash > 0 || self.light >= 3;
  },

  getEnergyPercent(self) {
    return (self.light / 4) * 100;
  },

  getStatusText(self) {
    return `Tụ Quang ${self.light}/4 · Hồi & Choáng 1.2s`;
  }
};
