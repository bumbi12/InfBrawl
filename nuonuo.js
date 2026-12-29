export default {
  id: 'nuonuo',
  name: 'NuoNuo',
  color: '#8c9fe8',
  hp: 900,
  baseSpeed: 170,
  radius: 30,

  initState() {
    return { food: 0, eat: 0, charge: 0, hcd: 0, sit: 0, revived: false, stacks: 0, foods: [] };
  },

  isChanneling(self) {
    return self.sit > 0;
  },

  isInvulnerable(self) {
    return self.sit > 0;
  },

  // Sự kiện khi hết máu -> Hồi sinh
  onZeroHp(self, api) {
    if (!self.revived) {
      self.sit = 3;
      self.revived = true;
      self.charge = 0;
      api.say(self, 'Chưa gục đâu!', '#5b6fd0');
      api.ring(self, '#8c9fe8', 150);
      return true; // Trả về true để báo rằng chưa thua
    }
    return false;
  },

  update(self, enemy, dt, api) {
    // Rải món ăn trước khi hồi sinh
    if (!self.revived) {
      self.food += dt;
      while (self.food >= 0.25) {
        self.food -= 0.25;
        if (self.foods.length < 200) {
          const a = Math.random() * 7;
          const v = 180 + Math.random() * 220;
          self.foods.push({
            x: self.x,
            y: self.y,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v,
            age: 0,
            e: '🍡🍙🍜🍰🥟'.match(/./gu)[Math.random() * 5 | 0]
          });
        }
      }
    }

    // Cập nhật vị trí và hút món ăn
    self.foods.forEach(f => {
      f.age += dt;
      if (f.suck) {
        const d = api.dist(f, self);
        const s = 700 * dt;
        if (d <= s + self.r) {
          f.gone = true;
          self.max += 8;
          self.hp += 8;
          api.burst(self.x, self.y, '#f5a742', 9, 230);
          api.burst(self.x, self.y, '#62c49a', 7, 160);
          api.ring(self, '#62c49a', self.r + 35);
          api.say(self, f.e + ' +8', '#3d8f6f');
        } else {
          f.x += (self.x - f.x) / d * s;
          f.y += (self.y - f.y) / d * s;
        }
      } else {
        f.x = Math.max(16, Math.min(584, f.x + f.vx * dt));
        f.y = Math.max(16, Math.min(584, f.y + f.vy * dt));
        const k = Math.pow(0.04, dt);
        f.vx *= k;
        f.vy *= k;
      }
    });
    self.foods = self.foods.filter(f => !f.gone);

    // Đang ngồi hồi sinh hoặc chiến đấu
    if (self.sit > 0) {
      self.sit -= dt;
      self.hp = Math.min(self.max * 0.6, self.hp + self.max * 0.2 * dt);
      if (self.sit <= 0) {
        self.base *= 1.35;
        api.say(self, 'Hồi sinh!', '#5b6fd0');
        api.ring(self, '#8c9fe8', 200);
        api.burst(self.x, self.y, '#8c9fe8', 35, 320);
      }
    } else {
      api.move(self, dt, self.base);
      if (self.revived && (self.eat += dt) >= 0.3) {
        const f = self.foods.find(item => !item.suck);
        if (f) {
          f.suck = true;
          self.eat = 0;
        }
      }
      self.cd -= dt;
      self.hcd -= dt;
      const d = api.dist(enemy, self);

      // Tích Tim khổng thần
      if (self.revived && self.hcd <= 0 && d <= 3.5 * api.M) {
        self.charge = Math.min(2.5, self.charge + dt);
      }

      if (self.cd <= 0 && d <= 2 * api.M) {
        self.cd = 1;
        let dmg = 30 + self.stacks * 2;
        if (self.revived) {
          self.stacks++;
          self.max += 15;
          self.hp += 15;
          api.ring(self, '#d4538c', self.r + 25);
          api.say(self, 'Tầng ' + self.stacks, '#c0457e');
        }
        if (self.charge >= 2.5) {
          const bonus = 60 + self.max * 0.08;
          const gain = Math.round(bonus * 0.2);
          dmg += bonus;
          self.max += gain;
          self.hp += gain;
          self.charge = 0;
          self.hcd = 3;
          api.say(self, '💗 Nuốt chửng +' + gain, '#c0457e');
          api.ring(enemy, '#d4538c', 130);
          api.ring(self, '#d4538c', 110);
          api.burst(enemy.x, enemy.y, '#d4538c', 24, 300);
          api.setShake(0.25);
        }
        api.say(enemy, '-' + Math.round(dmg), '#5b6fd0');
        api.hurt(enemy, dmg);
      }
    }

    self.r = Math.min(52, self.def.radius + self.stacks * 0.8 + (self.max - self.def.hp) * 0.008);
  },

  drawUnder(self, enemy, ctx, api) {
    ctx.fillStyle = '#000';
    self.foods.forEach(f => {
      ctx.font = `${22 * Math.min(1, 0.4 + f.age * 2)}px sans-serif`;
      ctx.fillText(f.e, f.x, f.y + 8 + (api.calm ? 0 : Math.sin(f.age * 4) * 3));
    });
    if (self.charge > 0) {
      api.circle(self.x, self.y, self.r + 9, null, `rgba(212,83,140,${self.charge / 2.5})`);
    }
  },

  drawOver(self, enemy, ctx) {
    if (self.sit > 0) {
      ctx.font = '26px sans-serif';
      ctx.fillText('💤', self.x, self.y - self.r - 6);
    }
  },

  hasTrail(self) {
    return self.revived && self.sit <= 0;
  },

  getEnergyPercent(self) {
    return (self.charge / 2.5) * 100;
  },

  getStatusText(self) {
    const base = self.sit > 0 ? 'Đang ngồi hồi phục' : self.revived ? 'Đã hồi sinh, đang hút món ăn' : 'Còn 1 lần hồi sinh';
    const heart = self.revived ? `. Tim khổng thần: ${self.stacks} tầng` : '. Tim khổng thần chưa mở';
    return base + heart;
  }
};
