export default {
  id: 'acheron',
  name: 'Acheron',
  color: '#9b5de5',
  hp: 1120,
  baseSpeed: 205,
  radius: 30,

  initState() {
    return {
      stacks: 0,
      ultTimer: 0,
      dash: 0,
      slash: null,
      slashes: []
    };
  },

  isChanneling(self) {
    return self.ultTimer > 0;
  },

  update(self, enemy, dt, api) {
    self.cd -= dt;
    self.dash -= dt;

    if (self.ultTimer > 0) {
      self.ultTimer = Math.max(0, self.ultTimer - dt);
    }

    const v = self.base * (self.dash > 0 ? 2.1 : 1);
    const wall = api.move(self, dt, v);
    if (wall) {
      api.burst(self.x, self.y, '#c77dff', 10, 160);
      if (Math.random() < 0.45) {
        api.aim(self, enemy);
        self.dash = 0.35;
        api.ring(self, '#9b5de5', 90);
      }
    }

    const range = self.ultTimer > 0 ? 3.4 * api.M : 2.2 * api.M;
    const atkCd = self.ultTimer > 0 ? 0.45 : 0.78;

    if (self.cd <= 0 && !enemy.def.isInvulnerable?.(enemy) && api.dist(self, enemy) <= range) {
      self.cd = atkCd;

      if (self.stacks >= 9) {
        self.stacks = 0;
        self.ultTimer = 1.6;
        const dmg = 235;
        self.slashes = [
          { ang: -0.65, t: 0.55, col: '#ff2a6d' },
          { ang: 0.55, t: 0.5, col: '#c77dff' },
          { ang: 0.05, t: 0.45, col: '#ffffff' }
        ];
        api.setBolt({ t: 0.55, from: self, to: enemy });
        api.setShake(0.5);
        api.ring(enemy, '#ff2a6d', 210);
        api.ring(enemy, '#240046', 140);
        api.burst(enemy.x, enemy.y, '#ff2a6d', 36, 360);
        api.burst(enemy.x, enemy.y, '#9b5de5', 28, 280);
        api.say(enemy, `HƯ VÔ -${dmg}`, '#ff2a6d');
        api.hurt(enemy, dmg, { ignoreShield: true });
      } else {
        self.stacks++;
        const dmg = 62 + self.stacks * 4;
        self.slash = { t: 0.24, ang: Math.atan2(enemy.y - self.y, enemy.x - self.x) };
        api.ring(enemy, '#9b5de5', 68);
        api.burst(enemy.x, enemy.y, '#c77dff', 12, 190);
        api.say(enemy, `-${dmg}`, '#7b2cbf');
        api.hurt(enemy, dmg);
      }
    }

    if (self.slash && (self.slash.t -= dt) <= 0) self.slash = null;
    self.slashes.forEach(s => { s.t -= dt; });
    self.slashes = self.slashes.filter(s => s.t > 0);
  },

  drawUnder(self, enemy, ctx, api) {
    const t = api.last * 0.002;
    ctx.save();
    ctx.translate(self.x, self.y);
    ctx.rotate(t);
    ctx.strokeStyle = 'rgba(199,125,255,0.45)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 10]);
    api.circle(0, 0, self.r + 14, null, 'rgba(155,93,229,0.55)');
    ctx.restore();

    if (self.ultTimer > 0) {
      ctx.fillStyle = `rgba(16,4,32,${Math.min(0.42, self.ultTimer * 0.3)})`;
      ctx.fillRect(0, 0, api.W, api.W);
      api.circle(enemy.x, enemy.y, 130, 'rgba(255,42,109,0.12)');
    }
  },

  drawOver(self, enemy, ctx, api) {
    if (self.slash && !api.isOver()) {
      const p = 1 - self.slash.t / 0.24;
      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.rotate(self.slash.ang);
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = '#e0aaff';
      ctx.lineWidth = 6 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.moveTo(-75, -18);
      ctx.lineTo(75, 18);
      ctx.stroke();
      ctx.restore();
    }

    self.slashes.forEach(s => {
      const alpha = Math.max(0, s.t / 0.55);
      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.rotate(s.ang);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.col;
      ctx.lineWidth = 14 * alpha + 2;
      ctx.beginPath();
      ctx.moveTo(-240, 0);
      ctx.lineTo(240, 0);
      ctx.stroke();
      ctx.restore();
    });

    if (self.stacks > 0) {
      ctx.font = '800 12px Nunito,sans-serif';
      ctx.fillStyle = '#e0aaff';
      ctx.fillText(`✦ ${self.stacks}/9`, self.x, self.y + self.r + 16);
    }
  },

  hasTrail(self) {
    return self.dash > 0 || self.ultTimer > 0;
  },

  getEnergyPercent(self) {
    return (self.stacks / 9) * 100;
  },

  getStatusText(self) {
    if (self.ultTimer > 0) return 'Nhát Chém Hư Vô (bỏ qua giáp)';
    return `Mộng tàn ${self.stacks}/9 · Đòn 9 cắt giáp`;
  }
};
