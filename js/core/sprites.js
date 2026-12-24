/* Local sprite-sheet rendering. SpriteCollab sheets live at assets/pokemon/{dex}/{Anim}.png with generated geometry in G.SPRITE_META. Columns are frames and rows are eight directions, ordered Down, DownRight, Right, UpRight, Up, UpLeft, Left, DownLeft. Every animation uses its own frame size but shares a ground anchor, keeping the entity's feet stable when animations change. */
G.Sprites = (() => {
  /* World units per art pixel; sprites and tiles share this scale. */
  const PX = 2;
  const sheets = new Map();          // "dex/Anim[/s]" -> {img, ready, failed}

  // Forms (1.1 Mega and Primal) use string keys '<dex>/f/<form>', which are also their asset paths.
  function meta(dex) { return G.SPRITE_META[dex] || (G.SPRITE_FORMS && G.SPRITE_FORMS[dex]) || null; }

  /* Whether the artwork visibly floats; hovering creatures cross rocks and water. */
  function hovers(dex) { const m = meta(dex); return !!(m && m.hv); }

  /* Cache a white source-in version of each sheet for damage flashes. Reusing it is much cheaper than applying ctx.filter during every enemy draw. */
  const whites = new WeakMap();
  function white(img) {
    let c = whites.get(img);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, c.width, c.height);
    whites.set(img, c);
    return c;
  }

  /* Fog silhouettes reuse a black sheet while preserving the source alpha. Weak keys
     let unloaded images and their derived canvases be collected together. */
  const blacks = new WeakMap();
  function black(img) {
    let c = blacks.get(img);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#000000';
    x.fillRect(0, 0, c.width, c.height);
    blacks.set(img, c);
    return c;
  }

  /* Whether a local shiny sprite variant exists. */
  function hasShiny(dex) { const m = meta(dex); return !!(m && m.sh); }

  /* Animations available for the selected form. */
  function has(m, anim, shiny) {
    return !!m.a[anim] && !(shiny && m.sm && m.sm.includes(anim));
  }

  function animName(dex, anim, shiny = false) {
    const m = meta(dex);
    if (!m) return null;
    shiny = shiny && !!m.sh;
    if (has(m, anim, shiny)) return anim;
    return has(m, 'Idle', shiny) ? 'Idle' : 'Walk';
  }

  /* Animation geometry, including rare shiny-specific differences. */
  function animMeta(dex, anim, shiny = false) {
    const m = meta(dex);
    if (!m) return null;
    const name = animName(dex, anim, shiny);
    if (shiny && m.sh && m.sa && m.sa[name]) return m.sa[name];
    return m.a[name] || null;
  }

  // Bound cache admission, not browser/GPU memory or caller-owned images.
  // Reserve32 slots for direct draws; preload must not consume the entire cache.
  const MAX_SHEETS = 200, PRELOAD_SHEETS = 168, IDLE_MS = 20000;
  // Explicit host scopes own active resources separately from the reusable cache.
  const borrowed = new Map();
  const MAX_BORROWED = 512, NORMAL_BORROWED = 480, MAX_PENDING = 64, NORMAL_PENDING = 48;
  const MAX_SCOPE_SHEETS = 8;
  const MAX_LEASES = 2048, NORMAL_LEASES = 1984;
  let leaseCount = 0;
  function pendingCount() { return [...borrowed.values()].filter(s => !s.ready && !s.failed).length; }
  function releaseBorrowed(s) {
    if (s.owners.size || borrowed.get(s.key) !== s) return;
    // A hung request keeps its bounded slot until load/error; releasing a scope must
    // not permit unlimited detached downloads by repeatedly opening new scopes.
    if (!s.ready && !s.failed) return;
    borrowed.delete(s.key);
    if (sheets.size < MAX_SHEETS) { s.at = Date.now(); s.used = false; sheets.set(s.key, s); }
  }
  /* Theme artwork only. Original animMeta(), cache IDs, direction rows, frame
     counts, timing, ground anchors and collision dimensions do not change. */
  function packAlias(source,m,shiny) {
    if (!m || source.width%32 || source.height%32) throw Error('Invalid Halo sprite alias');
    const c=document.createElement('canvas');c.width=m.w*m.n;c.height=m.h*m.r;
    const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
    const cols=source.width/32,rows=source.height/32;
    const k=Math.min(m.w/32,m.h/32,m.ax/15.5,(m.w-m.ax)/16.5,m.ay/30.5,(m.h-m.ay)/1.5);
    if (!(k>0)) throw Error('Invalid original sprite geometry');
    const w=Math.max(1,Math.round(32*k)),h=Math.max(1,Math.round(32*k)),dx=Math.round(m.ax-15.5*k),dy=Math.round(m.ay-30.5*k);
    if(shiny)ctx.filter='hue-rotate(38deg) saturate(1.2)';
    for(let row=0;row<m.r;row++)for(let f=0;f<m.n;f++){
      const srcF=Math.min(cols-1,Math.floor(f*cols/m.n)),srcR=Math.min(row,rows-1);
      ctx.save();ctx.beginPath();ctx.rect(f*m.w,row*m.h,m.w,m.h);ctx.clip();
      ctx.drawImage(source,srcF*32,srcR*32,32,32,f*m.w+dx,row*m.h+dy,w,h);ctx.restore();
    }
    return c;
  }
  /* The cosmetic source cells are authored on a shared 32px grid, feet at y=31.
     Original frame/row timing remains authoritative, but its unrelated species
     cell dimensions must not shrink or distort the new armor. Normalize the
     upright art once per generated asset, preserving aspect ratio, not silhouettes. */
  const visualSheets = new Map(), MAX_VISUAL_SHEETS = 80;
  function canonicalAlias(source, path, shiny, spec=null) {
    const key = path + (shiny ? '/service' : '');
    if (visualSheets.has(key)) return visualSheets.get(key);
    if(spec){
      if(!source.width||source.width%80||source.height!==640)throw Error('Invalid verified enemy sprite sheet '+path);
      const c=document.createElement('canvas');c.width=source.width;c.height=source.height;
      const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
      if(shiny)ctx.filter='hue-rotate(38deg) saturate(1.2)';
      ctx.drawImage(source,0,0);
      const visual={img:c,w:80,h:80,n:c.width/80,r:8,ax:40,ay:64,target:spec.height};
      if(visualSheets.size>=MAX_VISUAL_SHEETS)visualSheets.delete(visualSheets.keys().next().value);
      visualSheets.set(key,visual);return visual;
    }
    if (!source.width || !source.height || source.width % 32 || source.height % 32) return null;
    const c = document.createElement('canvas');
    c.width = source.width; c.height = source.height;
    const ctx = c.getContext('2d', {willReadFrequently:true});
    ctx.imageSmoothingEnabled = false;
    const correction = document.createElement('canvas'); correction.width=32; correction.height=32;
    const correctionCtx=correction.getContext('2d'); correctionCtx.imageSmoothingEnabled=false;
    const cols = c.width / 32, rows = c.height / 32;
    const target = path.includes('/scout/') ? 24 : 28;
    const faint = path.endsWith('/Faint.png');
    const scan = document.createElement('canvas');
    scan.width = c.width; scan.height = c.height;
    const scanCtx = scan.getContext('2d', {willReadFrequently:true});
    scanCtx.drawImage(source, 0, 0);
    let pixels;
    try { pixels = scanCtx.getImageData(0, 0, scan.width, scan.height).data; } catch (_) {}
    if (shiny) ctx.filter = 'hue-rotate(38deg) saturate(1.2)';
    for (let r=0;r<rows;r++) for(let f=0;f<cols;f++) {
      let x0=32,y0=32,x1=0,y1=0;
      if (pixels) for(let y=0;y<32;y++) for(let x=0;x<32;x++) {
        if (pixels[((r*32+y)*scan.width+f*32+x)*4+3]) {
          x0=Math.min(x0,x); y0=Math.min(y0,y); x1=Math.max(x1,x+1); y1=Math.max(y1,y+1);
        }
      }
      if (!pixels || x1<=x0 || y1<=y0) {
        ctx.drawImage(source,f*32,r*32,32,32,f*32,r*32,32,32); continue;
      }
      const bw=x1-x0,bh=y1-y0;
      // Faint frames may be authored lying down. Keep their shorter height.
      const h0=faint?Math.min(target,bh):target;
      const scale=Math.min(h0/bh,31/bw);
      const w=Math.max(1,Math.round(bw*scale)),h=Math.max(1,Math.round(bh*scale));
      ctx.drawImage(source,f*32+x0,r*32+y0,bw,bh,
                    f*32+Math.round((32-w)/2),r*32+31-h,w,h);
      // Nearest-neighbor minification can drop an isolated extreme pixel.
      // Measure the resulting real ink and correct at most one pixel of scale/
      // anchor drift. No new artwork: this is an aspect-preserving second crop.
      if (pixels) {
        let ink;
        try { ink=ctx.getImageData(f*32,r*32,32,32).data; } catch (_) {}
        if (ink) {
          let l=32,t=32,rr=0,b=0;
          for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(ink[(y*32+x)*4+3]){
            l=Math.min(l,x);t=Math.min(t,y);rr=Math.max(rr,x+1);b=Math.max(b,y+1);
          }
          if(rr>l&&b>t&&(b!==31||(!faint&&b-t!==target))){
            const iw=rr-l,ih=b-t,hh=faint?ih:target,kk=Math.min(hh/ih,31/iw);
            const cw=Math.max(1,Math.round(iw*kk)),ch=Math.max(1,Math.round(ih*kk));
            correctionCtx.clearRect(0,0,32,32);
            correctionCtx.drawImage(c,f*32+l,r*32+t,iw,ih,0,0,iw,ih);
            ctx.save();ctx.filter='none';ctx.clearRect(f*32,r*32,32,32);
            ctx.drawImage(correction,0,0,iw,ih,f*32+Math.round((32-cw)/2),r*32+31-ch,cw,ch);ctx.restore();
          }
        }
      }
    }
    const visual={img:c,w:32,h:32,n:cols,r:rows,ax:16,ay:31,target};
    if (visualSheets.size >= MAX_VISUAL_SHEETS) visualSheets.delete(visualSheets.keys().next().value);
    visualSheets.set(key,visual);
    return visual;
  }
  /* Display metadata lives separately from animMeta() (which is gameplay data).
     The renderer projects the original frame index onto the alias's columns and
     uses the actual eight-way direction rather than the old species row count. */
  function displayFrame(record, original, dir=0, frame=0) {
    if (!record?.ready || !original) return null;
    const v=record.visual, m=v||original;
    const row=v?Math.min(((Math.floor(dir)%8)+8)%8,m.r-1):Math.min(dir,m.r-1);
    const f=v?Math.min(m.n-1,original.n===1&&record.name==='Faint'?m.n-1:Math.floor(Math.min(frame,original.n-1)*m.n/original.n)):Math.min(frame,m.n-1);
    return {img:v?v.img:record.img,w:m.w,h:m.h,ax:m.ax,ay:m.ay,sx:f*m.w,sy:row*m.h,n:m.n,r:m.r,frame:f,row,alias:!!v,target:v?.target};
  }
  const displayHeight = animator => {
    if(!animator)return 0;
    if(!G.HaloVisuals)return bodyHeight(animator.dex,animator.scale);
    const scout=G.HaloVisuals.skin(animator.dex,animator.visualRole)==='scout',spec=G.HaloVisuals.spec(animator.dex,animator.visualRole);
    return (spec?.height||(scout?24:28))*PX*G.HaloVisuals.visualScale(animator.dex,animator.visualRole,animator.scale);
  };
  const displayAnchor = (dex,anim='Idle',shiny=false) =>
    G.HaloVisuals?31:(animMeta(dex,anim,shiny)?.ay||24);
  function makeSheet(dex, name, shiny, key, now, used, role) {
    const alias=G.HaloVisuals?.source(dex,name,role),loader=new Image();
    const s = { key, dex, name, shiny, ready: false, failed: false, img: loader, loader, tries: 0, retryAt: 0,
      at: now, used, owners: new Set(), src: alias || `assets/pokemon/${dex}/${shiny ? 's/' : ''}${name}.png` };
    const fail=()=>{s.failed=true;s.retryAt=performance.now()+1000*Math.min(8,2**s.tries++);releaseBorrowed(s);};
    loader.onload=()=>{try{if(alias){const spec=G.HaloVisuals.spec(dex,role);s.visual=canonicalAlias(loader,alias,shiny,spec);s.img=spec?s.visual.img:packAlias(loader,animMeta(dex,name,shiny),shiny);}s.ready=true;s.failed=false;releaseBorrowed(s);}catch{fail();}};
    loader.onerror=fail;
    return s;
  }

  /* One scope per host consumer. Close it on scene/UI/entity teardown; release old
     raw-sheet records when the view changes. No global scope registry retains hosts. */
  function createScope({ critical = false } = {}) {
    const owner = {}, held = new Set();
    let closed = false;
    function acquire(dex, anim, shiny = false, role = '') {
      if (closed) return null;
      const m = meta(dex), name = animName(dex, anim, shiny);
      if (!name) return null;
      shiny = shiny && !!m.sh;
      const key = dex + '/' + name + (shiny ? '/s' : '') + (G.HaloVisuals?'@'+G.HaloVisuals.skin(dex,role):'');
      let s = borrowed.get(key);
      if (s && held.has(s)) return retry(s);
      if (held.size >= MAX_SCOPE_SHEETS) return null;
      if (leaseCount >= (critical ? MAX_LEASES : NORMAL_LEASES)) return null;
      if (!s) {
        if (borrowed.size >= (critical ? MAX_BORROWED : NORMAL_BORROWED)) return null;
        s = sheets.get(key);
        if (!s && pendingCount() >= (critical ? MAX_PENDING : NORMAL_PENDING)) return null;
        if (s && !s.ready && !s.failed && pendingCount() >= (critical ? MAX_PENDING : NORMAL_PENDING)) return null;
        if (s) sheets.delete(key);
        else s = makeSheet(dex, name, shiny, key, Date.now(), true, role);
        borrowed.set(key, s);
      }
      s.owners.add(owner); held.add(s); leaseCount++;
      if (!s.loader.src) s.loader.src = s.src;
      return retry(s);
    }
    function retry(s) {
      if (s.failed && performance.now() > s.retryAt &&
          pendingCount() < (critical ? MAX_PENDING : NORMAL_PENDING)) {
        s.failed = false; s.loader.src = s.src + '?r=' + s.tries;
      }
      return s;
    }
    function release(s) {
      if (!held.delete(s)) return;
      s.owners.delete(owner); leaseCount--; releaseBorrowed(s);
    }
    return { sheet: acquire, release,
      close() { if (closed) return; closed = true; for (const s of [...held]) release(s); },
      get size() { return held.size; }, get closed() { return closed; } };
  }
  function evict(now, limit, preloading) {
    const old = [...sheets].filter(([, s]) => (s.ready || s.failed) &&
      (now - s.at > IDLE_MS || (!preloading && !s.used)))
      .sort((a, b) => Number(a[1].used) - Number(b[1].used) || a[1].at - b[1].at);
    const drop = old.slice(0, Math.max(sheets.size - Math.floor(limit * 0.75), 0));
    for (const [k] of drop) {
      // Callers may retain a sheet or a derived canvas. Drop cache ownership only.
      sheets.delete(k);
    }
  }

  function sheet(dex, anim, shiny = false, preloading = false, role = '') {
    const m = meta(dex);
    shiny = shiny && !!(m && m.sh);
    const name = animName(dex, anim, shiny);
    if (!name) return null;
    const k = dex + '/' + name + (shiny ? '/s' : '') + (G.HaloVisuals?'@'+G.HaloVisuals.skin(dex,role):'');
    // Legacy callers can read an already scoped resource without taking ownership.
    const active = borrowed.get(k);
    if (active) return active;
    let s = sheets.get(k);
    const now = Date.now();
    if (s) {
      if (!preloading) { s.at = now; s.used = true; }
      // Retry interrupted downloads later.
      if (s.failed && performance.now() > s.retryAt) { s.failed = false; s.loader.src = s.src + '?r=' + s.tries; }
      return s;
    }
    const limit = preloading ? PRELOAD_SHEETS : MAX_SHEETS;
    if (sheets.size >= limit) evict(now, limit, preloading);
    // Keep recent and in-flight sheets stable; saturation uses the existing fallback.
    if (sheets.size >= limit) return null;
    s = makeSheet(dex, name, shiny, k, now, !preloading, role);
    sheets.set(k, s);
    s.loader.src = s.src;
    return s;
  }

  // 40x40 SpriteCollab portraits: assets/pokemon/{dex}/portrait.png, shiny in s/.
  // A missing shiny portrait falls back to the normal one.
  const portraits = new Map();
  function portraitSrc(dex, shiny = false, role = 'armor') {
    if(G.HaloVisuals)return G.HaloVisuals.portrait(dex,role);
    const m = meta(dex);
    return `assets/pokemon/${dex}/${shiny && m && m.sh ? 's/' : ''}portrait.png`;
  }
  function portrait(dex, shiny = false, role = 'armor') {
    const k = dex + (shiny ? '/s' : '') + (G.HaloVisuals?'@'+G.HaloVisuals.skin(dex,role):'');
    let p = portraits.get(k);
    if (p) return p;
    p = { ready: false, failed: false, img: new Image() };
    p.img.onload = () => { p.ready = true; };
    p.img.onerror = () => {
      if (shiny && !p.fellBack) { p.fellBack = true; p.img.src = portraitSrc(dex, false,role); }
      else p.failed = true;
    };
    p.img.src = portraitSrc(dex, shiny,role);
    portraits.set(k, p);
    return p;
  }

  const ANIMS = ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Hurt', 'Faint'];

  /* Preload every animation for the supplied species. */
  /* onProgress(f) (1.1a, optional) gets the share of sheets settled, 0..1, while waiting. */
  function preload(dexes, timeout = 8000, shiny = false, onProgress = null) {
    const hs = [];
    for (const d of dexes) for (const a of ANIMS) { const s = sheet(d, a, shiny, true); if (s) hs.push(s); }
    return new Promise(res => {
      const t0 = Date.now();
      (function check() {
        const done = hs.filter(h => h.ready || h.failed).length;
        if (onProgress) { try { onProgress(hs.length ? done / hs.length : 1); } catch (e) { /* Display only. */ } }
        if (done === hs.length || Date.now() - t0 > timeout) return res();
        setTimeout(check, 50);
      })();
    });
  }

  /* Map a screen-space angle from atan2 to one of eight direction rows. */
  function dirFromAngle(a) {
    return ((Math.round((Math.PI / 2 - a) / (Math.PI / 4)) % 8) + 8) % 8;
  }

  /* Approximate collision radius derived from sprite dimensions. */
  function bodyRadius(dex, scale = 1) {
    const m = animMeta(dex, 'Idle');
    const w = m ? m.w : 32;
    return G.U.clamp(w * 0.22, 5, 26) * PX * scale;
  }

  /* Approximate visual height for health bars and damage numbers. */
  function bodyHeight(dex, scale = 1) {
    const m = animMeta(dex, 'Idle');
    return (m ? m.ay : 24) * PX * scale;
  }

  /* Draw an elliptical foot shadow using the sprite's ShadowSize metadata. */
  function drawShadow(ctx, dex, x, y, scale = 1) {
    const m = meta(dex);
    const s = m ? m.s : 1;
    const rx = [5, 8, 12][G.U.clamp(s, 0, 2)] * PX * scale;
    ctx.fillStyle = 'rgba(0,0,0,.34)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.42, 0, 0, 6.2832);
    ctx.fill();
  }

  // ---------------- Animator ----------------

  /* Animate a creature. loop selects a continuous Idle/Walk background without restarting it; play overlays a one-shot Attack/Shoot/Hurt animation until it finishes. */
  class Animator {
    constructor(dex, scale = 1, shiny = false, scope = null, visualRole = '') {
      this.visualRole = visualRole;
      this.scope = scope;
      this.borrowedSheets = new Set();
      this.dex = dex;
      this.shiny = shiny && hasShiny(dex);
      this.scale = scale;
      this.base = 'Idle';
      this.cur = 'Idle';
      this.frame = 0;
      this.t = 0;              // Elapsed time inside the frame, measured in sixtieths of a second.
      this.speed = 1;
      this.once = false;
      this.hold = false;       // Hold the final Faint frame.
      this.done = false;
      this.dir = 0;
      // Sheets load on first draw; preload all run sprites
      // to prevent flicker when the first attack begins.
    }

    loop(anim, speed = 1) {
      this.base = anim;
      if (!this.once && this.cur !== anim) this._start(anim, false);
      if (!this.once) this.speed = speed;
    }

    /** opts: { speed, hold } */
    play(anim, opts = {}) {
      this._start(anim, true);
      this.speed = opts.speed || 1;
      this.hold = !!opts.hold;
    }

    /* Whether a one-shot animation is still playing. */
    busy() { return this.once && !this.done; }

    // Host teardown for a scoped Animator. Legacy Animators own no module lease.
    dispose() {
      if (this.scope) this.scope.close();
      this.borrowedSheets.clear();
    }

    /* Current animation progress from0 to1. */
    progress() {
      const m = animMeta(this.dex, this.cur, this.shiny);
      if (!m) return 1;
      let total = 0, before = 0;
      for (let i = 0; i < m.n; i++) { if (i < this.frame) before += m.d[i]; total += m.d[i]; }
      return total ? (before + this.t) / total : 1;
    }

    _start(anim, once) {
      this.cur = animName(this.dex, anim, this.shiny) || 'Idle';
      this.frame = 0; this.t = 0;
      this.once = once; this.done = false;
    }

    update(dt) {
      const m = animMeta(this.dex, this.cur, this.shiny);
      if (!m || this.done) return;
      this.t += dt * 60 * this.speed;
      while (this.t >= m.d[this.frame]) {
        this.t -= m.d[this.frame];
        this.frame++;
        if (this.frame >= m.n) {
          if (this.once) {
            if (this.hold) { this.frame = m.n - 1; this.done = true; return; }
            // Return to the background animation.
            this._start(this.base, false);
            this.speed = 1;
            return;
          }
          this.frame = 0;
        }
      }
    }

    /* Draw with feet at x,y; options include flash, alpha and a fog silhouette. */
    draw(ctx, x, y, opts = {}) {
      const requested = new Set();
      const getSheet = (anim) => {
        const s = this.scope ? this.scope.sheet(this.dex, anim, this.shiny, this.visualRole) : sheet(this.dex, anim, this.shiny, false, this.visualRole);
        if (s && this.scope) requested.add(s);
        return s;
      };
      let m = animMeta(this.dex, this.cur, this.shiny);
      let s = getSheet(this.cur);
      const current = s;
      const k = PX * this.scale;
      if (!s || !s.ready) {
        // Use an already loaded Idle sheet while the requested animation loads.
        const idle = getSheet('Idle');
        if (idle && idle.ready) { s = idle; m = animMeta(this.dex, 'Idle', this.shiny); }
        else if (this.scope) {
          // Keep the last ready frame while both the new action and Idle are pending.
          const previous = [...this.borrowedSheets].find(record => record.ready);
          if (previous) { s = previous; m = animMeta(s.dex, s.name, s.shiny); requested.add(s); }
        }
      }
      if (this.scope) {
        for (const previous of this.borrowedSheets) if (!requested.has(previous)) this.scope.release(previous);
        this.borrowedSheets = requested;
      }
      const frame = s === current ? this.frame : 0;
      if (!m || !s || !s.ready) {
        // Fallback sphere when an asset is missing.
        ctx.fillStyle = opts.silhouette ? '#000000' : (opts.color || '#6b7a94');
        ctx.beginPath(); ctx.arc(x, y - 12 * k, 8 * k, 0, 6.2832); ctx.fill();
        return;
      }
      const v = displayFrame(s, m, this.dir, frame);
      const vk = v.alias && G.HaloVisuals ? PX*G.HaloVisuals.visualScale(this.dex,this.visualRole,this.scale) : k;
      const alpha = opts.alpha == null ? 1 : opts.alpha;
      if (alpha <= 0) return;
      const {img,sx,sy,w,h,ax,ay} = v;
      const dx = Math.round(x - ax * vk), dy = Math.round(y - ay * vk);
      const prev = ctx.globalAlpha;
      if (alpha < 1) ctx.globalAlpha = prev * alpha;
      if (opts.silhouette) {
        ctx.drawImage(black(img), sx, sy, w, h, dx, dy, w * vk, h * vk);
      } else {
        // Hit flash: solid white for enemies or a translucent white overlay for the player.
        const flash = opts.flash && !G.Settings.get('reduceMotion');
        if (!flash || opts.softFlash) ctx.drawImage(img, sx, sy, w, h, dx, dy, w * vk, h * vk);
        if (flash) {
          if (opts.softFlash) ctx.globalAlpha = prev * alpha * 0.55;
          ctx.drawImage(white(img), sx, sy, w, h, dx, dy, w * vk, h * vk);
        }
      }
      ctx.globalAlpha = prev;
    }
  }

  return { PX, meta, displayFrame, displayAnchor, displayHeight, hasShiny, hovers, white, black, animMeta, sheet, createScope, portrait, portraitSrc, preload, dirFromAngle, bodyRadius, bodyHeight,
           get resources() { return { cached: sheets.size, borrowed: borrowed.size, pendingBorrowed: pendingCount(), leases: leaseCount }; },
           drawShadow, Animator, ANIMS, get sheetCount() { return sheets.size; } };
})();
