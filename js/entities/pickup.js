/* XP orbs and pickups. Orbs rest until inside magnet range, then accelerate toward a player. Merge older XP pickups above the limit. The cooperative host creates authoritative IDs and decides collection; replicas move toward the nearest living player. */
/* Pickup-only Luminous Bloom (P2). Cache the sprite-centred light and
 * silhouette keyline; never blur or read sprite pixels per animation frame.
 * Draw native sprites after all blooms so crowded loot remains legible. */
G.PickupGlow = (() => {
  const colors = Object.freeze({
    xp:'#67eaff', xpBig:'#ffe39a', coin:'#ffbd68', heal:'#7bffae', magnet:'#ff9bdf',
    bomb:'#ff9b69', ticket:'#e8d077', ticket10:'#d5adff', item:'#ffe27b', egg:'#bcb6ff', vault:'#ffe27b'
  });
  const atlas = new WeakMap(), placeholder = new Map(), PAD = 14;

  function stamp(kind, w, h, source, paint, intensity) {
    let cache = placeholder;
    if (source) { if (!atlas.has(source)) atlas.set(source,new Map()); cache=atlas.get(source); }
    const key = kind + ':' + w + ':' + h;
    let entry=cache.get(key);
    if(!entry){entry={levels:new Map(),mask:null};cache.set(key,entry);}
    if(entry.levels.has(intensity))return entry.levels.get(intensity);
    const W = w + PAD * 2, H = h + PAD * 2;
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d'), cx = PAD + w / 2, cy = PAD + h / 2, col = colors[kind];
    const radius = Math.max(w, h) / 2 + 12;
    const gradient = ctx.createRadialGradient(cx, cy, 1, cx, cy, radius);
    const tone=a=>col+Math.round(a*intensity/10).toString(16).padStart(2,'0');
    gradient.addColorStop(0,tone(230)); gradient.addColorStop(.35,tone(187));
    gradient.addColorStop(.7,tone(85)); gradient.addColorStop(1,tone(0));
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
    if (paint&&!entry.mask) {
      const mask = document.createElement('canvas'); mask.width = W; mask.height = H;
      const m = mask.getContext('2d', { willReadFrequently: true }); m.imageSmoothingEnabled = false;
      paint(m, PAD, PAD);
      const pixels = m.getImageData(0, 0, W, H).data, outline = m.createImageData(W, H);
      // Exact three-world-pixel dark silhouette from the approved concept.
      for (let y = PAD; y < PAD + h; y++) for (let x = PAD; x < PAD + w; x++) {
        if (pixels[(y * W + x) * 4 + 3] < 96) continue;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          if (dx * dx + dy * dy > 9) continue;
          const i = ((y + dy) * W + x + dx) * 4;
          outline.data[i] = 9; outline.data[i + 1] = 19;
          outline.data[i + 2] = 25; outline.data[i + 3] = 235;
        }
      }
      m.putImageData(outline, 0, 0);entry.mask=mask;
    }
    if(entry.mask)ctx.drawImage(entry.mask,0,0);
    entry.levels.set(intensity,canvas);return canvas;
  }

  // Crop light against native solid-wall tiles, without changing pickup
  // geometry. Native sorted props still occlude the pickup layer normally.
  function blit(ctx, img, x, y, px, py, walls) {
    const world = G.World, ts = world?.TS;
    if (!ts || !world.isWall) { ctx.drawImage(img, x, y); return; }
    const x0 = Math.floor(x / ts), x1 = Math.floor((x + img.width - 1) / ts);
    const y0 = Math.floor(y / ts), y1 = Math.floor((y + img.height - 1) / ts);
    const fx = Math.floor(px / ts), fy = Math.floor(py / ts);
    const wall = (tx, ty) => {
      const key = tx + ',' + ty;
      if (!walls.has(key)) walls.set(key, world.isWall(tx * ts + ts / 2, ty * ts + ts / 2));
      return walls.get(key);
    };
    // An existing pickup in a wall keeps its native cue on its own tile;
    // never spill the added glow through an adjoining wall.
    const inWall = wall(fx, fy);
    const allowed = (tx, ty) => inWall ? tx === fx && ty === fy : !wall(tx, ty);
    let blocked = false;
    for (let ty = y0; ty <= y1 && !blocked; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!allowed(tx, ty)) { blocked = true; break; }
    }
    if (!blocked) { ctx.drawImage(img, x, y); return; }
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!allowed(tx, ty)) continue;
      const left = Math.max(x, tx * ts), top = Math.max(y, ty * ts);
      const w = Math.min(x + img.width, (tx + 1) * ts) - left;
      const h = Math.min(y + img.height, (ty + 1) * ts) - top;
      if (w > 0 && h > 0) ctx.drawImage(img, left - x, top - y, w, h, left, top, w, h);
    }
  }
  function draw(ctx, kind, x, y, w, h, px, py, source = null, paint = null, walls = new Map(), intensity = 10) {
    if (typeof document === 'undefined' || !colors[kind]) return;
    blit(ctx,stamp(kind,w,h,source,paint,intensity),Math.round(x)-PAD,Math.round(y)-PAD,px,py,walls);
  }
  return Object.freeze({ draw, colors });
})();

G.Pickups = (() => {
  let list = [];
  const MAX = 420;
  let nextId = 1;
  let recoveryPod=null; if(typeof Image!=='undefined'){ recoveryPod=new Image(); recoveryPod.src='assets/halo/cryo/pod-0.png'; }

  const KIND = {
    egg: { color: '#fff7da', glow: '#c47bff', r: 9 },
    xp:    { color: '#7fe0ff', glow: '#2a8fd0', r: 4.5 },
    xpBig: { color: '#ffd95e', glow: '#c08a10', r: 7 },
    heal:  { color: '#5fe08a', glow: '#1f8f4d', r: 6.5 },
    magnet:{ color: '#ff9ed8', glow: '#b03d84', r: 6.5 },
    bomb:  { color: '#ff7b3d', glow: '#b03d10', r: 6.5 },
    coin:  { color: '#ffd23f', glow: '#b8860b', r: 5.5 },
    ticket:   { color: '#ffd23f', glow: '#c08a10', r: 7 },
    ticket10: { color: '#c47bff', glow: '#8a3fd0', r: 8 },
    item:     { color: '#ffd23f', glow: '#c08a10', r: 9 }       // The pickup value contains the item ID.
  };
  /* Ticket rates and the per-run cap live in G.TICKETS (proto-config.js). Boss, Mega and rift tickets drop in entities/enemy.js. */
  const T = () => G.TICKETS;

  function clear() { list = []; }
  function all() { return list; }

  function push(o) {
    // Only the cooperative host creates drops; peers receive replicas.
    if (G.Coop.active && !G.Coop.isHost) return;
    o.id = nextId++;
    list.push(o);
    if (G.Coop.isHost) G.Coop.pickupAdded(o);
    if (list.length > MAX) {
      // Merge the two oldest XP pickups to bound their count.
      const i = list.findIndex(p => p.kind === 'xp' || p.kind === 'xpBig');
      if (i >= 0) {
        const a = list.splice(i, 1)[0];
        const j = list.findIndex(p => p.kind === 'xp' || p.kind === 'xpBig');
        if (j >= 0) { list[j].value += a.value; list[j].kind = 'xpBig'; }
        if (G.Coop.isHost) G.Coop.pickupGone(a.id);
      } else {
        const a = list.shift();
        if (G.Coop.isHost) G.Coop.pickupGone(a.id);
      }
    }
  }

  /* Replica of a host-owned pickup. */
  function addRemote(id, kind, x, y, value) {
    if (list.some(p => p.id === id)) return;
    const o = orb(kind, x, y, value);
    o.id = id;
    list.push(o);
  }

  function removeId(id) {
    const i = list.findIndex(p => p.id === id);
    if (i < 0) return null;
    return list.splice(i, 1)[0];
  }

  /* A magnet attracts every pickup toward the nearest living player. */
  function pullAll() { for (const o of list) o.pulled = true; }

  function collect(pickup, player, onCollect) {
    if (pickup.kind === 'xp' || pickup.kind === 'xpBig' || pickup.kind === 'coin') G.FX.sheet(pickup.kind === 'coin' ? 'popcoin' : 'popxp', pickup.x, pickup.y - 8);
    else if (pickup.kind === 'item' && G.FXStage3) G.FXStage3.ball(pickup);
    onCollect(pickup, player);
  }

  function settle(players, onCollect, collectAll) {
    const pending = [];
    for (let index = list.length - 1; index >= 0; index--) {
      const pickup = list[index];
      if (!collectAll && !pickup.pulled) continue;
      let collector = null, nearest = Infinity;
      for (const player of players) {
        const distance = G.U.dist2(player.x, player.y, pickup.x, pickup.y);
        if (distance < nearest) { nearest = distance; collector = player; }
      }
      if (!collector) continue;
      list.splice(index, 1);
      pending.push([pickup, collector]);
    }
    for (const [pickup, collector] of pending) collect(pickup, collector, onCollect);
  }

  /* @param plain Award only XP, as for Judgment legendaries. */
  function dropXp(x, y, value, boss = false, legend = false, plain = false, src = 'enemy') {
    if (boss) {
      // Bosses release several large XP orbs and their rewards.
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * 6.2832, d = G.U.rand(10, 70);
        push(orb('xpBig', x + Math.cos(a) * d, y + Math.sin(a) * d, Math.ceil(value / 14)));
      }
      if (plain) return;
      push(orb('heal', x + 24, y, 0));
      push(orb('magnet', x - 24, y, 0));
      return;
    }
    push(orb(value >= 20 ? 'xpBig' : 'xp', x, y, value));
    if (Math.random() < T().enemy) drop('ticket', x + G.U.rand(-6, 6), y, 1, src);

    // Occasional drops.
    const r = Math.random();
    if (r < 0.012) push(orb('heal', x + G.U.rand(-8, 8), y, 0));
    else if (r < 0.020) push(orb('magnet', x, y, 0));
    else if (r < 0.026) push(orb('bomb', x, y, 0));
  }

  /* Drop a heal, magnet, bomb or coin pickup. */
  /* src tags tickets with their source for the run summary (chest, boss, legend, enemy, event, altar). */
  function drop(kind, x, y, value = 0, src = null) {
    if ((kind === 'ticket' || kind === 'ticket10') && !underCap(kind)) return;
    push(orb(kind, x, y, value, src));
  }
  /* Per-run ticket cap (G.TICKETS.capT1 / capT10): once reached, tickets stop dropping. Counted on the local player. */
  function underCap(kind) {
    if (G.Game?.endless?.rewards) return false;
    const pl = G.Game && G.Game.player;
    if (!pl) return true;
    const c = pl.tkDrop || (pl.tkDrop = { t1: 0, t10: 0 }), k = kind === 'ticket' ? 't1' : 't10';
    if (c[k] >= (k === 't1' ? T().capT1 : T().capT10)) return false;
    c[k]++;
    return true;
  }

  function orb(kind, x, y, value, src = null) {
    const a = Math.random() * 6.2832;
    return {
      kind, x, y, value, src,
      vx: Math.cos(a) * G.U.rand(10, 46), vy: Math.sin(a) * G.U.rand(10, 46),
      t: Math.random() * 6.28, pulled: false
    };
  }

  /* @param players One player or a team list; fallen players cannot collect. onCollect receives the pickup and collecting player. */
  function update(dt, players, onCollect) {
    if (!Array.isArray(players)) players = [players];
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.t += dt * 4;

      // Nearest living player, which is always the local player in solo play.
      let pl = null, d2 = Infinity;
      for (const o of players) {
        if (o.dead && players.length > 1) continue;
        const dd = G.U.dist2(o.x, o.y, p.x, p.y);
        if (dd < d2) { d2 = dd; pl = o; }
      }
      if (!pl) continue;
      const dx = pl.x - p.x, dy = pl.y - p.y;
      const mag2 = pl.magnet * pl.magnet;

      if (p.pulled || d2 < mag2) {
        p.pulled = true;
        const d = Math.sqrt(d2) || 1;
        const pull = 240 + 1400 / d;
        p.vx = G.U.damp(p.vx, (dx / d) * pull, 7, dt);
        p.vy = G.U.damp(p.vy, (dy / d) * pull, 7, dt);
      } else {
        p.vx *= Math.pow(0.02, dt);
        p.vy *= Math.pow(0.02, dt);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (d2 < 15 * 15) collect(list.splice(i, 1)[0], pl, onCollect);
    }
  }

  // VFX stage 2: XP crystals and coins as outlined pixel sprites (art pixel rows: o outline, d dark, m mid, l light,
  // w white), drawn from canvases built once. Bloom is a separate presentation layer.
  const GEM = ['..o..', '.olo.', 'olwmo', 'olmdo', '.omd.', '..o..'];
  const GEM_BIG = ['...o...', '..olo..', '.olwmo.', 'olwmmdo', '.olmdo.', '..omd..', '...o...'];
  const COIN = [['.ooo.', 'olllo', 'olwlo', 'olmlo', 'ommdo', '.ooo.'], ['..o..', '.olo.', '.owo.', '.olo.', '.omo.', '..o..'],
                ['.ooo.', 'omllo', 'omwlo', 'omldo', 'ommdo', '.ooo.']];
  const ART = {
    xp: { rows: [GEM], pal: { o: '#0f2f78', d: '#2a8fd0', m: '#4fb4ff', l: '#7fe0ff', w: '#ffffff' } },
    xpBig: { rows: [GEM_BIG], pal: { o: '#6b4300', d: '#c08a10', m: '#ffd23f', l: '#ffe066', w: '#ffffff' } },
    coin: { rows: COIN, pal: { o: '#4a2c08', d: '#86520c', m: '#c48412', l: '#ffd23f', w: '#fff6c4' } }
  };
  let art = null;
  function buildArt() {
    if (typeof document === 'undefined') return null;
    const PX = G.Sprites.PX, out = {};
    for (const [kind, a] of Object.entries(ART)) {
      out[kind] = a.rows.map(rows => {
        const c = document.createElement('canvas'); c.width = rows[0].length * PX; c.height = rows.length * PX;
        const x = c.getContext('2d');
        rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') { x.fillStyle = a.pal[ch]; x.fillRect(i * PX, j * PX, PX, PX); } }));
        return c;
      });
    }
    return out;
  }
  function artPose(p) {
    const PX = G.Sprites.PX, frames = art[p.kind], y = p.y - 6 - Math.abs(Math.sin(p.t * 0.8)) * 3;
    const img = frames[p.kind === 'coin' ? Math.floor(p.t * 1.2) % frames.length : 0];
    const support=G.HaloSupportArt?.pickup(p.kind);
    const x0 = Math.round(p.x / PX) * PX - Math.floor(img.width / PX / 2) * PX, y0 = Math.round((y + 2) / PX) * PX - img.height;
    return { PX, img, support, x0, y0 };
  }
  function drawArt(ctx, p) {
    const {PX, img, support, x0, y0}=artPose(p);
    ctx.globalAlpha = 0.28; ctx.fillStyle = '#000';
    ctx.fillRect(Math.round(p.x / PX - 2) * PX, Math.round(p.y / PX) * PX, 5 * PX, PX);
    ctx.globalAlpha = 1;
    if(support){ctx.imageSmoothingEnabled=false;ctx.drawImage(support,x0,y0,img.width,img.height);}else ctx.drawImage(img,x0,y0);
    // A one-pixel glint now and then on crystals.
    if (p.kind !== 'coin' && Math.floor(p.t * 2) % 7 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x0 + img.width - PX, y0 + PX, PX, PX); }
  }

  const ICON = { heal: 'berry', magnet: 'magnet', bomb: 'bomb', ticket: 'ticket', ticket10: 'ticket10', item:'ball' };
  const iconSize = kind => kind === 'ticket10' || kind === 'item' ? 24 : 18;
  function drawBloom(ctx, p, walls, intensity) {
    const k = KIND[p.kind]; if (!k) return;
    if (art && art[p.kind]) {
      const {img, support, x0, y0}=artPose(p), image=support || img;
      G.PickupGlow.draw(ctx,p.kind,x0,y0,img.width,img.height,p.x,p.y,image,
        (m,a,b)=>m.drawImage(image,a,b,img.width,img.height),walls,intensity);
      return;
    }
    const y = p.y - 6 - Math.abs(Math.sin(p.t * 0.8)) * 3, r = k.r;
    if (p.kind === 'egg') {
      const x0=Math.round(p.x-r*.78), y0=Math.round(y-r*1.16), w=Math.round(r*1.56), h=Math.round(r*2.32);
      const im=recoveryPod?.complete&&recoveryPod.naturalWidth?recoveryPod:null;
      G.PickupGlow.draw(ctx,p.kind,x0,y0,w,h,p.x,p.y,im,im?(m,a,b)=>m.drawImage(im,a,b,w,h):null,walls,intensity);
      return;
    }
    const icon=ICON[p.kind];
    if (icon) {
      const sz=iconSize(p.kind), x0=p.x-sz/2, y0=y-sz/2-1;
      const pic=G.Icons.haloPicture?.(icon);
      const source=pic?.complete&&pic.naturalWidth?pic:G.Icons.canvas(icon);
      G.PickupGlow.draw(ctx,p.kind,x0,y0,sz,sz,p.x,p.y,source,
        (m,a,b)=>G.Icons.draw(m,icon,a,b,sz),walls,intensity);
      return;
    }
    const sz=Math.ceil(r*2);
    G.PickupGlow.draw(ctx,p.kind,Math.round(p.x-sz/2),Math.round(y-sz/2),sz,sz,p.x,p.y,null,null,walls,intensity);
  }
  function draw(ctx) {
    if (!art) art = buildArt();
    // Source-over instead of additive blending limits dense-field brightness.
    // Tile cache lasts for this draw only, never across terrain/scene changes.
    const walls = new Map(),visible=list.filter(p=>G.Camera.sees(p.x,p.y,30));
    // Preserve exact P2 on ordinary fields; avoid a luminous carpet at the
    // 420-drop limit. Only the halo dims; the cached sprite keyline is fixed.
    const intensity=Math.max(4,10-Math.round(Math.max(0,visible.length-80)/56));
    ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    for (const p of visible) drawBloom(ctx,p,walls,intensity);
    ctx.restore();
    for (const p of visible) {
      if (art && art[p.kind]) { drawArt(ctx, p); continue; }
      const k = KIND[p.kind];
      const bounce = Math.abs(Math.sin(p.t * 0.8)) * 3;
      const r = k.r;
      const y = p.y - 6 - bounce;

      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.9, r * 0.35, 0, 0, 6.2832); ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = k.color;
      if (p.kind === 'xp' || p.kind === 'xpBig') {
        ctx.beginPath();
        ctx.moveTo(p.x, y - r); ctx.lineTo(p.x + r * 0.78, y);
        ctx.lineTo(p.x, y + r); ctx.lineTo(p.x - r * 0.78, y);
        ctx.closePath(); ctx.fill();
      } else if (p.kind === 'egg') {
        if(recoveryPod?.complete && recoveryPod.naturalWidth){
          ctx.save();ctx.imageSmoothingEnabled=false;
          ctx.filter=({common:'hue-rotate(-34deg)',rare:'none',ultra:'hue-rotate(60deg) saturate(1.2)'})[p.value] || 'none';
          ctx.drawImage(recoveryPod,Math.round(p.x-r*.78),Math.round(y-r*1.16),Math.round(r*1.56),Math.round(r*2.32));ctx.restore();
        }
      } else if (p.kind === 'coin') {
        // Spin a coin by narrowing its ellipse.
        const sx = Math.max(0.25, Math.abs(Math.cos(p.t * 0.9)));
        ctx.beginPath(); ctx.ellipse(p.x, y, r * sx, r, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = '#b8860b';
        ctx.beginPath(); ctx.ellipse(p.x, y, r * sx * 0.5, r * 0.5, 0, 0, 6.2832); ctx.fill();
      } else {
        // Native icon, size, position and collection geometry are untouched.
        const sz = iconSize(p.kind);
        G.Icons.draw(ctx, ICON[p.kind], p.x - sz / 2, y - sz / 2 - 1, sz);
        continue;
      }
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.beginPath(); ctx.arc(p.x - r * 0.25, y - r * 0.3, r * 0.28, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return { captureSolo() { return {list,nextId}; },
    restoreSolo(s) { ({list,nextId}=s); },  MAX, bumpIds(n) { if (Number.isSafeInteger(n) && n > nextId) nextId = n; }, duelCheckpoint(s) { if (s) ({ list, nextId } = s); return { list, nextId }; },  clear, all, dropXp, drop, update, draw, addRemote, removeId, pullAll, settle, KIND, get count() { return list.length; } };
})();
