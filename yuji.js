export default {
  id: 'yuji',
  name: 'Yuji Itadori',
  color: '#ef8f7e',
  hp: 1200,
  baseSpeed: 190,
  radius: 30,

  // Khởi tạo trạng thái riêng của nhân vật
  initState() {
    return { rage: 0, channel: 0, buff: 0, dash: 0, slash: null };
  },

  // Kiểm tra trạng thái đứng yên (không bị đẩy lùi / không lắc)
  isChanneling(self) {
    return self.channel > 0;
  },

  // Cập nhật hành vi mỗi khung hình
  update(self, enemy, dt, api) {
    self.cd -= dt;
    self.dash -= dt;
    if (self.buff > 0) self.buff -= dt;

    if (self.channel > 0) {
      self.channel -= dt;
      if (self.channel <= 0) {
        self.buff = 8;
        self.shield = self.hp * 0.5;
        self.rage = 0;
        api.say(self, 'Bùng nổ!', '#d9822b');
        api.ring(self, '#f5c95c', 190);
        api.burst(self.x, self.y, '#f5c95c', 35, 320);
        api.setShake(0.3);
      }
    } else {
      const v = self.base * (self.buff > 0 ? 1.3 : 1) * (self.dash > 0 ? 2 : 1);
      const wall = api.move(self, dt, v);
      if (wall) api.burst(self.x, self.y, '#a9d6cd', 7, 130);
      if (wall && Math.random() < 0.4) {
        api.aim(self, enemy);
        self.dash = 0.5;
        api.ring(self, '#ef8f7e', 80);
        api.say(self, 'Bật tường!', '#c9604f');
      }
      if (self.cd <= 0 && !enemy.def.isInvulnerable?.(enemy) && api.dist(self, enemy) <= 3 * api.M) {
        self.cd = 0.85;
        const black = Math.random() < 0.2;
        api.say(enemy, black ? 'Hắc thiểm! -150' : '-55', black ? '#a8234a' : '#c9604f');
        if (black) {
          api.setBolt({ t: 0.6, from: self, to: enemy });
          api.setShake(0.4);
          api.ring(enemy, '#d1143f', 170);
          api.ring(enemy, '#16060c', 110);
          api.burst(enemy.x, enemy.y, '#d1143f', 22, 380);
          api.burst(enemy.x, enemy.y, '#16060c', 16, 300);
        } else {
          api.ring(enemy, '#ef8f7e', 55);
        }
        self.slash = { t: 0.18, black };
        api.hurt(enemy, black ? 150 : 55);
        if (self.buff <= 0 && !api.isOver() && ++self.rage >= 10) {
          self.channel = 3;
          api.say(self, 'Gồng nộ...', '#d9822b');
        }
      }
    }

    if (self.slash && (self.slash.t -= dt) <= 0) self.slash = null;
  },

  // Vẽ lớp nền dưới nhân vật (vùng đánh, hào quang)
  drawUnder(self, enemy, ctx, api) {
    api.circle(self.x, self.y, 3 * api.M, 'rgba(239,143,126,.12)');
    if (self.channel > 0 || self.buff > 0) {
      for (let k = 0; k < 8; k++) {
        const p = (api.last / 600 + k / 8) % 1;
        ctx.globalAlpha = 1 - p;
        api.circle(self.x + Math.sin(k * 2.4) * (self.r + 10), self.y + self.r - p * 85, 5 * (1 - p) + 1, '#f5a742');
      }
      ctx.globalAlpha = 1;
    }
    if (self.channel > 0) {
      api.circle(self.x, self.y, self.r + 10 + Math.sin(self.channel * 14) * 5, 'rgba(245,201,92,.35)');
    }
  },

  // Vẽ hiệu ứng phía trên nhân vật (vệt chém)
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
          13 - k * 3,
          self.slash.black ? '#3a0713' : '#ef8f7e'
        );
      }
      ctx.globalAlpha = 1;
    }
  },

  // Có vẽ vệt bóng (afterimage) khi di chuyển không
  hasTrail(self) {
    return self.dash > 0 || self.buff > 0;
  },

  // Phần trăm thanh năng lượng (0 -> 100)
  getEnergyPercent(self) {
    return self.rage * 10;
  },

  // Dòng trạng thái hiển thị dưới thanh máu
  getStatusText(self) {
    if (self.channel > 0) return 'Đang gồng nộ';
    if (self.buff > 0) return `Cường hoá: +30% tốc chạy, còn ${Math.ceil(self.buff)} giây`;
    return `Nộ ${self.rage}/10`;
  }
};
