import { roster } from './characters/index.js';

const $ = id => document.getElementById(id);
const ctx = $('c').getContext('2d');
const M = 50, W = 600;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const AV_PREFIX = 'arena_av_v1_';

const selected = [roster[0], roster[1] ?? roster[0]];
const avCache = {}; // { [def.id]: HTMLImageElement }
let fighters = [], texts = [], fx = [], rings = [], bolt = null, shake = 0;
let running = false, over = false, speed = 1, last = 0;

function loadSavedAvatar(def, onReady) {
  if (avCache[def.id]) {
    onReady?.(avCache[def.id]);
    return;
  }
  const saved = localStorage.getItem(AV_PREFIX + def.id);
  if (!saved) return;
  const im = new Image();
  im.onload = () => {
    avCache[def.id] = im;
    onReady?.(im);
  };
  im.src = saved;
}

function saveAvatarFromFile(def, file, onReady) {
  const reader = new FileReader();
  reader.onload = () => {
    const rawUrl = String(reader.result || '');
    const srcImg = new Image();
    srcImg.onload = () => {
      // Nén về tối đa 256x256 để lưu ổn định trong localStorage
      const canvas = document.createElement('canvas');
      const size = 256;
      canvas.width = size;
      canvas.height = size;
      const g = canvas.getContext('2d');
      const s = Math.min(srcImg.width, srcImg.height);
      g.drawImage(srcImg, (srcImg.width - s) / 2, (srcImg.height - s) / 2, s, s, 0, 0, size, size);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      try {
        localStorage.setItem(AV_PREFIX + def.id, dataUrl);
      } catch {
        // Bỏ qua nếu vượt quota, vẫn dùng ảnh trong phiên hiện tại
      }
      const im = new Image();
      im.onload = () => {
        avCache[def.id] = im;
        onReady?.(im);
      };
      im.src = dataUrl;
    };
    srcImg.src = rawUrl;
  };
  reader.readAsDataURL(file);
}

function syncSelectLock() {
  const locked = running || over;
  $('sel0').disabled = locked;
  $('sel1').disabled = locked;
}

function renderBars() {
  $('title').textContent = `Đấu trường ${selected[0].name} và ${selected[1].name}`;
  $('bars').innerHTML = '';

  selected.forEach((def, i) => {
    $('bars').insertAdjacentHTML('beforeend', `
      <div class="p">
        <div class="head">
          <label class="av" id="av${i}" style="background-color:${def.color}">+
            <input type="file" accept="image/*" id="f${i}" aria-label="Ảnh của ${def.name}">
          </label>
          <div>${def.name}<div id="hpt${i}"></div></div>
        </div>
        <div class="bar"><i id="hp${i}" style="background:${def.color}"></i><i class="sh" id="sh${i}"></i></div>
        <div class="bar sm"><i id="en${i}"></i></div>
        <div class="info" id="st${i}"></div>
      </div>
    `);

    const av = $('av' + i);
    const applyAv = im => {
      av.style.backgroundImage = `url(${im.src})`;
      av.firstChild.textContent = '';
    };

    if (avCache[def.id]) applyAv(avCache[def.id]);
    else loadSavedAvatar(def, im => { applyAv(im); draw(); });

    $('f' + i).onchange = e => {
      const file = e.target.files[0];
      if (!file) return;
      saveAvatarFromFile(def, file, im => {
        applyAv(im);
        draw();
      });
    };
  });
}

function initPickers() {
  [0, 1].forEach(i => {
    const sel = $('sel' + i);
    sel.innerHTML = roster
      .map((def, idx) => `<option value="${idx}">${def.name}</option>`)
      .join('');
    sel.value = String(Math.min(i, roster.length - 1));
    selected[i] = roster[Number(sel.value)];
    sel.onchange = () => {
      if (running || over) return;
      selected[i] = roster[Number(sel.value)];
      renderBars();
      reset();
    };
  });
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const say = (o, t, c) => texts.push({ x: o.x, y: o.y - o.r - 8, t, c, life: 1 });
const ring = (o, c, max) => rings.push({ x: o.x, y: o.y, c, max, life: 0.5 });

function burst(x, py, c, num, sp) {
  for (let i = 0; i < num; i++) {
    const a = Math.random() * 7;
    const v = sp * (0.4 + Math.random());
    fx.push({ x, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, r: 2 + Math.random() * 4, life: 0.4 + Math.random() * 0.3 });
  }
}

function circle(x, py, r, fill, stroke) {
  ctx.beginPath();
  ctx.arc(x, py, r, 0, 7);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 4; ctx.stroke(); }
}

function bounceIntoArena(o, side) {
  const spread = (Math.random() - 0.5) * (Math.PI * 0.85);
  const base = side === 'left' ? 0 : side === 'right' ? Math.PI : side === 'top' ? Math.PI / 2 : -Math.PI / 2;
  const ang = base + spread;
  o.vx = Math.cos(ang);
  o.vy = Math.sin(ang);
}

function move(o, dt, v) {
  if ((o.stun || 0) > 0) return false;
  o.x += o.vx * v * dt;
  o.y += o.vy * v * dt;
  let hit = false;
  if (o.x < o.r) { o.x = o.r; bounceIntoArena(o, 'left'); hit = true; }
  else if (o.x > W - o.r) { o.x = W - o.r; bounceIntoArena(o, 'right'); hit = true; }
  if (o.y < o.r) { o.y = o.r; bounceIntoArena(o, 'top'); hit = true; }
  else if (o.y > W - o.r) { o.y = W - o.r; bounceIntoArena(o, 'bottom'); hit = true; }
  return hit;
}

function aim(a, b) {
  const d = dist(a, b) || 1;
  a.vx = (b.x - a.x) / d;
  a.vy = (b.y - a.y) / d;
}

function hurt(t, d, opts = {}) {
  if (t.def.isInvulnerable?.(t)) return;
  const s = opts.ignoreShield ? 0 : Math.min(t.shield, d);
  t.shield -= s;
  t.hp -= d - s;
  t.hit = 0.22;
  burst(t.x, t.y, t.def.color, 8, 180);
  if (t.hp > 0) return;

  t.hp = 0;
  if (t.def.onZeroHp?.(t, api)) return;

  over = true;
  running = false;
  syncSelectLock();
  const winner = fighters.find(f => f !== t);
  say(winner, 'Chiến thắng!', '#d9822b');
  $('go').textContent = 'Đã kết thúc';
}

const api = {
  M, W, calm,
  get last() { return last; },
  isOver: () => over,
  setShake: v => { shake = v; },
  setBolt: b => { bolt = b; },
  dist, say, ring, burst, circle, move, aim, hurt
};

function createFighter(def, x, py) {
  const a = Math.random() * Math.PI * 2;
  return Object.assign(
    {
      def,
      x, y: py,
      vx: Math.cos(a), vy: Math.sin(a),
      hp: def.hp, max: def.hp,
      base: def.baseSpeed, r: def.radius,
      cd: 1, shield: 0, hit: 0, stun: 0
    },
    def.initState ? def.initState() : {}
  );
}

function reset() {
  fighters = [
    createFighter(selected[0], 120, 300),
    createFighter(selected[1], 480, 300)
  ];
  texts = []; fx = []; rings = []; bolt = null; shake = 0;
  running = false; over = false;
  syncSelectLock();
  $('go').textContent = 'Bắt đầu';
  draw();
}

function step(dt) {
  const [a, b] = fighters;
  for (const o of fighters) {
    if ((o.stun || 0) > 0) o.stun = Math.max(0, o.stun - dt);
  }

  if ((a.stun || 0) <= 0) a.def.update(a, b, dt, api);
  if (over) return;
  if ((b.stun || 0) <= 0) b.def.update(b, a, dt, api);
  if (over) return;

  const d = dist(a, b), min = a.r + b.r;
  if (d < min && d > 0) {
    const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
    const aHold = a.def.isChanneling?.(a) || (a.stun || 0) > 0;
    const bHold = b.def.isChanneling?.(b) || (b.stun || 0) > 0;
    if (!aHold) { a.vx = -ux; a.vy = -uy; a.x = b.x - ux * min; a.y = b.y - uy * min; }
    if (!bHold) { b.vx = ux; b.vy = uy; if (aHold) { b.x = a.x + ux * min; b.y = a.y + uy * min; } }
    move(a, 0, 0);
    move(b, 0, 0);
  }
}

function body(o, i) {
  const im = avCache[o.def.id];
  if (o.def.hasTrail?.(o)) {
    [3, 2, 1].forEach(k => {
      ctx.globalAlpha = 0.3 - k * 0.07;
      circle(o.x - o.vx * k * 17, o.y - o.vy * k * 17, o.r * (1 - k * 0.1), o.def.color);
    });
  }
  ctx.globalAlpha = 1;
  ctx.save();
  const still = calm || o.def.isChanneling?.(o) || (o.stun || 0) > 0;
  const q = still ? 0 : 0.07 * Math.sin(last / 90 + i * 2) + (o.hit > 0 ? o.hit : 0);
  const ang = Math.atan2(o.vy, o.vx);
  ctx.translate(o.x, o.y); ctx.rotate(ang); ctx.scale(1 + q, 1 - q); ctx.rotate(-ang); ctx.translate(-o.x, -o.y);

  circle(o.x, o.y, o.r, o.def.color);
  if (im) {
    const s = Math.min(im.width, im.height);
    ctx.save();
    circle(o.x, o.y, o.r);
    ctx.clip();
    ctx.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, o.x - o.r, o.y - o.r, o.r * 2, o.r * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = '#fff';
    ctx.font = '800 22px Nunito,sans-serif';
    ctx.fillText(o.def.name[0], o.x, o.y + 8);
  }
  circle(o.x, o.y, o.r, null, o.def.color);
  if (o.hit > 0) circle(o.x, o.y, o.r, `rgba(255,255,255,${o.hit * 2})`);
  ctx.restore();
}

function zap(a, b, w, c) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let k = 1; k < 7; k++) {
    ctx.lineTo(a.x + (b.x - a.x) * k / 7 + (Math.random() - 0.5) * 46, a.y + (b.y - a.y) * k / 7 + (Math.random() - 0.5) * 46);
  }
  ctx.lineTo(b.x, b.y);
  ctx.lineJoin = 'miter'; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke();
}

function draw() {
  const [a, b] = fighters;
  ctx.clearRect(0, 0, W, W);
  ctx.textAlign = 'center';
  ctx.save();
  if (shake > 0 && !calm) ctx.translate((Math.random() - 0.5) * shake * 30, (Math.random() - 0.5) * shake * 30);

  a.def.drawUnder?.(a, b, ctx, api);
  b.def.drawUnder?.(b, a, ctx, api);

  fighters.forEach(o => { if (o.shield > 0) circle(o.x, o.y, o.r + 7, null, '#f5c95c'); });

  body(a, 0);
  body(b, 1);

  a.def.drawOver?.(a, b, ctx, api);
  b.def.drawOver?.(b, a, ctx, api);

  fighters.forEach(o => {
    if ((o.stun || 0) > 0) {
      ctx.font = '20px sans-serif';
      ctx.fillText('💫', o.x, o.y - o.r - 14);
    }
  });

  if (bolt) {
    ctx.globalAlpha = Math.min(1, bolt.t * 2.5);
    circle(bolt.to.x, bolt.to.y, bolt.to.r + 38, 'rgba(30,0,10,.3)');
    for (let k = 0; k < 7; k++) {
      const ang = k * 0.9 + Math.random() * 0.4, len = 80 + Math.random() * 80;
      const end = k ? { x: bolt.to.x + Math.cos(ang) * len, y: bolt.to.y + Math.sin(ang) * len } : bolt.from;
      zap(bolt.to, end, 9, '#e0153f');
      zap(bolt.to, end, 3.5, '#14040a');
    }
    ctx.globalAlpha = 1;
  }

  rings.forEach(r => { ctx.globalAlpha = r.life * 2; circle(r.x, r.y, r.max * (1 - r.life * 2) + 6, null, r.c); });
  fx.forEach(p => { ctx.globalAlpha = Math.min(1, p.life * 2.5); circle(p.x, p.y, p.r, p.c); });
  ctx.globalAlpha = 1;

  ctx.font = '800 17px Nunito,sans-serif';
  texts.forEach(t => {
    ctx.globalAlpha = Math.max(0, t.life);
    ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.strokeText(t.t, t.x, t.y);
    ctx.fillStyle = t.c; ctx.fillText(t.t, t.x, t.y);
  });
  ctx.globalAlpha = 1;
  ctx.restore();

  fighters.forEach((o, i) => {
    const total = Math.max(o.max, o.hp);
    $('hp' + i).style.width = o.hp / total * 100 + '%';
    $('sh' + i).style.width = Math.min(1, o.shield / total) * 100 + '%';
    $('hpt' + i).textContent = `${Math.ceil(o.hp)}/${Math.round(o.max)}` + (o.shield > 0 ? ` (giáp ${Math.ceil(o.shield)})` : '');
    $('en' + i).style.width = Math.min(100, o.def.getEnergyPercent?.(o) || 0) + '%';
    const baseSt = o.def.getStatusText?.(o) || '';
    $('st' + i).textContent = (o.stun || 0) > 0 ? `Choáng ${o.stun.toFixed(1)}s · ${baseSt}` : baseSt;
  });
}

function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  for (let k = 0; k < speed; k++) {
    if (running) step(dt);
  }
  const e = running || over ? dt * speed : 0;
  fx.forEach(p => { p.x += p.vx * e; p.y += p.vy * e; p.vx *= 0.93; p.vy *= 0.93; p.life -= e; });
  fx = fx.filter(p => p.life > 0);
  rings.forEach(r => r.life -= e);
  rings = rings.filter(r => r.life > 0);
  if (bolt && (bolt.t -= e) <= 0) bolt = null;
  shake = Math.max(0, shake - e);
  fighters.forEach(o => { o.hit = Math.max(0, (o.hit || 0) - e); });
  texts.forEach(x => { x.y -= 30 * dt; x.life -= dt; });
  texts = texts.filter(x => x.life > 0 || (over && x.t === 'Chiến thắng!'));
  if (over) texts.forEach(x => { if (x.t === 'Chiến thắng!') { x.life = 1; x.y = Math.max(40, x.y); } });

  draw();
  requestAnimationFrame(loop);
}

$('go').onclick = () => {
  if (over) return;
  running = !running;
  syncSelectLock();
  $('go').textContent = running ? 'Tạm dừng' : 'Tiếp tục';
};
$('spd').onclick = () => {
  speed = speed % 3 + 1;
  $('spd').textContent = 'Tốc độ ×' + speed;
};
$('re').onclick = reset;

initPickers();
renderBars();
reset();
requestAnimationFrame(loop);
