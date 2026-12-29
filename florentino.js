export default {
  id: 'florentino',
  name: 'Florentino',
  color: '#c84b7c',
  hp: 1080,
  baseSpeed: 232,
  radius: 29,

  initState() {
    return {
      flowers: [],         // Hoa mọc quanh kẻ địch (tối đa 3)
      spawnTimer: 0.7,     // Nhịp bung hoa gần địch
      petals: 0,           // Hoa đang giữ
      comboStep: 0,        // 0: Chọt | 1: Quẹt | 2: Lướt ra + bung hoa tiếp
      ultTimer: 0,         // Thời gian Hào Hoa (6s)
      ultCharge: 0,        // Tích nộ (0 -> 6)
      dashTimer: 0,
      bladeAngle: 0.65,    // Góc kiếm lôi nhẹ sang bên
      thrustTimer: 0,      // Nhịp chọt
      sweepTimer: 0,       // Nhịp quẹt
      retreatTimer: 0,     // Nhịp lướt ra
      slashes: [],         // Vệt kiếm nghệ thuật trên địch
      petalsFx: [],
      suckPetals: [],      // Cánh hoa hút ngược từ điểm nhặt về thân Florentino
      afterimages: []
    };
  },

  isChanneling() {
    return false;
  },

  update(self, enemy, dt, api) {
    self.cd -= dt;
    self.dashTimer = Math.max(0, self.dashTimer - dt);
    self.thrustTimer = Math.max(0, self.thrustTimer - dt);
    self.sweepTimer = Math.max(0, self.sweepTimer - dt);
    self.retreatTimer = Math.max(0, self.retreatTimer - dt);
    self.ultCharge = Math.min(6, self.ultCharge);

    const inDuel = self.ultTimer > 0;
    if (inDuel) {
      self.ultTimer = Math.max(0, self.ultTimer - dt);
      if (self.ultTimer === 0) {
        api.say(self, 'Hết Hào Hoa', '#9e2b58');
      }
    }

    // Helper: spawn hoa ngay gần kẻ địch (nhưng vẫn nằm gọn trong sàn)
    const spawnNearEnemy = (count = 1) => {
      for (let i = 0; i < count; i++) {
        if (self.flowers.length >= 3) break;
        const a = Math.random() * Math.PI * 2;
        const distR = 52 + Math.random() * 58;
        const pad = 64;
        const fx = Math.max(pad, Math.min(api.W - pad, enemy.x + Math.cos(a) * distR));
        const fy = Math.max(pad, Math.min(api.W - pad, enemy.y + Math.sin(a) * distR));
        self.flowers.push({
          x: fx,
          y: fy,
          life: 6.5,
          pulse: Math.random() * 6.28
        });
        api.ring({ x: fx, y: fy }, '#ff80ab', 38);
      }
    };

    // Helper: tạo chùm cánh hoa bay ngược từ vị trí nhặt về thân Florentino
    const spawnSuckPetals = (fx, fy, count = 7) => {
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 1.1;
        const baseAng = Math.atan2(self.y - fy, self.x - fx);
        self.suckPetals.push({
          x: fx + (Math.random() - 0.5) * 14,
          y: fy + (Math.random() - 0.5) * 14,
          ang: baseAng + spread,
          rot: Math.random() * Math.PI * 2,
          speed: 360 + Math.random() * 220,
          life: 0.42 + Math.random() * 0.16,
          col: i % 3 === 0 ? '#ffe082' : '#ff80ab'
        });
      }
    };

    // Logic hoa spawn gần kẻ địch
    self.spawnTimer -= dt;
    if (self.spawnTimer <= 0) {
      self.spawnTimer = inDuel ? 0.95 : 1.55;
      spawnNearEnemy(self.flowers.length === 0 ? 2 : 1);
    }

    // Tìm hoa gần địch nhất (ưu tiên nhặt hoa quanh kẻ địch)
    let targetFlower = null;
    let bestEnemyScore = Infinity;
    for (const f of self.flowers) {
      f.life -= dt;
      f.pulse += dt * 5.2;

      const dSelf = api.dist(self, f);
      if (dSelf <= self.r + 22) {
        f.life = 0;
        self.petals = Math.min(3, self.petals + 1);
        self.cd = Math.min(self.cd, 0.14);
        self.dashTimer = 0.24;
        const heal = Math.round(self.max * (inDuel ? 0.055 : 0.04));
        self.hp = Math.min(self.max, self.hp + heal);
        spawnSuckPetals(f.x, f.y, inDuel ? 10 : 7);
        api.burst(f.x, f.y, '#ff80ab', 10, 160);
        api.ring(self, '#ff80ab', 72);
        api.say(self, `❀ +${heal}`, '#c2185b');
        continue;
      }

      const dEnemy = api.dist(enemy, f);
      const score = dEnemy * 0.75 + dSelf * 0.25;
      if (score < bestEnemyScore) {
        bestEnemyScore = score;
        targetFlower = f;
      }
    }
    self.flowers = self.flowers.filter(f => f.life > 0);

    // Cập nhật cánh hoa hút về thân Florentino
    for (const p of self.suckPetals) {
      const dx = self.x - p.x;
      const dy = self.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const desired = Math.atan2(dy, dx);
      // Uốn cong nhẹ để cánh hoa xoáy vào thân
      const diff = Math.atan2(Math.sin(desired - p.ang), Math.cos(desired - p.ang));
      p.ang += diff * Math.min(1, dt * 14);
      const stepDist = Math.min(d, p.speed * dt);
      p.x += Math.cos(p.ang) * stepDist;
      p.y += Math.sin(p.ang) * stepDist;
      p.rot += dt * 12;
      p.life -= dt;
      if (d <= self.r * 0.75) p.life = 0;
    }
    self.suckPetals = self.suckPetals.filter(p => p.life > 0);

    // Di chuyển: ưu tiên lướt qua hoa gần địch, nếu đang lướt ra sau thì giữ hướng lùi
    const speedMul = (inDuel ? 1.28 : 1) * (self.dashTimer > 0 ? 1.75 : 1);
    const wall = api.move(self, dt, self.base * speedMul);
    if (wall) {
      api.burst(self.x, self.y, '#f48fb1', 8, 130);
      if (targetFlower) api.aim(self, targetFlower);
      else api.aim(self, enemy);
    } else if (self.retreatTimer <= 0 && targetFlower) {
      const dx = targetFlower.x - self.x;
      const dy = targetFlower.y - self.y;
      const len = Math.hypot(dx, dy) || 1;
      const blend = inDuel ? 0.26 : 0.2;
      self.vx = self.vx * (1 - blend) + (dx / len) * blend;
      self.vy = self.vy * (1 - blend) + (dy / len) * blend;
      const n = Math.hypot(self.vx, self.vy) || 1;
      self.vx /= n;
      self.vy /= n;
    }

    // Dư ảnh lôi kiếm nhẹ
    if ((self.dashTimer > 0 || self.retreatTimer > 0 || inDuel) && Math.random() < dt * 16) {
      self.afterimages.push({
        x: self.x,
        y: self.y,
        r: self.r * 0.9,
        ang: self.bladeAngle,
        life: 0.24
      });
    }

    // Góc kiếm: lôi về sau nghiêng nhẹ sang bên khi chạy, chỉ bẻ nhịp khi Chọt / Quẹt
    const moveAng = Math.atan2(self.vy, self.vx);
    const toEnemy = Math.atan2(enemy.y - self.y, enemy.x - self.x);
    if (self.thrustTimer > 0) {
      self.bladeAngle = toEnemy;
    } else if (self.sweepTimer > 0) {
      const p = 1 - self.sweepTimer / 0.22;
      self.bladeAngle = toEnemy - 1.3 + p * 2.6;
    } else {
      const trailSide = (self.comboStep % 2 === 0 ? 1 : -1) * 0.55;
      self.bladeAngle = moveAng + Math.PI + trailSide;
    }

    // Chuỗi Chọt -> Quẹt -> Lướt ra
    const reach = (inDuel ? 2.45 : 2.1) * api.M;
    if (self.cd <= 0 && !enemy.def.isInvulnerable?.(enemy) && api.dist(self, enemy) <= reach) {
      const hasPetal = self.petals > 0;
      if (hasPetal) self.petals--;

      const stepIdx = self.comboStep;
      self.comboStep = (self.comboStep + 1) % 3;
      self.ultCharge++;

      if (!inDuel && self.ultCharge >= 6) {
        self.ultCharge = 0;
        self.ultTimer = 6.0;
        self.petals = Math.min(3, self.petals + 2);
        self.shield = Math.max(self.shield, self.max * 0.18);
        spawnNearEnemy(3);
        api.setShake(0.32);
        api.ring(enemy, '#ff4081', 195);
        api.burst(enemy.x, enemy.y, '#ff80ab', 30, 290);
        api.say(self, 'HÀO HOA · HOA NỞ!', '#ad1457');
      }

      let dmg = 0;
      let heal = 0;

      if (stepIdx === 0) {
        self.thrustTimer = 0.18;
        self.cd = hasPetal ? 0.28 : 0.52;
        dmg = Math.round((inDuel ? 38 : 29) * (inDuel ? 1.2 : 1));
        heal = Math.round(self.max * (hasPetal ? 0.065 : 0.04));
        self.slashes.push({ x: enemy.x, y: enemy.y, ang: toEnemy, len: 68, col: '#ff80ab', t: 0.26 });
        api.ring(enemy, '#f48fb1', 55);
      } else if (stepIdx === 1) {
        self.sweepTimer = 0.22;
        self.cd = hasPetal ? 0.28 : 0.52;
        dmg = Math.round((inDuel ? 46 : 35) * (inDuel ? 1.2 : 1));
        heal = Math.round(self.max * (hasPetal ? 0.095 : 0.065));
        self.slashes.push({ x: enemy.x, y: enemy.y, ang: toEnemy + 0.75, len: 82, col: '#ff4081', t: 0.3 });
        api.ring(self, '#ff80ab', 96);
      } else {
        self.retreatTimer = 0.34;
        self.dashTimer = 0.32;
        self.cd = hasPetal ? 0.42 : 0.68;
        dmg = Math.round((inDuel ? 79 : 61) * (inDuel ? 1.25 : 1));
        heal = Math.round(self.max * (hasPetal ? 0.11 : 0.075));

        const awayX = self.x - enemy.x;
        const awayY = self.y - enemy.y;
        const len = Math.hypot(awayX, awayY) || 1;
        self.vx = awayX / len;
        self.vy = awayY / len;

        spawnNearEnemy(inDuel ? 2 : 1);
        enemy.stun = Math.max(enemy.stun || 0, inDuel ? 0.65 : 0.35);
        self.slashes.push(
          { x: enemy.x, y: enemy.y, ang: toEnemy - 0.6, len: 92, col: '#ff1744', t: 0.36 },
          { x: enemy.x, y: enemy.y, ang: toEnemy + 0.6, len: 92, col: '#ffe082', t: 0.36 }
        );
        api.setShake(0.22);
        api.ring(enemy, '#ff1744', 120);
        api.say(self, 'Lướt & Tụ Hoa!', '#ad1457');
      }

      if (inDuel && self.ultTimer > 0) {
        const ultBonus = 24;
        dmg += ultBonus;
        self.slashes.push({ x: enemy.x, y: enemy.y, ang: toEnemy + (Math.random() - 0.5) * 1.4, len: 105, col: '#ffd54f', t: 0.34 });
      }

      self.hp = Math.min(self.max, self.hp + heal);
      if (heal > 0) api.say(self, `+${heal}`, '#ad1457');
      api.say(enemy, `✦ -${dmg}`, '#c2185b');
      api.hurt(enemy, dmg, { ignoreShield: true });

      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2;
        self.petalsFx.push({
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(a) * 105,
          vy: Math.sin(a) * 105,
          rot: a,
          life: 0.6
        });
      }
    }

    self.slashes.forEach(s => { s.t -= dt; });
    self.slashes = self.slashes.filter(s => s.t > 0);
    self.afterimages.forEach(g => { g.life -= dt; });
    self.afterimages = self.afterimages.filter(g => g.life > 0);
    self.petalsFx.forEach(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 7;
      p.life -= dt;
    });
    self.petalsFx = self.petalsFx.filter(p => p.life > 0);
  },

  drawUnder(self, enemy, ctx, api) {
    if (self.ultTimer > 0) {
      const t = api.last * 0.002;
      api.circle(enemy.x, enemy.y, 118, 'rgba(255,64,129,0.06)', 'rgba(255,64,129,0.45)');
      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.rotate(t);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        api.circle(Math.cos(a) * 118, Math.sin(a) * 118, 6, '#ffd54f');
      }
      ctx.restore();
    }

    for (const f of self.flowers) {
      const r = 10 + Math.sin(f.pulse) * 2.2;
      api.circle(f.x, f.y, r + 6, 'rgba(255,128,171,0.2)');
      for (let k = 0; k < 5; k++) {
        const a = f.pulse * 0.35 + (k * Math.PI * 2) / 5;
        api.circle(f.x + Math.cos(a) * 6, f.y + Math.sin(a) * 6, 4.2, '#ff80ab');
      }
      api.circle(f.x, f.y, 3.8, '#fff59d');
    }

    for (const g of self.afterimages) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, g.life * 1.4);
      api.circle(g.x, g.y, g.r, 'rgba(200,75,124,0.24)');
      ctx.restore();
    }
  },

  drawOver(self, enemy, ctx, api) {
    for (const s of self.slashes) {
      const alpha = Math.max(0, s.t / 0.35);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.ang);
      ctx.globalAlpha = alpha;

      const grad = ctx.createLinearGradient(-s.len, 0, s.len, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, s.col);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 5 * alpha + 1.5;
      ctx.beginPath();
      ctx.moveTo(-s.len, 0);
      ctx.lineTo(s.len, 0);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of self.petalsFx) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = '#ff80ab';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Cánh hoa hút ngược về thân Florentino
    for (const p of self.suckPetals) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0, p.life * 2));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(self.x, self.y);
    ctx.rotate(self.bladeAngle);

    const isActive = self.thrustTimer > 0 || self.sweepTimer > 0;
    const len = isActive ? 54 : 38;
    const offset = isActive ? self.r + 4 : self.r - 12;

    if (self.sweepTimer > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, self.r + 24, -0.85, 0.85);
      ctx.strokeStyle = 'rgba(255,128,171,0.65)';
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(offset - 6, -7);
    ctx.lineTo(offset - 6, 7);
    ctx.stroke();

    const bladeGrad = ctx.createLinearGradient(offset - 4, 0, offset + len, 0);
    bladeGrad.addColorStop(0, '#ffe082');
    bladeGrad.addColorStop(0.55, '#fff5f8');
    bladeGrad.addColorStop(1, '#ff80ab');
    ctx.fillStyle = bladeGrad;
    ctx.beginPath();
    ctx.moveTo(offset - 4, -2.5);
    ctx.lineTo(offset + len, 0);
    ctx.lineTo(offset - 4, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (self.petals > 0) {
      ctx.font = '800 13px Nunito,sans-serif';
      ctx.fillStyle = '#ad1457';
      ctx.fillText('❀'.repeat(self.petals), self.x, self.y - self.r - 16);
    }
  },

  hasTrail(self) {
    return self.dashTimer > 0 || self.retreatTimer > 0 || self.ultTimer > 0;
  },

  getEnergyPercent(self) {
    return self.ultTimer > 0 ? (self.ultTimer / 6) * 100 : (self.ultCharge / 6) * 100;
  },

  getStatusText(self) {
    const names = ['Chọt', 'Quẹt', 'Lướt ra'];
    const mode = self.ultTimer > 0 ? `Hào Hoa ${Math.ceil(self.ultTimer)}s` : `Nộ ${self.ultCharge}/6`;
    return `${mode} · ${names[self.comboStep]} · Hoa ${self.petals}/3`;
  }
};
