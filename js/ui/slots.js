/* UNSC Armory Terminal: one equipment scan and verification checklist. Original draw odds, cost, issue order, timing, skip and reward ownership remain untouched. */
G.Slots = (() => {
  // Logical scrolling units and speeds remain identical to the original reels.
  // Presentation uses the authored 64px Halo symbols directly, with no
  // intermediate 24px render or ghosted duplicate that obscures details.
  const CELL = 30;
  const SYM = G.Icons.RARITY_BALL;
  const ART = {ball:'capsule',ball2:'backpack',ball3:'upgrade',ballLux:'shield',ball4:'battery',shiny:'helmet'};
  const assets = Object.fromEntries(Object.entries(ART).map(([key,name]) => {
    const image = new Image(); image.src = 'assets/halo/ui/' + name + '.png'; return [key,image];
  }));
  const C = {body:'#34463d',side:'#1a2b2c',trim:'#d4b86c',gold:'#f9de8c',dark:'#09161f',
    glass:'#132331',reel:'#1c303b',reelD:'#0a1720',chrome:'#9fb5b1',chromeD:'#435b5c',
    led:'#0b1b23',bulbOn:'#e4c77f',muted:'#9cb5b5'};
  // Ten equal slots at wide viewports; a narrower terminal stacks them 2×5.
  // Intrinsic dimensions follow the layout, CSS never stretches a tiny canvas.
  const wide = {w:600,h:300,cols:10,scanY:57,scanH:105,slotX:20,slotY:218,slotW:54,slotH:64,gap:2};
  const narrow = {w:400,h:350,cols:5,scanY:54,scanH:91,slotX:20,slotY:198,slotW:70,slotH:66,gap:2};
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
      t: 0, phase: 0, resolvedSymbol: null, lever: 0, reels: [0,1,2].map(() => ({ off: Math.random() * 400, spin: false, sym: 'ball', bounce: 0, speed: 0 })),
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
      // The new request begins its scan after the original activation interval.
      st.win = null; st.phase = 0; st.resolvedSymbol = null;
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
        // Match and authorize follow the existing sequential settle clocks.
        st.phase = Math.min(2, k + 1);
        G.Audio.sfx('shake');
        if (!await wait(ten ? 0.08 : 0.32)) return;
      }
      st.frenzy = 0;
      // Prize.
      st.win = { col: colOf(r), t: 0 }; st.phase = 3; st.resolvedSymbol = symOf(r);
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
      st.led=(r.shiny?G.L('ui.d6446a5d7b'):'')+G.I18n.upper(G.Gacha.RARITY_NAME[r.rarity]);st.ledCol=colOf(r);st.phase=3;st.resolvedSymbol=symOf(r);}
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
      st.sparks.push({ x: geo.w / 2, y: geo.scanY + geo.scanH / 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, t: 0, life: 0.6 + Math.random() * 0.6,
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
  const symColor = name => name==='shiny'?'#9ae6ff':G.Gacha.RARITY_COLOR[Number(Object.keys(SYM).find(k=>SYM[k]===name))||1];
  function icon(name,x,y,size){
    const img=assets[name];
    if(img?.complete&&img.naturalWidth)ctx.drawImage(img,Math.round(x-size/2),Math.round(y-size/2),size,size);
    else{R(x-size/4,y-size/4,size/2,size/2,symColor(name));}
  }
  function plate(x,y,w,h,fill,edge){
    R(x,y,w,h,C.dark);R(x+2,y+2,w-4,h-4,edge);R(x+4,y+4,w-8,h-8,fill);
  }

  function line(x1,y1,x2,y2,color,width=1){
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function circle(x,y,r,color,width=1){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function polygon(points,fill,stroke,width=2){
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
    ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  }
  function scan(x,y,size){
    // The only rarity in the scanner is the actual resolved award. Before
    // issue, a neutral reticle and sweep never simulate alternative rewards.
    if(st.phase===3&&st.resolvedSymbol){icon(st.resolvedSymbol,x,y,size);return;}
    const elapsed=.5+.5*Math.sin(st.t*5),color=C.trim,q=size*.35;
    ctx.save();ctx.globalAlpha=.48+.22*elapsed;
    circle(x,y,size*.30,color,1.5);circle(x,y,size*.16,color);
    for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      line(x+sx*q,y+sy*q,x+sx*(q-8),y+sy*q,color,2);
      line(x+sx*q,y+sy*q,x+sx*q,y+sy*(q-8),color,2);
    }
    line(x-size*.25,y-size*.25+size*.50*elapsed,x+size*.25,y-size*.25+size*.50*elapsed,color,2);
    ctx.restore();
  }
  function draw(){
    const g=geometry(),{w:W,h:H}=g,compact=geo===narrow,top=53,bottom=g.scanY+g.scanH+5,bh=bottom-top;
    ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,W,H);
    const panel='#101f25',edge='#647b67',ink='#d9e5c9',muted='#2e514a',accent='#d5bd79';
    polygon([[12,8],[W-20,8],[W-10,18],[W-10,H-18],[W-20,H-8],[20,H-8],[10,H-18],[10,18]],'#08131c');
    polygon([[16,12],[W-23,12],[W-14,21],[W-14,H-21],[W-23,H-12],[23,H-12],[14,H-21],[14,21]],'#34443a',edge);
    R(18,16,W-36,3,accent);R(18,H-17,W-36,3,edge);
    for(const [x,y] of [[21,23],[W-24,23],[21,H-24],[W-24,H-24]]){R(x,y,4,4,'#08151d');R(x+1,y+1,2,1,edge);}
    R(22,23,W-44,22,panel);R(22,23,4,22,accent);
    text(G.L('halo.requisition.armory'),W/2,34,compact?16:20,accent,'center',W-86);
    R(W-36,30,8,3,'#93d5b5');R(W-36,36,4,2,'#93d5b5');
    // Single olive-armored scan display, with independent verification list.
    const pane=Math.round(W*.47),px=27,dx=px+pane+14,B=W-24,ww=B-dx,Y=top+bh*.45;
    plate(px,top,pane,bh,panel,edge);
    const grad=ctx.createLinearGradient(px+5,top+5,px+pane-5,top+bh-5);
    grad.addColorStop(0,'#18332d');grad.addColorStop(1,'#0e2024');ctx.fillStyle=grad;
    ctx.fillRect(px+5,top+5,pane-10,bh-10);
    for(let i=0;i<5;i++)line(px+8,top+11+i*18,px+pane-8,top+11+i*18,'#234236');
    text(G.L('halo.requisition.scanHeader'),px+pane/2,top+12,10,ink,'center',pane-18);
    scan(px+pane*.5,Y+6,compact?67:82);
    R(dx,top+4,ww,24,'#172b28');R(dx,top+4,4,24,accent);
    text(G.L('halo.requisition.checklist'),dx+9,top+16,compact?11:13,accent,'left',ww-15);
    const stepKeys=['scan','match','authorize','issueStep'];
    stepKeys.forEach((name,i)=>{
      const yy=top+40+i*(compact?16:19);
      R(dx+4,yy-4,9,9,st.phase>=i?accent:muted);
      text(G.L('halo.requisition.'+name),dx+20,yy,compact?11:12,st.phase>=i?ink:edge,'left',ww-42);
      R(B-17,yy-2,9,3,st.phase>=i?accent:muted);
    });
    const statusY=g.scanY+g.scanH+8;
    plate(20,statusY,W-40,31,panel,edge);
    const done=st.tray.length,total=st.total;
    const tally=String(done).padStart(2,'0')+' / '+String(total).padStart(2,'0');
    const stageKeys=['scanning','matching','authorizing'];
    const message=st.phase===3?st.led:G.L('halo.requisition.'+stageKeys[st.phase]);
    text(message,28,statusY+15,compact?13:16,st.phase===3?(st.ledCol||accent):accent,'left',W-145);
    text(tally,W-30,statusY+15,16,ink,'right');
    text(G.L('halo.requisition.issued'),24,g.slotY-9,12,ink,'left',W-50);
    // Each actual issue owns exactly one independently numbered compartment.
    const n=total===1?1:total,cols=n===1?1:g.cols,singleX=Math.round((W-g.slotW)/2);
    for(let j=0;j<n;j++){
      const col=j%cols,row=Math.floor(j/cols),x=n===1?singleX:g.slotX+col*(g.slotW+g.gap),y=g.slotY+row*(g.slotH+g.gap),b=st.tray[j],color=b?b.col:muted;
      plate(x,y,g.slotW,g.slotH,b?panel:'#102029',color);
      text(String(j+1).padStart(2,'0'),x+6,y+10,11,b?ink:edge,'left');
      if(b){
        const size=geo===wide?38:40;
        ctx.save();ctx.beginPath();ctx.rect(x+4,y+14,g.slotW-8,g.slotH-18);ctx.clip();
        icon(b.sym,x+g.slotW/2,y+38,size);ctx.restore();
        R(x+6,y+g.slotH-5,g.slotW-12,2,color);
      }else R(x+g.slotW/2-6,y+35,12,2,muted);
    }
    const aria=G.L('halo.requisition.issued')+' '+tally;
    if(cv.getAttribute('aria-label')!==aria)cv.setAttribute('aria-label',aria);
  }
  addEventListener('resize',()=>{if(!st&&settled&&cv?.offsetParent){st=settled;draw();st=null;}});
  return {play,stop:stopAll,complete,symbolAsset:r=>'assets/halo/ui/'+ART[symOf(r)]+'.png'};
})();
