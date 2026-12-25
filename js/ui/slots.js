/* Halo requisition terminal presentation. The original reel sequencing, rarity odds, timings and reward ownership remain native; only visual geometry and symbol clarity change. */
G.Slots = (() => {
  // Logical scrolling units and speeds remain identical to the original reels.
  // Presentation uses the authored 64px Halo symbols directly, with no
  // intermediate 24px render or ghosted duplicate that obscures details.
  const CELL = 30;
  const SYM = G.Icons.RARITY_BALL;
  const STRIP = ['ball', 'ball2', 'ball', 'ball3', 'ball', 'ball2', 'ballLux', 'ball', 'ball4', 'ball2', 'ball3', 'shiny', 'ball', 'ball2'];
  const ART = {ball:'capsule',ball2:'backpack',ball3:'upgrade',ballLux:'shield',ball4:'battery',shiny:'helmet'};
  const assets = Object.fromEntries(Object.entries(ART).map(([key,name]) => {
    const image = new Image(); image.src = 'assets/halo/ui/' + name + '.png'; return [key,image];
  }));
  const C = {body:'#34463d',side:'#1a2b2c',trim:'#d4b86c',gold:'#f9de8c',dark:'#09161f',
    glass:'#132331',reel:'#1c303b',reelD:'#0a1720',chrome:'#9fb5b1',chromeD:'#435b5c',
    led:'#0b1b23',bulbOn:'#e4c77f',muted:'#9cb5b5'};
  // Ten equal slots at wide viewports; a narrower terminal stacks them 2×5.
  // Intrinsic dimensions follow the layout, CSS never stretches a tiny canvas.
  const wide = {w:600,h:300,cols:10,reelX:[22,197,372],reelW:166,reelY:57,reelH:105,leverX:559,slotX:20,slotY:218,slotW:54,slotH:64,gap:2};
  const narrow = {w:400,h:350,cols:5,reelX:[18,129,240],reelW:104,reelY:54,reelH:91,leverX:360,slotX:20,slotY:198,slotW:70,slotH:66,gap:2};
  let geo = wide;
  function geometry() {
    const chosen = innerWidth < 760 ? narrow : wide;
    if (cv && (cv.width !== chosen.w || cv.height !== chosen.h)) {cv.width=chosen.w; cv.height=chosen.h;}
    geo = chosen; return geo;
  }

  let cv = null, ctx = null, st = null, raf = 0, last = 0, fast = false;
  let run = null, settled = null;

  const symOf = r => (r.shiny ? 'shiny' : SYM[r.rarity]);
  const colOf = r => (r.shiny ? '#9ae6ff' : G.Gacha.RARITY_COLOR[r.rarity]);

  function wait(s) {
    const owner = run;
    return new Promise(resolve => {
      let timer;
      const finish = ok => { clearTimeout(timer); owner.pending = null; resolve(ok); };
      owner.pending = () => finish(false);
      const end = performance.now() + s * 1000 * (fast ? 0.25 : 1);
      (function check() {
        if (run !== owner) return finish(false);
        if (performance.now() >= end) finish(true);
        else timer = setTimeout(check, 16);
      })();
    });
  }

  /* Animate draws; the returned Promise resolves when complete. onPrize(i, result) runs as each draw lands. */
  async function play(canvas, results, { onPrize = null } = {}) {
    stopAll();
    const owner = run = { pending: null, results };
    cv = canvas; ctx = cv.getContext('2d'); geometry();
    fast = false;
    cv.onclick = () => { fast = true; };
    st = {
      t: 0, lever: 0, reels: [0,1,2].map(() => ({ off: Math.random() * 400, spin: false, sym: 'ball', bounce: 0, speed: 0 })),
      ten: results.length === 10, total: results.length, tray: [], led:G.L('halo.requisition.ready'), ledCol: C.bulbOn, win: null, frenzy: 0, sparks: []
    };
    last = performance.now();
    cancelAnimationFrame(raf);
    queueFrame();

    const ten = results.length === 10;
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (ten) st.led = G.L('halo.requisition.issue', i + 1, 10);
      // Lever.
      G.Audio.sfx('ball');
      if (!await tween(v => { st.lever = v; }, 0, 1, ten ? 0.12 : 0.22)) return;
      for (const rl of st.reels) { rl.spin = true; rl.speed = 520; }
      if (!await tween(v => { st.lever = v; }, 1, 0, ten ? 0.1 : 0.2)) return;
      st.win = null;
      if (!await wait(ten ? 0.18 : 0.6)) return;
      const big = r.rarity >= 4 || r.shiny;
      for (let k = 0; k < 3; k++) {
        if (k === 2 && big) {
          // Suspense: slow the final reel and flash the lights.
          st.frenzy = 1;
          st.led = r.shiny ? G.L('ui.5eca1fcf42') : G.I18n.upper(G.Gacha.RARITY_NAME[r.rarity])+'?!';
          st.ledCol = colOf(r);
          if (!await tween(v => { st.reels[2].speed = v; }, 520, 120, ten ? 0.5 : 1.1)) return;
        }
        stopReel(st.reels[k], symOf(r));
        G.Audio.sfx('shake');
        if (!await wait(ten ? 0.08 : 0.32)) return;
      }
      st.frenzy = 0;
      // Prize.
      st.win = { col: colOf(r), t: 0 };
      st.led = (r.shiny ? G.L('ui.d6446a5d7b') : '') + G.I18n.upper(G.Gacha.RARITY_NAME[r.rarity]);
      st.ledCol = colOf(r);
      G.Audio.sfx('reveal', { rarity: r.rarity });
      if (r.rarity === 5) G.Audio.sfx('legend');
      if (r.shiny) G.Audio.sfx('shiny');
      if (big) burst(colOf(r), r.rarity === 5 || r.shiny ? 60 : 30);
      st.tray.push({ sym: symOf(r), col:colOf(r), y: 104, vy: 0, done: false });
      if (onPrize) onPrize(i, r);
      if (!await wait(ten ? (big ? 0.7 : 0.28) : 1.0)) return;
    }
    if (!await wait(0.4)) return;
    if (run === owner) complete();
  }

  function complete() {
    if (!st || !run) return stopAll();
    // The committed outcome is already owned by GachaUI. This only paints
    // the final visual receipt, also when the user skips animations.
    st.tray=run.results.map(r=>({sym:symOf(r),col:colOf(r),y:132,vy:0,done:true}));
    const r=run.results.at(-1);
    if(r){st.reels.forEach(rl=>{rl.spin=false;rl.sym=symOf(r);rl.bounce=0;});
      st.led=(r.shiny?G.L('ui.d6446a5d7b'):'')+G.I18n.upper(G.Gacha.RARITY_NAME[r.rarity]);st.ledCol=colOf(r);}
    st.frenzy=0;st.win=null;st.sparks=[];st.lever=0;
    const receipt=st;draw();stopAll();settled=receipt;
  }
  function stopAll() {
    const previous = run;
    run = null; settled = null;
    cancelAnimationFrame(raf);
    st = null;
    if (cv) cv.onclick = null;
    if (previous && previous.pending) previous.pending();
  }

  function tween(set, a, b, dur) {
    const owner = run;
    return new Promise(resolve => {
      let frameId;
      const finish = ok => { cancelAnimationFrame(frameId); owner.pending = null; resolve(ok); };
      owner.pending = () => finish(false);
      const t0 = performance.now(), d = dur * 1000 * (fast ? 0.25 : 1);
      (function step() {
        if (run !== owner) return finish(false);
        const k = Math.min(1, (performance.now() - t0) / d);
        set(a + (b - a) * k);
        if (k < 1) frameId = requestAnimationFrame(step); else finish(true);
      })();
    });
  }

  function stopReel(rl, sym) { rl.spin = false; rl.sym = sym; rl.bounce = 1; rl.speed = 0; }

  function burst(col, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, s = 30 + Math.random() * 70;
      st.sparks.push({ x: geo.w / 2, y: geo.reelY + geo.reelH / 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, t: 0, life: 0.6 + Math.random() * 0.6,
                       col: Math.random() < 0.5 ? col : '#ffffff' });
    }
  }

  // Rendering.

  function queueFrame() {
    const owner = run;
    raf = requestAnimationFrame(now => { if (run === owner) frame(now); });
  }

  function frame(now) {
    if (!st) return;
    const dt = Math.min(0.05, (now - last) / 1000) * (fast ? 2 : 1);
    last = now;
    st.t += dt;
    let tick = false;
    for (const rl of st.reels) {
      if (rl.spin) { const before = Math.floor(rl.off / CELL); rl.off += rl.speed * dt; if (Math.floor(rl.off / CELL) !== before) tick = true; }
      if (rl.bounce > 0) rl.bounce = Math.max(0, rl.bounce - dt * 5);
    }
    if (tick && Math.random() < 0.5) G.Audio.sfx('hover');
    if (st.win) st.win.t += dt;
    for (const b of st.tray) if (!b.done) { b.vy += 400 * dt; b.y += b.vy * dt; if (b.y >= 132) { b.y = 132; b.vy *= -0.35; if (Math.abs(b.vy) < 20) b.done = true; } }
    for (const p of st.sparks) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; }
    st.sparks = st.sparks.filter(p => p.t < p.life);
    draw();
    queueFrame();
  }

  const R = (x,y,w,h,c) => {ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
  function text(value,x,y,size,color,align='center',max=Infinity){
    let fs=size;
    do {ctx.font='700 '+fs+'px Pixelify,"Segoe UI",sans-serif';if(ctx.measureText(value).width<=max||fs<=10)break;fs--;}while(true);
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;if(Number.isFinite(max))ctx.fillText(value,x,y,max);else ctx.fillText(value,x,y);
  }
  const rarity = name => name==='shiny' ? G.L('scToggle.shiny') :
    G.Gacha.RARITY_NAME[Number(Object.keys(SYM).find(k=>SYM[k]===name))||1];
  const symColor = name => name==='shiny'?'#9ae6ff':G.Gacha.RARITY_COLOR[Number(Object.keys(SYM).find(k=>SYM[k]===name))||1];
  function icon(name,x,y,size){
    const img=assets[name];
    if(img?.complete&&img.naturalWidth)ctx.drawImage(img,Math.round(x-size/2),Math.round(y-size/2),size,size);
    else{R(x-size/4,y-size/4,size/2,size/2,symColor(name));}
  }
  function plate(x,y,w,h,fill,edge){
    R(x,y,w,h,C.dark);R(x+2,y+2,w-4,h-4,edge);R(x+4,y+4,w-8,h-8,fill);
  }

  function draw(){
    const g=geometry(),{w:W,h:H}=g;
    ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,W,H);
    // UNSC equipment terminal: angular olive alloy shell, dark navy data
    // panels and amber deployment trim, rather than the original red cabinet.
    R(9,8,W-18,H-14,C.dark);R(13,12,W-26,H-22,C.body);
    R(13,12,W-26,3,C.trim);R(13,H-13,W-26,4,'#132625');
    R(13,15,5,H-29,'#607767');R(W-18,15,5,H-29,C.side);
    R(20,19,W-40,27,C.led);R(20,19,5,27,C.trim);
    text(G.L('halo.requisition.terminal'),W/2,32,geo===wide?21:17,C.gold,'center',W-74);
    R(W-36,24,9,3,'#93d5b5');R(W-31,30,4,3,'#93d5b5');
    // Reels and amber activation lever.
    for(let k=0;k<3;k++) drawReel(st.reels[k],g.reelX[k]);
    const mx=g.leverX, track=g.reelY+7, end=g.reelY+g.reelH-8;
    R(mx-8,track-3,25,end-track+6,C.dark);R(mx-5,track,19,end-track,C.chromeD);
    const knobY=Math.round(track+10+st.lever*(end-track-20));
    R(mx+2,track,4,end-track,C.chrome);
    R(mx-6,knobY-9,20,18,C.dark);R(mx-4,knobY-7,16,14,C.trim);R(mx-3,knobY-6,14,3,'#fff0b8');
    const ledY=g.reelY+g.reelH+8;
    plate(20,ledY,W-40,31,C.led,'#63796d');
    const done=st.tray.length, total=st.total;
    const count=String(done).padStart(2,'0')+' / '+String(total).padStart(2,'0');
    text(st.led,28,ledY+15,16,st.ledCol||C.bulbOn,'left',W-153);
    text(count,W-30,ledY+15,16,C.gold,'right');
    // Every award has an independent, numbered compartment. The original
    // bounce timing is retained within its own slot (never overlaps another).
    text(G.L('halo.requisition.issued'),24,g.slotY-9,12,C.chrome,'left',W-50);
    const n=total===1?1:total,cols=n===1?1:g.cols;
    const singleX=Math.round((W-g.slotW)/2);
    for(let j=0;j<n;j++){
      const col=j%cols,row=Math.floor(j/cols),x=n===1?singleX:g.slotX+col*(g.slotW+g.gap),y=g.slotY+row*(g.slotH+g.gap);
      const b=st.tray[j],color=b?b.col:'#4d6766';
      plate(x,y,g.slotW,g.slotH,b?'#152b34':'#12232b',color);
      text(String(j+1).padStart(2,'0'),x+6,y+10,11,b?C.gold:C.muted,'left');
      if(b){
        const progress=Math.max(0,Math.min(1,(b.y-104)/28));
        const size=geo===wide?38:40;
        ctx.save();ctx.beginPath();ctx.rect(x+4,y+14,g.slotW-8,g.slotH-18);ctx.clip();
        icon(b.sym,x+g.slotW/2,y+31+progress*9,size);
        ctx.restore();
        R(x+6,y+g.slotH-5,g.slotW-12,2,color);
      }else{
        R(x+g.slotW/2-6,y+35,12,2,'#4a6265');
      }
    }
    const aria=G.L('halo.requisition.issued')+' '+count;if(cv.getAttribute('aria-label')!==aria)cv.setAttribute('aria-label',aria);
    // Keep the original rarity celebration accents without hiding symbols.
    for(const p of st.sparks){ctx.globalAlpha=.85;R(p.x,p.y,2,2,p.col);}ctx.globalAlpha=1;
  }
  function drawReel(rl,x){
    const {reelY:y,reelW:w,reelH:h}=geo,mid=y+h/2;
    plate(x,y,w,h,C.reel,st.win?st.win.col:'#688681');
    const center=x+w/2, size=geo===wide?80:64, step=h+2;
    ctx.save();ctx.beginPath();ctx.rect(x+4,y+4,w-8,h-8);ctx.clip();
    // Clean native-resolution art. The moving neighboring entries are
    // clipped to their own reel; never draw a translucent duplicate over it.
    if(rl.spin){
      const base=rl.off%CELL/CELL*step,i0=Math.floor(rl.off/CELL);
      for(let k=-2;k<=2;k++){
        const name=STRIP[((i0-k)%STRIP.length+STRIP.length)%STRIP.length];
        const iy=mid-8+k*step+base;
        icon(name,center,iy,size);
        text(G.I18n.upper(rarity(name)),center,iy+36,12,symColor(name),'center',w-12);
      }
    }else{
      const by=Math.round(Math.sin(rl.bounce*Math.PI)*5),name=rl.sym;
      icon(name,center,mid-8+by,size);
      text(G.I18n.upper(rarity(name)),center,y+h-11,geo===wide?13:11,symColor(name),'center',w-12);
    }
    ctx.restore();
    R(x+4,mid-1,5,2,st.win?st.win.col:C.trim);R(x+w-9,mid-1,5,2,st.win?st.win.col:C.trim);
  }

  addEventListener('resize',()=>{if(!st&&settled&&cv?.offsetParent){st=settled;draw();st=null;}});
  return {play,stop:stopAll,complete,symbolAsset:r=>'assets/halo/ui/'+ART[symOf(r)]+'.png'};
})();
