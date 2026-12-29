export default {
  id: 'sinestrea',
  name: 'Sinestrea',
  color: '#d9536f',
  hp: 980,
  baseSpeed: 245,
  radius: 28,

  initState() {
    return {
      bloodFlowers: 0,    // Tầng Huyết hoa (đủ 5 tầng -> Huyết tế)
      sacrificeTimer: 0,  // Thời gian Huyết tế (8s)
      dash: 0,
      slash: null,
      echoTimer: 0
    };
  },

  isChanneling() {
    return false;
  },

  update(self, enemy, dt, api) {
    self.cd -= dt;
    self.dash -= dt;

    const inSacrifice = self.sacrificeTimer > 0;
    if (inSacrifice) {
      self.sacrificeTimer = Math.max(0, self.sacrificeTimer - dt);
      if (self.sacrificeTimer === 0) {
        const endHeal = Math.round((self.max - self.hp) * 0.1);
        if (endHeal > 0) {
          self.hp = Math.min(self.max, self.hp + endHeal);
          api.say(self, `Hút dư +${endHeal}`, '#c0395b');
        }
        api.ring(self, '#d9536f', 140);
        api.say(self, 'Hết Huyết tế', '#b83b56');
      }
    }

    // Tốc chạy: +35% khi Huyết tế, x2 khi lướt bật tường
    const v = self.base * (inSacrifice ? 1.35 : 1) * (self.dash > 0 ? 2 : 1);
    const wall = api.move(self, dt, v);
    if (wall) {
      api.burst(self.x, self.y, '#e87a90', 8, 150);
      if (inSacrifice) {
        api.aim(self, enemy);
        self.dash = 0.4;
        api.ring(self, '#d9536f', 85);
        api.say(self, 'Truy sát!', '#b83b56');
      }
    }

    const range = inSacrifice ? 3 * api.M : 1.75 * api.M;
    const atkCd = inSacrifice ? 0.52 : 0.65;

    if (self.cd <= 0 && !enemy.def.isInvulnerable?.(enemy) && api.dist(self, enemy) <= range) {
      self.cd = atkCd;

      // S1: Sát thương cơ bản + 9% máu đã mất của địch + kết liễu dưới 35% máu
      const baseDmg = inSacrifice ? 86 : 92;
      const missingHp = Math.max(0, enemy.max - enemy.hp);
      const executeBonus = enemy.hp / enemy.max <= 0.35 ? 45 : 0;
      const totalDmg = Math.round(baseDmg + missingHp * 0.09 + executeBonus);

      // Hút máu: 18% thường, 28% khi Huyết tế
      const lifestealRate = inSacrifice ? 0.28 : 0.18;
      const healed = Math.round(totalDmg * lifestealRate);
      if (healed > 0) {
        self.hp = Math.min(self.max, self.hp + healed);
        api.say(self, `🩸 +${healed}`, '#e05a7a');
      }

      // S2: Tích 5 Huyết hoa -> bật Huyết tế 8s
      if (!inSacrifice) {
        self.bloodFlowers = Math.min(5, self.bloodFlowers + 1);
        if (self.bloodFlowers >= 5) {
          self.bloodFlowers = 0;
          self.sacrificeTimer = 8;
          self.shield = Math.max(self.shield, self.max * 0.25);
          api.aim(self, enemy);
          self.dash = 0.35;
          api.say(self, 'HUYẾT TẾ!', '#a61c3c');
          api.ring(self, '#d9536f', 190);
          api.burst(self.x, self.y, '#d9536f', 36, 320);
          api.setShake(0.3);
        }
      } else {
        // Tia máu phụ khi đang Huyết tế
        const echoDmg = Math.round(totalDmg * 0.45);
        const echoHeal = Math.round(echoDmg * 0.25);
        self.hp = Math.min(self.max, self.hp + echoHeal);
        api.burst(enemy.x, enemy.y, '#ff8fa3', 10, 220);
        api.say(enemy, `-${totalDmg + echoDmg}`, '#a61c3c');
        api.hurt(enemy, totalDmg + echoDmg);
        self.slash = { t: 0.2, ranged: true };
        if (self.slash && (self.slash.t -= dt) <= 0) self.slash = null;
        return;
      }

      self.slash = { t: 0.18, ranged: false };
      api.ring(enemy, '#d9536f', 62);
      api.say(enemy, `-${totalDmg}`, '#b83b56');
      api.hurt(enemy, totalDmg);
    }

    if (self.slash && (self.slash.t -= dt) <= 0) self.slash = null;
  },

  drawUnder(self, enemy, ctx, api) {
    if (self.sacrificeTimer > 0) {
      api.circle(self.x, self.y, 3 * api.M, 'rgba(217,83,111,0.15)');
      api.circle(self.x, self.y, self.r + 10, null, 'rgba(224,90,122,0.8)');
    } else if (self.bloodFlowers > 0) {
      api.circle(self.x, self.y, self.r + 5, null, `rgba(217,83,111,${self.bloodFlowers * 0.14})`);
    }
  },

  drawOver(self, enemy, ctx, api) {
    if (self.slash && !api.isOver()) {
      const p = 1 - self.slash.t / 0.18;
      const fxp = self.x + (enemy.x - self.x) * p;
      const fyp = self.y + (enemy.y - self.y) * p;
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = 1 - k * 0.3;
        api.circle(
          fxp - (enemy.x - self.x) * k * 0.08,
          fyp - (enemy.y - self.y) * k * 0.08,
          (self.slash.ranged ? 15 : 11) - k * 2.5,
          '#d9536f'
        );
      }
      ctx.globalAlpha = 1;
    }
  },

  hasTrail(self) {
    return self.sacrificeTimer > 0 || self.dash > 0;
  },

  getEnergyPercent(self) {
    return self.sacrificeTimer > 0
      ? (self.sacrificeTimer / 8) * 100
      : (self.bloodFlowers / 5) * 100;
  },

  getStatusText(self) {
    if (self.sacrificeTimer > 0) {
      return `Huyết tế (hút 28% + tia máu): ${Math.ceil(self.sacrificeTimer)}s`;
    }
    return `Huyết hoa ${self.bloodFlowers}/5 · Hút máu 18% + S1`;
  }
};
