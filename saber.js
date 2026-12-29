export default {
  id: 'saber',
  name: 'Saber',
  color: '#5b8def',
  hp: 1150,
  baseSpeed: 195,
  radius: 30,

  initState() {
    return {
      mana: 0,           // Tích nộ S2 (0 -> 10)
      aimWallsLeft: 0,   // Số lần bật tường tự ngắm sau Excalibur (5)
      swordAngle: 0,
      swingTimer: 0,
      swordScale: 1,
      excaliburBeam: null
    };
  },

  isChanneling(self) {
    return Boolean(self.excaliburBeam && self.excaliburBeam.t > 0);
  },

  update(self, enemy, dt, api) {
    if (self.excaliburBeam) {
      self.excaliburBeam.t -= dt;
      if (self.excaliburBeam.t <= 0) {
        self.excaliburBeam = null;
        self.swordScale = 1;
      }
    }

    if ((self.stun || 0) > 0) {
      self.stun = Math.max(0, self.stun - dt);
      if (self.swingTimer > 0) self.swingTimer = Math.max(0, self.swingTimer - dt);
      return;
    }

    self.cd -= dt;

    const wall = api.move(self, dt, self.base);
    if (wall) {
      api.burst(self.x, self.y, '#9ec5ff', 7, 130);
      if (self.aimWallsLeft > 0) {
        self.aimWallsLeft--;
        api.aim(self, enemy);
        api.ring(self, '#f5d76e', 85);
        api.say(self, `Khoá mục tiêu! (${self.aimWallsLeft})`, '#2f66d0');
      }
    }

    // Hướng kiếm bám theo chuyển động / địch
    const targetAng = Math.atan2(enemy.y - self.y, enemy.x - self.x);
    if (self.swingTimer > 0) {
      self.swingTimer = Math.max(0, self.swingTimer - dt);
      const p = 1 - self.swingTimer / 0.24;
      self.swordAngle = targetAng - 1.2 + p * 2.4;
    } else {
      self.swordAngle = Math.atan2(self.vy, self.vx);
    }

    const reach = 2.15 * api.M * self.swordScale;
    if (self.cd <= 0 && !enemy.def.isInvulnerable?.(enemy) && api.dist(self, enemy) <= reach) {
      self.cd = 0.85;
      self.swingTimer = 0.24;

      // S1: Chém thường hồi 10% máu đã mất
      const missingHp = Math.max(0, self.max - self.hp);
      const healS1 = Math.round(missingHp * 0.1);
      if (healS1 > 0) {
        self.hp = Math.min(self.max, self.hp + healS1);
        api.say(self, `+${healS1} HP`, '#2e9e6b');
      }

      // S2: Tích nộ mỗi lần chém trúng, đủ 10 -> Excalibur
      self.mana = Math.min(10, self.mana + 1);
      let dmg = 65;

      if (self.mana >= 10) {
        self.mana = 0;
        self.swordScale = 1.9;
        self.aimWallsLeft = 5;
        self.excaliburBeam = { t: 0.45, ang: targetAng };

        dmg = 210;
        const exHeal = Math.round(self.max * 0.18);
        self.hp = Math.min(self.max, self.hp + exHeal);

        enemy.stun = Math.max(enemy.stun || 0, 2);
        api.say(self, `EXCALIBUR! +${exHeal} HP`, '#d49b1a');
        api.say(enemy, 'CHOÁNG 2s!', '#2f66d0');
        api.ring(enemy, '#f5d76e', 180);
        api.burst(enemy.x, enemy.y, '#f5d76e', 34, 340);
        api.setShake(0.45);
      } else {
        api.ring(enemy, '#5b8def', 58);
      }

      api.say(enemy, `-${dmg}`, '#2f66d0');
      api.hurt(enemy, dmg);
    }
  },

  drawUnder(self, enemy, ctx, api) {
    if (self.aimWallsLeft > 0) {
      api.circle(self.x, self.y, self.r + 8, null, 'rgba(245,215,110,0.75)');
    }
  },

  drawOver(self, enemy, ctx, api) {
    // Thanh kiếm chạy theo Saber + animation chém
    const len = 56 * self.swordScale;
    const width = (self.swingTimer > 0 ? 11 : 7) * self.swordScale;

    ctx.save();
    ctx.translate(self.x, self.y);
    ctx.rotate(self.swordAngle);

    // Luồng sáng khi vung kiếm
    if (self.swingTimer > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, self.r + len * 0.75, -0.9, 0.9);
      ctx.strokeStyle = self.swordScale > 1.2 ? 'rgba(245,215,110,0.75)' : 'rgba(158,197,255,0.65)';
      ctx.lineWidth = 10 * self.swordScale;
      ctx.stroke();
    }

    // Chuôi & chắn kiếm
    ctx.fillStyle = '#3b4d6b';
    ctx.fillRect(self.r - 8, -3, 12, 6);
    ctx.fillStyle = '#f5d76e';
    ctx.fillRect(self.r + 2, -width * 1.3, 6, width * 2.6);

    // Lưỡi kiếm
    ctx.fillStyle = self.swordScale > 1.2 ? '#fff3b0' : '#e8f2ff';
    ctx.beginPath();
    ctx.moveTo(self.r + 8, -width * 0.55);
    ctx.lineTo(self.r + 8 + len, 0);
    ctx.lineTo(self.r + 8, width * 0.55);
    ctx.closePath();
    ctx.fill();

    // Cột sáng Excalibur
    if (self.excaliburBeam && self.excaliburBeam.t > 0) {
      ctx.globalAlpha = Math.min(1, self.excaliburBeam.t * 2.5);
      ctx.fillStyle = 'rgba(245,215,110,0.55)';
      ctx.fillRect(self.r + 12, -26, api.W, 52);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(self.r + 12, -10, api.W, 20);
    }
    ctx.restore();

    if ((self.stun || 0) > 0) {
      ctx.font = '22px sans-serif';
      ctx.fillText('💫', self.x, self.y - self.r - 12);
    }
  },

  hasTrail(self) {
    return self.swingTimer > 0 || self.aimWallsLeft > 0;
  },

  getEnergyPercent(self) {
    return self.mana * 10;
  },

  getStatusText(self) {
    const wallTxt = self.aimWallsLeft > 0 ? ` · Ngắm tường: ${self.aimWallsLeft}` : '';
    return `Nộ Excalibur ${self.mana}/10${wallTxt}`;
  }
};
