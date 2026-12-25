/* Original generated Halo arsenal icons. Presentation only; stable move IDs and rules are untouched.
 * Load after halo-dynamic-theme.js and before main.js. Generic refits use their corresponding base artwork.
 */
(() => {
  const base = new Set(["tackle","quick-attack","swords-dance","agility","harden","flamethrower","water-gun","aqua-ring","gust","hyper-voice","bulldoze","ice-beam","powder-snow","karate-chop","aura-sphere","fairy-wind","metal-claw","flash-cannon","dark-pulse","bonemerang","hail","meteor-mash","aerial-ace","bubble-beam","hyper-beam","seed-bomb","extrasensory","mist-ball","air-slash","rock-tomb","ice-shard","freeze-dry","dynamic-punch","draining-kiss","sucker-punch","metal-burst","avalanche","phantom-force","tailwind","rollout","circle-throw","ember","fire-spin","heat-wave","bubble","hydro-pump","vine-whip","mud-shot","wing-attack","rock-slide","lick","dragon-rage","night-shade","u-turn","shadow-sneak","dragon-breath","dragon-claw","play-rough","thunder-shock","discharge","thunderbolt","confusion","sludge","body-slam","poison-sting","toxic","rock-throw","shadow-ball","dragon-dance","bite","spikes","toxic-spikes","will-o-wisp","flame-wheel","hex","flame-charge","thunder-wave","electro-ball","acid-spray","magnitude","whirlwind","rolling-kick","outrage","mirror-shot","night-slash","venoshock","electroweb","knock-off","razor-leaf","leaf-storm","giga-drain","psybeam","psychic","bug-bite","string-shot","bug-buzz","dazzling-gleam","psycho-cut","substitute","rapid-spin","whirlpool","energy-ball","solar-beam","sand-tomb","signal-beam","ancient-power","power-gem","vacuum-wave","ominous-wind","disarming-voice","gyro-ball","attack-order","charm","scale-shot"]), namedRefits = new Set(["water-gun","bubble","ember","psybeam"]);
  const assets = 'assets/halo/arsenal/icons/';
  const pictures = new Map(), canvases = new Map();
  function baseId(id) {
    if (base.has(id)) return id;
    const signature = G.MegaSignatures?.list?.().find(row => row.signatureId === id);
    return signature && base.has(signature.baseMoveId) ? signature.baseMoveId : null;
  }
  function key(id, evolved = false) {
    const weapon = baseId(id);
    return 'move:' + (weapon && evolved && namedRefits.has(weapon) ? 'refit:' + weapon : (weapon || id));
  }
  function file(name) {
    if (typeof name !== 'string' || !name.startsWith('move:')) return null;
    let id = name.slice(5), evolved = id.startsWith('refit:');
    if (evolved) id = id.slice(6);
    id = baseId(id);
    return id ? assets + (evolved && namedRefits.has(id) ? 'refit-' : '') + id + '.png' + (id==='confusion'?'?v=pulse-purple-0312':'') : null;
  }
  function picture(path) {
    let img = pictures.get(path);
    if (!img) { img = new Image(); img.decoding = 'async'; img.src = path; pictures.set(path,img); }
    return img;
  }
  const loaded = img => img.complete && img.naturalWidth === 32 && img.naturalHeight === 32;
  // Preserve original geometry: native move glyphs snap to logical 16px multiples.
  const snap = size => 16 * Math.max(1, Math.round(size / 16));
  const original = { html: G.Icons.html, draw: G.Icons.draw, url: G.Icons.url, canvas: G.Icons.canvas };
  G.Icons.url = function(name) { return file(name) || original.url.apply(this, arguments); };
  G.Icons.html = function(name, size = 20, cls = '') {
    const path = file(name); if (!path) return original.html.apply(this, arguments);
    const w = snap(size);
    return '<img class="pix halo-weapon-icon ' + cls + '" src="' + path + '" width="' + w + '" height="' + w + '" alt="" draggable="false">';
  };
  G.Icons.draw = function(ctx, name, x, y, size) {
    const path = file(name); if (!path) return original.draw.apply(this, arguments);
    const img = picture(path); if (!loaded(img)) return;
    const s = snap(size), prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(x + (size - s) / 2), Math.round(y + (size - s) / 2), s, s);
    ctx.imageSmoothingEnabled = prev;
  };
  G.Icons.canvas = function(name) {
    const path = file(name); if (!path) return original.canvas.apply(this, arguments);
    let cv = canvases.get(path);
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = cv.height = 32;
      const img = picture(path), ctx = cv.getContext('2d');
      if (loaded(img)) ctx.drawImage(img, 0, 0);
      else img.addEventListener('load', () => { if (loaded(img)) ctx.drawImage(img,0,0); }, { once: true });
      canvases.set(path, cv);
    }
    return cv;
  };
  function preload(name) {
    const path = file(name); if (!path) return Promise.resolve(false);
    const img = picture(path); if (loaded(img)) return Promise.resolve(true);
    if (img.complete) return Promise.resolve(false);
    return new Promise(resolve => {
      img.addEventListener('load', () => resolve(loaded(img)), { once: true });
      img.addEventListener('error', () => resolve(false), { once: true });
    });
  }
  G.HaloArsenal = Object.freeze({ key, file, preload, ids: Object.freeze([...base]), refits: Object.freeze([...namedRefits]) });
})();
