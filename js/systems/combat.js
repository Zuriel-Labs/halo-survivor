/* Move execution and collisions. Each automatically firing move uses its own behavior implementation and can damage breakable scenery. Coordinates stay on the ground plane. Cooperative clients own their attacks; teammate casts replay as harmless visual ghosts. Persistent mines, meteors, turrets and trail puddles live in fields and update/render here. */
G.Combat = (() => {
  let ghost = false;
  let fields = [];

  // Execute active moves.

  // 1.1a: moves that become ready together (run start, a target walking into reach after a quiet spell) used to fire as
  // one volley. Such a first cast waits until STAGGER seconds have passed since the previous cast of another move, so the
  // four slots open 0 / 0.15 / 0.3 / 0.45 s apart. Casts on a running cooldown are never delayed, so damage per second
  // over a fight does not change. Only such delayed-class casts move the STAGGER window: a move with a cooldown shorter
  // than STAGGER (high cooldown reduction) would otherwise keep the window closed and starve every waiting move.
  const STAGGER = 0.15;
  function tick(dt, pl, now) {
    if (pl.dead) return;
    pl.combatT = (pl.combatT || 0) + dt;
    // Each fused move retains its own cooldown.
    for (const m of pl.activeGroup()) tickMove(dt, pl, m, now);
    if (G.CastMode) G.CastMode.watch(pl);          // The atlas demo runs without cast modes.
  }

  function tickMove(dt, pl, m, now) {
    if (m.kind === 'orbit') { orbit(pl, G.Stats.moveFor(pl, m), dt, now); return; }

    m.t -= dt;
    if (m.t > 0) return;
    // Manual moves stay ready until the player fires them (key 1-4 or a slot tap).
    if (G.CastMode && G.CastMode.manualNow(m)) { m.t = 0; return; }
    // Target-dependent attacks wait rather than spending an empty cast animation.
    // The partner's aim may prefer a boss beyond this move's reach; a short-range move then
    // strikes the nearest enemy inside its own reach instead of waiting for the boss.
    // A Mega signature under the gameplay contract (G.MegaSignatures.contract) picks its own live target in reach and waits
    // for one; every other move keeps the prerequisites below.
    const sig = signatureAim(pl, m);
    if (sig === false) { m.t = 0.05; m.waited = true; return; }
    let near = null;
    if (!sig && needsTarget(m) && !(pl.target && G.U.dist(pl.x, pl.y, pl.target.x, pl.target.y) <= reach(m))) {
      near = pl.target && pl.target.boss && G.Projectiles.nearest(G.EnemyMgr.all(), pl.x, pl.y, reach(m));
      if (!near) { m.t = 0.05; m.waited = true; return; }
    }
    // An automatic dash never picks a boss: aim at the nearest other enemy in reach, or wait.
    if (!sig && m.kind === 'dash' && pl.target && pl.target.boss) {
      const alt = G.Projectiles.nearest(G.EnemyMgr.all().filter(e => !e.boss && !e.dead), pl.x, pl.y, reach(m));
      if (!alt) { m.t = 0.05; m.waited = true; return; }
      pl.aim = Math.atan2(alt.y - pl.y, alt.x - pl.x);
    }
    // A first cast or one after waiting for a target keeps a STAGGER gap after the last such cast of another move.
    const queued = m.waited || !m.castN;
    if (queued && pl.lastCast && pl.lastCast.m !== m && pl.combatT - pl.lastCast.t < STAGGER) {
      m.t = STAGGER - (pl.combatT - pl.lastCast.t); return;
    }
    m.waited = false; m.castN = (m.castN || 0) + 1;
    if (queued) pl.lastCast = { m, t: pl.combatT };
    m.t = moveCooldown(pl, m);
    const aim = pl.aim;
    if (near) pl.aim = Math.atan2(near.y - pl.y, near.x - pl.x);
    if (sig) pl.aim = sig.angle;
    pl.cast(m);
    if (G.Coop.active) G.Coop.cast(pl, m);
    // Flash a fused move's HUD icon on cast so short-range or instant
    // effects remain noticeable when chained after another attack.
    m.castAt = performance.now();

    run(pl, G.Stats.moveFor(pl, m), sig);
    if (near || sig) pl.aim = aim;                          // Later moves this frame keep aiming at the boss.
  }

  /* Fire a manual move now. A manual dash follows the movement direction when the player
     moves, otherwise the current aim; it needs no target. */
  function castManual(pl, m) {
    if (!pl || pl.dead || m.kind === 'orbit' || m.t > 0) return false;
    const sig = signatureAim(pl, m);
    if (sig === false) return false;                 // a contract signature needs a live target in reach
    if (m.kind === 'dash' && pl.walking) pl.aim = pl.moveAngle;
    m.t = moveCooldown(pl, m);
    const aim = pl.aim;
    if (sig) pl.aim = sig.angle;
    pl.cast(m);
    if (G.Coop.active) G.Coop.cast(pl, m);
    m.castAt = performance.now();
    run(pl, G.Stats.moveFor(pl, m), sig);
    if (sig) pl.aim = aim;
    return true;
  }

  function moveCooldown(pl, move) {
    const solo = G.MegaPassives?.FLAG === true ? G.MegaPassives.modifiers?.(pl)?.cdMul ?? 1 : 1;
    const ordinary = G.Moves.flameSweep?.(move,pl.cdMul*solo)?.interval ?? Math.max(0.05, move.cd * pl.cdMul * solo);
    return G.MegaSignatures?.cooldown(pl, move, ordinary) ?? ordinary;
  }

  /* Signature aim: null for any move outside the gameplay contract (unchanged path); for a contract signature the aim result
     ({ angle, target, x, y }: nearest live enemy in reach, or the densest group for area moves), or false when no live enemy is in reach. */
  function signatureAim(pl, m) {
    if (ghost || !G.MegaSignatures?.contract?.(pl, m)) return null;
    return G.MegaSignatures.aim(pl, m, G.EnemyMgr?.all?.(), reach(m)) || false;
  }

  function run(pl, m, sig) {
    // Distinct Overcharge signatures that inherit this base slot keep their prior motion.
    if (m.id === "confusion" && m.megaSignature) m = {...m,speed:280,life:2.2,homing:2};
    if (G.MegaMoon282?.handles(m)) { G.MegaMoon282.cast(pl, m, sig, ghost); return; } // Mega 282: burst on the first enemy, then the split orbs' rings (replaces the native cast)
    if (G.MegaGameplay?.handles(m)) { G.MegaGameplay.cast(pl, m, sig, ghost); return; } // Mega 1.45 per-form gameplay (js/systems/mega-gameplay.js): replaces the native cast while that form's flag is exactly true
    if (G.MegaLuster381?.handles(m)) { G.MegaLuster381.cast(pl, m, sig, ghost); return; }
    if (G.MegaJewel719?.handles(m)) { G.MegaJewel719.cast(pl, m, sig, ghost); return; }
    if (G.MegaPsychoCut475?.handles(m)) { G.MegaPsychoCut475.cast(pl, m, sig, ghost); return; }
    if (G.MegaAuraSphere448?.handles(m)) { G.MegaAuraSphere448.cast(pl, m, sig, ghost); return; }
    if (G.MegaMist380?.handles(m)) { G.MegaMist380.cast(pl, m, sig, ghost); return; } // Mega 380: three mist balls burst on their enemies (replaces the native cast)
    if (G.MegaCrunch248?.handles(m)) { G.MegaCrunch248.cast(pl, m, sig, ghost); return; } // Enemy-anchored bite and ring replace Rock Throw.
    if (G.MegaShell80?.handles(m)) { G.MegaShell80.cast(pl, m, sig, ghost); return; } // Mega80 shell pulses replace the native Water Gun.
    if (G.MegaPsychic65?.handles(m)) { G.MegaPsychic65.cast(pl, m, sig, ghost); return; } // Mega 65 uses the accepted floor and world-fixed ring pieces.
    if (G.MegaBlizzard362?.handles(m)) { G.MegaBlizzard362.cast(pl, m, sig, ghost); return; } // Mega 362: the blizzard disc around the caster hits the enemies inside it (replaces the native cast)
    G.MegaSignatureFX?.cast(pl, m, sig ? { ghost, target: sig.target, x: sig.x, y: sig.y } : { ghost });
    G.MegaPack2Moves?.cast(pl, m, { ghost });
    if(m.id==='knock-off'&&!m.megaSignature){fireSkewer(pl,m);return;}
    if (G.Moves12Combat?.handles(m.kind)) { G.Moves12Bridge.cast(pl,m);return; }
    switch (m.kind) {
      case 'projectile': fireProjectiles(pl, m); break;
      case 'melee':      melee(pl, m); break;
      case 'beam':       fireBeam(pl, m); break;
      case 'nova':       nova(pl, m); break;
      case 'aura':       aura(pl, m); break;
      case 'buff':       buff(pl, m); break;
      case 'boomerang':  boomerang(pl, m); break;
      case 'chain':      chain(pl, m); break;
      case 'mine':       mines(pl, m); break;
      case 'meteor':     meteors(pl, m); break;
      case 'turret':     turret(pl, m); break;
      case 'dash':       dash(pl, m); break;
      case 'trail':      trailPatch(pl, m); break;
      case 'cone':       cone(pl, m); break;
      case 'bounce':
      case 'homing':
        fireProjectiles(pl, m);
        break;
      case 'charge': case 'quake': case 'vortex':
      case 'spin': case 'shove': case 'stun':
        castAreaMove(pl, m);
        break;
    }
  }

  // Aimed families and how far each one looks for an enemy. A family missing here fires without a target and
  // reports the open-field distance. Close-range families add a margin to their own radius.
  const FREE_RANGE = 520;
  const QUAKE_GAP = 34;                       // distance between two quake impacts along the aim line
  const aimRange = new Map();
  const setRange = (kinds, rule) => { for (const kind of kinds) aimRange.set(kind, rule); };
  setRange(['projectile', 'homing', 'bounce'], () => FREE_RANGE);
  setRange(['beam', 'charge', 'spin', 'shove'], m => 20 + m.radius);
  setRange(['melee'], m => 30 + m.radius);
  setRange(['boomerang'], m => 40 + m.radius);
  setRange(['dash'], m => 60 + m.radius);
  setRange(['chain'], () => 280);
  setRange(['vortex', 'stun'], () => 300);
  setRange(['meteor'], () => 340);
  setRange(['cone'], m => m.speed * m.life + 30);
  setRange(['quake'], m => m.radius + QUAKE_GAP * (m.count | 0));
  function needsTarget(m) { return aimRange.has(m.kind); }
  function reach(m) {
    const rule = aimRange.get(m.kind);
    return rule ? rule(m) : FREE_RANGE;
  }

  function payload(m) {
    return { burn: m.burn || 0, poison: m.poison || 0, slow: m.slow || 0, knock: m.knock || 0, mtype: m.type, mid: m.id, sid: m.megaSignature || null, bounce: m.bounce | 0, drain: m.drain || 0 };
  }

  /* Combine type effectiveness and weather for damage against an enemy. */
  function typeK(type, e) { return G.Types.mult(type, e.types) * G.Weather.mult(type); }

  /* Angle offsets of an n-shot fan of the given width. An odd fan is symmetric around the aim. An even fan has no middle
     shot, so a target straight ahead slipped between the two inner ones (1.15b: Bonemerang after evolution): it is
     shifted by half a step so one shot flies along the aim, to alternating sides from cast to cast. Count, width and
     spacing are unchanged. */
  function fan(pl, n, width) {
    if (n <= 1) return [0];
    const step = width / (n - 1), shift = n % 2 ? 0 : (pl.fanSide = -(pl.fanSide || -1)) * step / 2;
    return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step + shift);
  }

  // The Skewer now launches a visible straight spike instead of instantly
  // striking distant unrelated targets. Its existing execution upgrade remains
  // a Survivor-specific bonus; killed targets allow bounded forward overrun.
  function fireSkewer(pl,m){
    const candidates=G.EnemyMgr.queryCircle(pl.x,pl.y,m.radius).filter(e=>!e.dead&&
      !G.Moves12Combat?.control(e)&&G.World.clearShot(pl.x,pl.y,e.x,e.y));
    candidates.sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp);
    const target=candidates[0],a=target?Math.atan2(target.y-pl.y,target.x-pl.x):pl.aim;
    const speed=620,color="#d9b18a",cfg={remaining:Math.max(1,m.count|0),threshold:m.threshold,
      executeK:m.executeK,bossK:m.bossK,extraXp:!!m.extraXp};
    G.Projectiles.spawn(Object.assign({x:pl.x+Math.cos(a)*4,y:pl.y+Math.sin(a)*4,
      vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,dmg:m.dmg*pl.atk,r:5,life:m.radius/speed,
      color,pierce:0,haloSkewer:cfg,hits:new Set(),vis:G.VFX.forMove(m),ghost,owner:pl},payload(m)));
    G.FX.spark(pl.x+Math.cos(a)*pl.r,pl.y-G.LIFT+Math.sin(a)*pl.r,color,Math.cos(a),Math.sin(a),4);
  }

  function fireProjectiles(pl, m) {
    const burst = G.Moves.projectileStream(m);
    if (burst) {
      const n = Math.max(1, m.count | 0), spread = n === 1 ? 0 : (m.spread || 0) * n;
      // Keep aim at cast time; do not track or retarget during the burst.
      const f = { kind: "pulse-burst", owner: pl, m, burst, ghost, aim: pl.aim,
        offsets: fan(pl, burst.shots, spread), dmg: burst.perShot * pl.atk, t: 0, sent: 0,
        groups:m.id==="confusion"?null:Array.from({length:n},()=>logicalHitGroup((m.pierce|0)+1)) };
      pulseShot(f); fields.push(f); return;
    }
    const col = G.U.TYPE_COLOR[m.type];
    const vis = G.VFX.forMove(m);
    const n = Math.max(1, m.count | 0);
    const spread = m.spread || 0;
    const offs = fan(pl, n, spread * n);
    const mega = G.MegaGengarMove?.projectile(pl, m, { ghost }) || {};
    for (let i = 0; i < n; i++) {
      const off = offs[i];
      const ordnance=G.Moves.ordnanceProfile(m);
      const a = pl.aim + off + G.U.rand(-0.03, 0.03);
      G.Projectiles.spawn(Object.assign({
        x: pl.x + Math.cos(a) * 3, y: pl.y + Math.sin(a) * 3,
        vx: Math.cos(a) * m.speed, vy: Math.sin(a) * m.speed,
        dmg: m.dmg * pl.atk * (ordnance?.power??1), r: m.size, life: m.life,
        pierce: m.pierce | 0, color: ordnance?.color||col, haloImpact:ordnance, haloRicochet:G.Moves.specialPattern(m)?.ricochet?m.id:null, homing: m.homing || 0,
        hits: new Set(), vis, ghost, owner: pl
      }, payload(m), mega));
    }
    G.FX.spark(pl.x + Math.cos(pl.aim) * pl.r, pl.y - G.LIFT + Math.sin(pl.aim) * pl.r,
               col, Math.cos(pl.aim), Math.sin(pl.aim), 3);
  }

  function pulseShot(f) {
    const pl=f.owner,m=f.m,index=f.sent++,a=f.aim+f.offsets[index]+G.U.rand(-0.03,0.03),color=f.burst.color;
    const group=f.groups?.[Math.min(f.groups.length-1,Math.floor(index*f.groups.length/f.burst.shots))];
    G.Projectiles.spawn(Object.assign({
      x: pl.x + Math.cos(a)*3, y: pl.y + Math.sin(a)*3,
      vx: Math.cos(a)*m.speed, vy: Math.sin(a)*m.speed,
      dmg: f.dmg, r: m.size, life: f.burst.ballistic?Math.max(m.life,6):m.life, pierce: m.pierce | 0,
      color, haloBallistic:!!f.burst.ballistic, homing: 0, hits: new Set(), vis: G.VFX.forMove(m), ghost: f.ghost, owner: pl,
      haloProcScale: Math.min(1, Math.max(1, m.count | 0) / f.burst.shots),
      haloLogicalGroup:group||null,haloLogicalScale:f.burst.shots/Math.max(1,m.count|0)
    }, payload(m)));
    G.FX.spark(pl.x + Math.cos(a)*pl.r, pl.y-G.LIFT+Math.sin(a)*pl.r, color, Math.cos(a), Math.sin(a), 2);
  }

  function nova(pl, m) {
    const col = G.U.TYPE_COLOR[m.type];
    const vis = G.VFX.forMove(m);
    const n = Math.max(3, m.count | 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + G.U.rand(-0.06, 0.06);
      G.Projectiles.spawn(Object.assign({
        x: pl.x + Math.cos(a) * 3, y: pl.y + Math.sin(a) * 3,
        vx: Math.cos(a) * m.speed, vy: Math.sin(a) * m.speed,
        dmg: m.dmg * pl.atk, r: m.size, life: m.life,
        pierce: m.pierce | 0, color: col, homing: m.homing || 0,
        hits: new Set(), vis, ghost, owner: pl
      }, payload(m)));
    }
    G.FX.ring(pl.x, pl.y, pl.r, pl.r * 4, col, 0.3, 3);
  }

  function inArc(px, py, x, y, aim, half) {
    const a = Math.atan2(y - py, x - px);
    return Math.abs(((a - aim + Math.PI * 3) % 6.2832) - Math.PI) <= half;
  }

  function melee(pl, m) {
    const col = G.U.TYPE_COLOR[m.type];
    const half = Math.min(m.arc, 6.2832) / 2;
    G.FX.slash(pl.x, pl.y - G.LIFT * 0.5, pl.aim, m.radius, m.arc, col, G.VFX.forMove(m));
    if (ghost) return;

    for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, m.radius)) {
      if (!inArc(pl.x, pl.y, e.x, e.y, pl.aim, half)||!G.World.clearShot(pl.x,pl.y,e.x,e.y)) continue;
      hit(pl, e, m.dmg * pl.atk, col, e.x - pl.x, e.y - pl.y, m.knock || 0, m);
    }
    for (const p of G.World.propsInCircle(pl.x, pl.y, m.radius)) {
      if (inArc(pl.x, pl.y, p.x, p.y, pl.aim, half)&&G.World.clearShot(pl.x,pl.y,p.x,p.y,p)) G.World.damageProp(p, m.dmg * pl.atk, col);
    }
  }

  function fireBeam(pl,m){
    // Sentinel and Focus are sustained beams; the precision Beam Rifle and
    // Railgun remain distinct single release events. Existing cast budget is
    // divided over a compact tracked interval, not multiplied.
    const profile=G.Moves.beamStream(m);
    if(!profile){beam(pl,m);return;}
    const n=profile.shots,interval=profile.interval;
    const f={kind:"beam-stream",owner:pl,m:{...m,dmg:m.dmg/n},ghost,
      aim:pl.aim,burst:{shots:n,interval},t:0,sent:1,logicalGroup:logicalHitGroup(Infinity)};
    beam(pl,f.m,f.aim,f.ghost,1/n,true,f.logicalGroup,n);fields.push(f);
  }

  function beam(pl, m, aim=pl.aim, visualGhost=ghost, procScale=1, kick=true,logicalGroup=null,logicalScale=1) {
    const col = G.U.TYPE_COLOR[m.type];
    const w = m.width;
    const ca = Math.cos(aim), sa = Math.sin(aim);

    // Solid cover clips both the displayed beam and its damage.
    const obstruction=G.World.traceSolid(pl.x,pl.y,pl.x+ca*m.radius,pl.y+sa*m.radius,w/2);
    const len=obstruction?m.radius*obstruction.t:m.radius;
    G.FX.beam(pl.x, pl.y - G.LIFT, aim, len, w, col, G.VFX.forMove(m));
    if (visualGhost) return;
    if(kick)G.Camera.kick(0.08);

    const mx = pl.x + ca * len / 2, my = pl.y + sa * len / 2;
    const onBeam = (x, y, r) => {
      const px = x - pl.x, py = y - pl.y;
      const along = px * ca + py * sa;
      if (along < -r || along > len + r) return false;
      return Math.abs(-px * sa + py * ca) <= w / 2 + r;
    };
    for (const e of G.EnemyMgr.queryCircle(mx, my, len / 2 + w)) {
      if (onBeam(e.x, e.y, e.r)&&G.World.clearShot(pl.x,pl.y,e.x,e.y)) hit(pl, e, m.dmg * pl.atk, col, ca, sa, 0, m,{procScale,logicalGroup,logicalScale});
    }
    for (const p of G.World.propsInCircle(mx, my, len / 2 + w)) {
      if (onBeam(p.x, p.y, p.r)&&G.World.clearShot(pl.x,pl.y,p.x,p.y,p)) G.World.damageProp(p, m.dmg * pl.atk, col);
    }
  }

  function aura(pl, m) {
    const col = G.U.TYPE_COLOR[m.type];
    G.FX.ring(pl.x, pl.y, m.radius * 0.5, m.radius, col, 0.28, 2);
    const vis = G.VFX.forMove(m);
    if (vis.aura) {
      for (let i = 0; i < 5; i++) {
        const a = G.U.fxRandom() * 6.2832, r = m.radius * G.U.fxRand(0.45, 1);
        const x = pl.x + Math.cos(a) * r, y = pl.y + Math.sin(a) * r * 0.8 - G.LIFT * 0.5;
        // Grass Knot pulls inward; poison and shadows rise; other effects rotate.
        const v = vis.inward ? [-Math.cos(a) * r * 2.2, -Math.sin(a) * r * 1.8]
                : vis.rise ? [G.U.fxRand(-10, 10), -55]
                : [-Math.sin(a) * 70, Math.cos(a) * 55];
        G.FX.sp(vis.aura, vis.pal, x, y, { vx: v[0], vy: v[1], life: 0.42,
          spin: G.VFX.spins(vis.aura) ? G.U.fxRand(-6, 6) : 0 });
      }
    }
    if (ghost) return;
    let healed = 0;
    for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, m.radius)) {
      if(!G.World.clearShot(pl.x,pl.y,e.x,e.y))continue;
      hit(pl, e, m.dmg * pl.atk, col, e.x - pl.x, e.y - pl.y, 0, m);
      if (m.drain) healed += m.drain;
    }
    for (const p of G.World.propsInCircle(pl.x, pl.y, m.radius)) if(G.World.clearShot(pl.x,pl.y,p.x,p.y,p))G.World.damageProp(p, m.dmg * pl.atk, col);
    if (healed > 0) pl.heal(Math.min(healed, 6));
  }

  function buff(pl, m) {
    pl.addBuff(m.stat, m.amount, m.dur, m.stacks | 0);
    if(m.id==='swords-dance' && !m.megaSignature){
      // Replace this presentation only, maintaining the six previous RNG draws
      // even if an arrow pulse is throttled or attack opacity hides it.
      for(let i=0;i<3;i++){G.U.fxRand(-pl.r*1.4,pl.r*1.4);G.U.fxRand(0,pl.bodyH*.8);}
      G.FX.damageBoost(pl);return;
    }
    const col = G.U.TYPE_COLOR[m.type];
    G.FX.ring(pl.x, pl.y, pl.r * 2.4, pl.r * 1.1, col, 0.35, 2.5);
    const vis = G.VFX.forMove(m);
    for (let i = 0; i < 3; i++) {
      G.FX.sp(vis.buff || 'arrow', vis.pal, pl.x + G.U.fxRand(-pl.r * 1.4, pl.r * 1.4),
              pl.y - G.U.fxRand(0, pl.bodyH * 0.8), { vy: -70, life: 0.6 });
    }
  }

  // Additional move families.

  /* Boomerang travels outward, pauses and returns, hitting on both legs. */
  function boomerang(pl, m) {
    const col = G.U.TYPE_COLOR[m.type], vis = G.VFX.forMove(m);
    const n = Math.max(1, m.count | 0), spread = m.spread || 0.5;
    const out = m.radius / m.speed;                       // Outbound duration in seconds.
    const offs = fan(pl, n, spread * Math.min(n, 3));
    for (let i = 0; i < n; i++) {
      const a = pl.aim + offs[i];
      G.Projectiles.spawn(Object.assign({
        x: pl.x, y: pl.y, vx: Math.cos(a) * m.speed, vy: Math.sin(a) * m.speed,
        dmg: m.dmg * pl.atk, r: m.size, life: out * 4 + 1.5, pierce: 999, color: col,
        hits: new Set(), vis, ghost, owner: pl, boom: out, bsp: m.speed * 1.1
      }, payload(m)));
    }
  }

  /* Chain jumps to nearby targets with diminishing damage on each jump. */
  function chain(pl, m) {
    const col = G.U.TYPE_COLOR[m.type], vis = G.VFX.forMove(m);
    const tg = pl.target;
    let cur = tg && !tg.dead && tg.hurt && G.U.dist(pl.x, pl.y, tg.x, tg.y) <= reach(m) ? tg : G.Projectiles.nearest(G.EnemyMgr.all(), pl.x, pl.y, reach(m));
    if (!cur) return;
    let fx = pl.x, fy = pl.y - G.LIFT, k = 1;
    const done = new Set();
    const n = Math.max(1, m.count | 0);
    if(cur&&!G.World.clearShot(pl.x,pl.y,cur.x,cur.y)){
      cur=G.EnemyMgr.queryCircle(pl.x,pl.y,reach(m)).filter(e=>!e.dead&&G.World.clearShot(pl.x,pl.y,e.x,e.y)).sort((a,b)=>G.U.dist2(pl.x,pl.y,a.x,a.y)-G.U.dist2(pl.x,pl.y,b.x,b.y))[0];
    }
    for (let i = 0; i < n && cur; i++) {
      done.add(cur.id);
      const tx = cur.x, ty = cur.y - cur.bodyH * 0.5;
      G.FX.beam(fx, fy, Math.atan2(ty - fy, tx - fx), Math.hypot(tx - fx, ty - fy), 10, col, vis);
      if (!ghost) {
        // Hex gains damage against targets already suffering a status.
        const hex = m.hex && (cur.burn > 0 || cur.poison > 0 || cur.slow > 0) ? m.hex : 1;
        const damage=m.dmg*pl.atk*k*hex,pattern=G.Moves.specialPattern(m);
        if(pattern?.delay){
          const logicalGroup=logicalHitGroup(1);
          hit(pl,cur,damage*pattern.immediate,col,tx-fx,ty-fy,0,m,
            {procScale:pattern.immediate,logicalGroup,logicalScale:1/pattern.immediate});
          if(!cur.dead)fields.push({kind:"calcine-charge",owner:pl,enemy:cur,m,vis,col,x:cur.x,y:cur.y,
            dmg:damage*pattern.delayed,t:0,delay:pattern.delay,procScale:pattern.delayed,logicalGroup,ghost:false});
        }else hit(pl,cur,damage,col,tx-fx,ty-fy,0,m);
      }
      k *= 0.85;
      fx = tx; fy = ty;
      let best = null, bd = m.radius * m.radius;
      for (const e of G.EnemyMgr.queryCircle(cur.x, cur.y, m.radius)) {
        if (done.has(e.id)||!G.World.clearShot(cur.x,cur.y,e.x,e.y)) continue;
        const d = G.U.dist2(cur.x, cur.y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      cur = best;
    }
    if (!ghost) G.Camera.kick(0.05);
  }

  /* Mines remain on the ground until an enemy triggers them. */
  function mines(pl, m) {
    const col = G.U.TYPE_COLOR[m.type], vis = G.VFX.forMove(m);
    const n = Math.max(1, m.count | 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, d = n === 1 ? 0 : G.U.rand(18, 46);
      fields.push({ kind: 'mine', owner: pl, ghost, m, col, vis, x: pl.x + Math.cos(a) * d, y: pl.y + Math.sin(a) * d * 0.8,
                    t: 0, arm: 0.35, life: m.dur || 7, r: m.radius, dmg: m.dmg * pl.atk });
    }
    // Bound per-player field counts by removing the oldest entries.
    const mine = fields.filter(f => f.kind === 'mine' && f.owner === pl);
    for (const f of mine.slice(0, Math.max(0, mine.length - (4 + n * 2)))) f.gone = true;
  }

  /* Meteors fall near enemies with a ground-shadow warning. */
  function meteors(pl, m) {
    const col = G.U.TYPE_COLOR[m.type], vis = G.VFX.forMove(m);
    const n = Math.max(1, m.count | 0);
    const near = G.EnemyMgr.queryCircle(pl.x, pl.y, reach(m)).filter(e => !e.dead);
    G.U.shuffle ? G.U.shuffle(near) : near.sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) {
      const e = near[i];
      const x = e ? e.x + G.U.rand(-8, 8) : pl.x + G.U.rand(-140, 140);
      const y = e ? e.y + G.U.rand(-6, 6) : pl.y + G.U.rand(-110, 110);
      fields.push({ kind: 'meteor', owner: pl, ghost, m, col, vis, x, y, t: -i * 0.09, fall: 0.5, r: m.radius, dmg: m.dmg * pl.atk });
    }
  }

  /* A turret fires automatically from a fixed ground position for a limited duration. */
  function turret(pl, m) {
    const col = G.U.TYPE_COLOR[m.type], vis = G.VFX.forMove(m);
    const a = pl.aim + Math.PI + G.U.rand(-0.6, 0.6);
    const tx=pl.x+Math.cos(a)*26,ty=pl.y+Math.sin(a)*20;
    const stop=G.World.traceSolid(pl.x,pl.y,tx,ty,12);
    const x=stop?stop.x:tx,y=stop?stop.y:ty;
    fields.push({ kind: 'turret', owner: pl, ghost, m, col, vis, x, y,
                  t: 0, life: m.dur || 6, shotT: 0.3, dmg: m.dmg * pl.atk, visualAim: pl.aim });
    const mine = fields.filter(f => f.kind === 'turret' && f.owner === pl && !f.gone);
    for (const f of mine.slice(0, Math.max(0, mine.length - Math.max(1, m.count | 0)))) f.gone = true;
    G.FX.ring(pl.x, pl.y, 4, 30, col, 0.3, 2);
  }

  /* Dash toward a target and strike along the route. */
  function dash(pl, m) {
    const col = G.U.TYPE_COLOR[m.type], vis = G.VFX.forMove(m);
    const ca = Math.cos(pl.aim), sa = Math.sin(pl.aim);
    const sx = pl.x, sy = pl.y;
    let len = 0;
    for (let d = 8; d <= m.radius; d += 8) {
      if (!G.World.isFree(sx + ca * d, sy + sa * d, pl.r * 0.8, true)||G.World.traceSolid(sx,sy,sx+ca*d,sy+sa*d,pl.r*.8)) break;
      len = d;
    }
    // Repeat impact artwork along the dash path.
    for (let d = 0; d <= len; d += 22) G.FX.sp(vis.proj || 'streak', vis.pal, sx + ca * d, sy + sa * d - G.LIFT * 0.6, { life: 0.22, angle: pl.aim });
    G.FX.slash(sx + ca * len, sy + sa * len - G.LIFT * 0.5, pl.aim, 34, 2.2, col, vis);
    if (ghost) return;
    pl.x = sx + ca * len; pl.y = sy + sa * len;
    G.World.collide(pl);
    pl.invuln = Math.max(pl.invuln || 0, 0.3);
    const w = m.width || 34;
    const mx = sx + ca * len / 2, my = sy + sa * len / 2;
    for (const e of G.EnemyMgr.queryCircle(mx, my, len / 2 + w)) {
      if (segDist2(sx, sy, pl.x, pl.y, e.x, e.y) <= (w / 2 + e.r) ** 2&&G.World.clearShot(sx,sy,e.x,e.y)) hit(pl, e, m.dmg * pl.atk, col, ca, sa, m.knock || 0, m);
    }
    for (const p of G.World.propsInCircle(mx, my, len / 2 + w)) {
      if (segDist2(sx, sy, pl.x, pl.y, p.x, p.y) <= (w / 2 + p.r) ** 2&&G.World.clearShot(sx,sy,p.x,p.y,p)) G.World.damageProp(p, m.dmg * pl.atk, col);
    }
    G.Camera.kick(0.12);
  }

  /* Leave damaging puddles along the player's movement trail. */
  function trailPatch(pl, m) {
    const col = G.U.TYPE_COLOR[m.type], vis = G.VFX.forMove(m);
    // A stationary player does not continuously stack a puddle on the same spot.
    const last = pl.lastPatch;
    if (last && G.U.dist2(last.x, last.y, pl.x, pl.y) < (m.radius * 0.9) ** 2 && last.t < 1) return;
    const f = { kind: 'patch', owner: pl, ghost, m, col, vis, x: pl.x, y: pl.y, t: 0, life: m.dur || 3, r: m.radius,
                tick: 0, dmg: m.dmg * pl.atk };
    fields.push(f);
    pl.lastPatch = f;
    const mine = fields.filter(o => o.kind === 'patch' && o.owner === pl && !o.gone);
    for (const o of mine.slice(0, Math.max(0, mine.length - 18))) o.gone = true;
  }

  /* Short cone of fast, limited-range projectiles. */
  // One native visual field per sweep. Raster lobes never create extra
  // game damage; each timed sample retains the existing projectile collision,
  // hit-set and passive path. The fixed facing is captured exactly once.
  function flameCast(pl,m){
    const solo=G.MegaPassives?.FLAG===true?G.MegaPassives.modifiers?.(pl)?.cdMul??1:1;
    const sweep=G.Moves.flameSweep(m,(pl.cdMul||1)*solo);
    const f={kind:'flame-sweep',owner:pl,m:{...m},ghost,x:pl.x,y:pl.y,aim:pl.aim,attack:pl.atk,t:0,
      life:sweep.duration+.42,sweep,sent:0,col:G.U.TYPE_COLOR[m.type],vis:G.VFX.forMove(m)};
    fields.push(f);
    if(!f.ghost)flamePacket(f);
  }
  function flamePacket(f){
    const time=f.sent*f.sweep.duration/f.sweep.packets;
    const a=G.Moves.flameSweepAngle(f.aim,time),pl=f.owner,m=f.m;
    const weight=f.sent===f.sweep.packets-1?f.sweep.lastWeight:1;
    f.sent++;
    // Samples follow the same authored front arc. Keep the former game
    // reach, burn, pierce and status semantics; the art is a separate sheet.
    const life=.35,sp=f.sweep.reach/life;
    G.Projectiles.spawn(Object.assign({x:pl.x+Math.cos(a)*4,y:pl.y+Math.sin(a)*4,
      vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,dmg:m.dmg*weight*f.attack,
      r:m.size,life,pierce:m.pierce|0,color:f.col,hits:new Set(),vis:f.vis,
      haloFlameSample:true,haloFlameOwnerX:pl.x,haloFlameOwnerY:pl.y,haloProcScale:weight,owner:pl,ghost:false},payload(m)));
  }
  function cone(pl, m) {
    if(m.id==='flamethrower'&&!m.megaSignature){flameCast(pl,m);return;}
    if(m.id==="dragon-breath"&&!m.megaSignature){
      const {count,rounds,ordnance}=G.Moves.fuelRodCast(m);
      const offsets=fan(pl,rounds,Math.min(.33,(m.arc||.9)*.25));
      const vis=G.VFX.forMove(m);
      for(const off of offsets){
        const a=pl.aim+off;
        G.Projectiles.spawn(Object.assign({x:pl.x+Math.cos(a)*4,y:pl.y+Math.sin(a)*4,
          vx:Math.cos(a)*m.speed,vy:Math.sin(a)*m.speed,dmg:m.dmg*count*ordnance.power*pl.atk/rounds,
          r:m.size,life:m.life,pierce:0,color:ordnance.color,haloImpact:ordnance,hits:new Set(),
          vis,ghost,owner:pl},payload(m)));
      }
      G.FX.spark(pl.x+Math.cos(pl.aim)*pl.r,pl.y-G.LIFT+Math.sin(pl.aim)*pl.r,
        ordnance.color,Math.cos(pl.aim),Math.sin(pl.aim),4);return;
    }
    const col = G.U.TYPE_COLOR[m.type], vis = G.VFX.forMove(m);
    const n = Math.max(2, m.count | 0), arc = m.arc || 0.9, offs = fan(pl, n, arc);
    for (let i = 0; i < n; i++) {
      const a = pl.aim + offs[i] + G.U.rand(-0.05, 0.05);
      const sp = m.speed * G.U.rand(0.85, 1.1);
      G.Projectiles.spawn(Object.assign({
        x: pl.x + Math.cos(a) * 4, y: pl.y + Math.sin(a) * 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        dmg: m.dmg * pl.atk, r: m.size, life: m.life * G.U.rand(0.85, 1.05), pierce: m.pierce | 0, color: col,
        hits: new Set(), vis, ghost, owner: pl
      }, payload(m)));
    }
    G.FX.spark(pl.x + Math.cos(pl.aim) * pl.r, pl.y - G.LIFT + Math.sin(pl.aim) * pl.r, col, Math.cos(pl.aim), Math.sin(pl.aim), 5);
  }

  function spotFor(owner, move) {
    const range = reach(move);
    const target = owner.target;
    const available = target && target.hurt && !target.dead;
    return available && G.U.dist(owner.x, owner.y, target.x, target.y) <= range
      ? target
      : G.Projectiles.nearest(G.EnemyMgr.all(), owner.x, owner.y, range);
  }

  function castAreaMove(owner, move) {
    const { kind, radius } = move;
    const visual = G.VFX.forMove(move);
    const color = G.U.TYPE_COLOR[move.type];
    const fx = { owner, m: move, kind, ghost, col: color, vis: visual, x: owner.x, y: owner.y, t: 0 };
    const damage = move.dmg * owner.atk;
    switch (kind) {
      case 'stun': {
        const target = spotFor(owner, move);
        if (target) fields.push({ ...fx, kind: 'stunzone', x: target.x, y: target.y, delay: 0.45, r: radius, dmg: damage, pulses:G.Moves.specialPattern(move)?.pulses||1,pulseInterval:G.Moves.specialPattern(move)?.interval||0,sent:0 });
        return;
      }
      case 'vortex': {
        const target = spotFor(owner, move);
        fx.x = target ? target.x : owner.x + 120 * Math.cos(owner.aim);
        fx.y = target ? target.y : owner.y + 100 * Math.sin(owner.aim);
        fields.push({ ...fx, life: move.dur || 2.6, pull: move.pull || 140, dmg: damage, tick: 0.15, r: radius });
        G.FX.ring(fx.x, fx.y, radius, 6, color, 0.4, 3);
        let active = 0;
        for (let index = fields.length - 1; index >= 0; index--) {
          const other = fields[index];
          if (other.kind === kind && other.owner === owner && !other.gone && ++active > 2) other.gone = true;
        }
        return;
      }
      case 'charge':
        fx.at = move.charge || 0.75;
        fields.push(fx);
        G.FX.ring(owner.x, owner.y - G.LIFT * 0.5, owner.r * 3.2, owner.r * 0.8, color, fx.at, 2);
        return;
      case 'shove':
        G.FX.ring(owner.x, owner.y, owner.r, radius, color, 0.35, 4);
        for (let ray = 0; ray < 8; ray++) {
          const angle = ray / 8 * 6.2832;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          G.FX.sp(visual.proj, visual.pal, owner.x + dx * owner.r, owner.y + dy * owner.r * 0.8 - G.LIFT * 0.5,
            { angle, vx: dx * radius * 3, vy: dy * radius * 2.4, life: 0.3 });
        }
        if (!ghost) {
          G.Camera.kick(0.1);
          strikeArea(fx, radius, damage, move.knock || 300);
        }
        return;
      default:
        fx.next = 0;
        fx.n = Math.max(1, move.count | 0);
        if (kind === 'spin') fx.a = owner.aim;
        else Object.assign(fx, { ca: Math.cos(owner.aim), sa: Math.sin(owner.aim), i: 0, dmg: damage });
        fields.push(fx);
        if (kind === 'quake' && !ghost) G.Camera.kick(0.1);
    }
  }

  function strikeArea(field, radius, damage, push, stun = false,procScale=1,logicalGroup=null,logicalScale=1) {
    for (const enemy of G.EnemyMgr.queryCircle(field.x, field.y, radius)) {
      if(!G.World.clearShot(field.x,field.y,enemy.x,enemy.y))continue;
      hit(field.owner, enemy, damage, field.col, enemy.x - field.x, enemy.y - field.y, push, field.m,{procScale,logicalGroup,logicalScale});
      if (stun && !enemy.dead) {
        const duration = field.m.stun || 1;
        enemy.applyStun(enemy.boss || enemy.judge ? duration * 0.35 : duration);
      }
    }
    for (const prop of G.World.propsInCircle(field.x, field.y, radius)) if(G.World.clearShot(field.x,field.y,prop.x,prop.y,prop))G.World.damageProp(prop, damage, field.col);
  }

  function redirectShot(shot, origin) {
    if (!(shot.bounce > 0)) return false;
    let nearest;
    let limit = 48400;
    for (const enemy of G.EnemyMgr.queryCircle(origin.x, origin.y, 220)) {
      if (!enemy.dead && !shot.hits.has(enemy.id)&&G.World.clearShot(origin.x,origin.y,enemy.x,enemy.y)) {
        const distance = G.U.dist2(origin.x, origin.y, enemy.x, enemy.y);
        if (distance < limit) {
          limit = distance;
          nearest = enemy;
        }
      }
    }
    if (!nearest) return false;
    const speed = Math.hypot(shot.vx, shot.vy) || 300;
    const [dx, dy] = G.U.norm(nearest.x - origin.x, nearest.y - origin.y);
    Object.assign(shot, { x: origin.x, y: origin.y, vx: dx * speed, vy: dy * speed,
      t: Math.max(0, shot.t - 0.5), bounce: shot.bounce - 1 });
    if (G.U.fxRandom() < 0.6) G.FX.spark(origin.x, origin.y - G.LIFT, shot.color, dx, dy, 3);
    return true;
  }

  function surfaceRicochet(p,sx,sy,solid){
    if(!p.haloRicochet||!(p.bounce>0)||solid.block!=="wall")return false;
    const speed=Math.hypot(p.vx,p.vy);if(!(speed>0))return false;
    const dx=p.vx/speed,dy=p.vy/speed;
    const x=solid.x-dx*3,y=solid.y-dy*3;
    if(!G.World.isFree(x,y,p.r))return false;
    let vx=-p.vx,vy=-p.vy;
    // Determine the free axis using the existing exact solid trace, not a new collision model.
    const blockX=G.World.traceSolid(x,y,x+dx*8,y,p.r),
          blockY=G.World.traceSolid(x,y,x,y+dy*8,p.r);
    if(blockX&&!blockY){vx=-p.vx;vy=p.vy;}
    else if(blockY&&!blockX){vx=p.vx;vy=-p.vy;}
    if(p.haloRicochet==="signal-beam"){
      const next=G.EnemyMgr.queryCircle(x,y,220).filter(e=>!e.dead&&!p.hits.has(e.id)&&G.World.clearShot(x,y,e.x,e.y))
        .sort((a,b)=>G.U.dist2(x,y,a.x,a.y)-G.U.dist2(x,y,b.x,b.y))[0];
      if(next){const [nx,ny]=G.U.norm(next.x-x,next.y-y);vx=nx*speed;vy=ny*speed;}
    }
    Object.assign(p,{x,y,vx,vy,bounce:p.bounce-1,t:Math.max(0,p.t-.25)});
    G.FX.spark(x,y-G.LIFT,p.color,vx/speed,vy/speed,4);return true;
  }

  function ricochetImpact(p,primary,owner){
    if(!p.haloRicochet||p.haloRicochet==="signal-beam")return;
    const ravager=p.haloRicochet==="mirror-shot",pattern=G.Moves.specialPattern?.({id:p.haloRicochet}),r=pattern?.splashRadius??(ravager?22:28),share=pattern?.splashShare??.08,color=ravager?"#ff7557":"#ffd37a";
    G.FX.burst(primary.x,primary.y-G.LIFT,color,ravager?10:8,100);
    G.FX.sp(p.vis.proj,p.vis.pal,primary.x,primary.y-G.LIFT,{life:.23,scale:1.6});
    if(p.ghost||owner.dead)return;
    const others=G.EnemyMgr.queryCircle(primary.x,primary.y,r).filter(e=>e!==primary&&!e.dead&&
      !G.Moves12Combat?.control(e)&&G.World.clearShot(primary.x,primary.y,e.x,e.y));
    if(others.length){
      const m={...G.Moves.BY_ID[p.mid],...p,id:p.mid,type:p.mtype};
      for(const e of others)hit(owner,e,p.dmg*share/others.length,color,e.x-primary.x,e.y-primary.y,0,m,{procScale:.08});
    }
  }

  const areaUpdates = {
    stunzone(field) {
      const pulses=field.pulses||1,sent=field.sent||0;
      if(field.t<field.delay+sent*(field.pulseInterval||0))return false;
      const {x,y,r,col}=field;
      if(pulses>1){
        G.FX.sp(field.vis.proj,field.vis.pal,x,y-6,{life:.2,scale:1.1});
        G.FX.burst(x,y-6,"#72dcff",7,110);
      }else{
        G.FX.ring(x,y,4,r,col,.35,4);
        G.FX.burst(x,y-6,col,12,160);
      }
      if(G.Camera.sees(x,y,40))G.Audio.sfx("break");
      if(pulses>1&&!field.logicalGroup)field.logicalGroup=logicalHitGroup(Infinity);
      if(!field.ghost)strikeArea(field,r,field.dmg/pulses,0,sent===0,1/pulses,field.logicalGroup,pulses);
      field.sent=sent+1;return field.sent>=pulses;
    },
    "calcine-charge"(field){
      const e=field.enemy;
      if(!e||e.dead)return true;
      field.x=e.x;field.y=e.y;
      if(field.t<field.delay)return false;
      G.FX.sp("halo-attack-calcine-arc","halo_attack_calcine-arc",e.x,e.y-G.LIFT,{life:.22,scale:1.3});
      G.FX.burst(e.x,e.y-G.LIFT,"#ffa5ec",6,90);
      if(!field.ghost&&!field.owner.dead)hit(field.owner,e,field.dmg,field.col,e.x-field.owner.x,e.y-field.owner.y,0,field.m,{procScale:field.procScale,logicalGroup:field.logicalGroup,logicalScale:1/field.procScale});
      return true;
    },

    charge(field, dt) {
      const { owner, vis } = field;
      field.x = owner.x;
      field.y = owner.y;
      if (G.U.fxRandom() < dt * 30 && G.Camera.sees(owner.x, owner.y, 40)) {
        const angle = G.U.fxRandom() * 6.2832;
        const distance = G.U.fxRand(30, 60);
        const dx = Math.cos(angle) * distance, dy = Math.sin(angle) * distance;
        G.FX.sp(vis.proj, vis.pal, owner.x + dx, owner.y + dy * 0.8 - G.LIFT,
          { vx: -dx * 3, vy: -dy * 2.4, life: 0.3 });
      }
      if (field.t < field.at) return false;
      const previousGhost = ghost;
      ghost = field.ghost;
      try { beam(owner, field.m); } finally { ghost = previousGhost; }
      if (!field.ghost) G.Camera.kick(0.25);
      return true;
    },

    spin(field, dt) {
      field.next -= dt;
      if (field.next > 0) return false;
      const { owner, m } = field;
      G.FX.slash(owner.x, owner.y - G.LIFT * 0.5, field.a, m.radius, 3.6, field.col, field.vis);
      if (!field.ghost) strikeArea({ ...field, x: owner.x, y: owner.y }, m.radius, m.dmg * owner.atk, 40);
      field.a += 2.2;
      field.next = 0.13;
      return --field.n <= 0;
    },

    quake(field, dt) {
      field.next -= dt;
      while (field.i < field.n && field.next <= 0) {
        field.next += 0.07;
        field.i++;
        const x = field.x + field.ca * field.i * QUAKE_GAP;
        const y = field.y + field.sa * field.i * QUAKE_GAP;
        if (G.World.isWall(x, y)) return true;
        const { radius } = field.m;
        if (G.Camera.sees(x, y, 40)) {
          G.FX.ring(x, y, 4, radius, field.col, 0.3, 3);
          G.FX.burst(x, y - 4, field.col, 6, 120);
          for (let chip = 0; chip < 2; chip++) {
            const spawnX = x + G.U.fxRand(-radius, radius) * 0.5;
            const vy = -G.U.fxRand(50, 90);
            G.FX.sp(field.vis.proj, field.vis.pal, spawnX, y - 4, { vy, vx: G.U.fxRand(-30, 30), life: 0.35 });
          }
        }
        blast({ ...field, x, y }, radius);
      }
      return field.i === field.n;
    },

    vortex(field, dt) {
      const { x, y, r, vis } = field;
      if (!field.ghost) {
        for (const enemy of G.EnemyMgr.queryCircle(x, y, r * 1.4)) {
          if (enemy.dead || enemy.remote||!G.World.clearShot(x,y,enemy.x,enemy.y)) continue;
          const ox = enemy.x, oy = enemy.y;
          const dx = x - ox, dy = y - oy, distance = Math.hypot(dx, dy);
          if (distance < 4) continue;
          const step = Math.min(distance, field.pull * dt * (enemy.boss || enemy.judge ? 0.25 : 1));
          G.World.moveCircle(enemy,dx/distance*step,dy/distance*step);
          G.Moves12Bridge?.constrain(enemy, ox, oy);
        }
      }
      field.tick -= dt;
      if (field.tick <= 0) {
        field.tick = 0.4;
        blast(field, r);
      }
      if (G.U.fxRandom() < dt * 16 && G.Camera.sees(x, y, 40)) {
        const angle = G.U.fxRandom() * 6.2832;
        const offset = r * G.U.fxRand(0.5, 1);
        const dx = Math.cos(angle), dy = Math.sin(angle);
        G.FX.sp(vis.proj, vis.pal, x + dx * offset, y + dy * offset * 0.6 - 4,
          { vx: -dy * 110 - dx * 60, vy: dx * 66 - dy * 36, life: 0.45, spin: G.VFX.spins(vis.proj) ? 8 : 0 });
      }
      return false;
    }
  };



  /* Apply a field's damage to everything inside its circle. */
  function blast(f, r, k = 1) {
    if (f.ghost) return;
    const pl = f.owner, m = f.m;
    for (const e of G.EnemyMgr.queryCircle(f.x, f.y, r)) if(G.World.clearShot(f.x,f.y,e.x,e.y))hit(pl, e, f.dmg * k, f.col, e.x - f.x, e.y - f.y, m.knock || 0, m);
    for (const p of G.World.propsInCircle(f.x, f.y, r)) if(G.World.clearShot(f.x,f.y,p.x,p.y,p))G.World.damageProp(p, f.dmg * k, f.col);
  }

  function updateFields(dt) {
    G.MegaSignatureFX?.update(dt);
    G.MegaMoon282?.update(dt);
    G.MegaGameplay?.update(dt);
    G.MegaMist380?.update(dt);
    G.MegaAuraSphere448?.update(dt);
    G.MegaPsychoCut475?.update(dt);
    G.MegaJewel719?.update(dt);
    G.MegaLuster381?.update(dt);
    G.MegaBlizzard362?.update(dt);
    G.MegaPsychic65?.update(dt);
    G.MegaShell80?.update(dt);
    G.MegaCrunch248?.update(dt);
    G.Moves12Bridge?.update(dt);
    for (let i = fields.length - 1; i >= 0; i--) {
      const f = fields[i];
      G.FX.withAlly(!!f.owner && f.owner !== G.Game.player, () => {
      f.t += dt;
      if (f.gone || !f.owner || (f.life && f.t >= f.life && f.kind !== 'mine')) { fields.splice(i, 1); return; }
      if(f.kind==='flame-sweep'){
        if(f.owner.dead){fields.splice(i,1);return;}
        f.x=f.owner.x;f.y=f.owner.y;
        if(!f.ghost)while(f.sent<f.sweep.packets&&f.t+1e-9>=f.sent*f.sweep.duration/f.sweep.packets)flamePacket(f);
        return;
      }
      if (f.kind === 'pulse-burst') {
        if (f.owner.dead) { fields.splice(i,1); return; }
        while (f.sent < f.burst.shots && f.t + 1e-9 >= f.sent * f.burst.interval) pulseShot(f);
        if (f.sent >= f.burst.shots) fields.splice(i,1);
        return;
      }
      if(f.kind==="beam-stream"){
        if(f.owner.dead){fields.splice(i,1);return;}
        while(f.sent<f.burst.shots&&f.t+1e-9>=f.sent*f.burst.interval){
          f.sent++;beam(f.owner,f.m,f.aim,f.ghost,1/f.burst.shots,false,f.logicalGroup,f.burst.shots);
        }
        if(f.sent>=f.burst.shots)fields.splice(i,1);
        return;
      }
      if (Object.hasOwn(areaUpdates, f.kind)) {
        if (f.owner.dead || areaUpdates[f.kind](f, dt)) fields.splice(i, 1);
        return;
      }
      if (f.kind === 'mine') {
        const armed = f.t >= f.arm;
        const trig = armed && G.EnemyMgr.queryCircle(f.x, f.y, 14).length > 0;
        if (trig || f.t >= f.life) {
          if (['grenade','rocket'].includes(f.vis?.haloFamily)) G.FX.explosion(f.x,f.y,4,f.r,0.3,4,10,150);
          else { G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.3, 4); G.FX.burst(f.x, f.y - 6, f.col, 10, 150); }
          if (G.Camera.sees(f.x, f.y, 40)) G.Audio.sfx('break');
          blast(f, f.r, trig ? 1 : 0.5);
          fields.splice(i, 1);
        }
      } else if (f.kind === 'meteor') {
        if (f.t >= f.fall) {
          if (['grenade','rocket'].includes(f.vis?.haloFamily)) G.FX.explosion(f.x,f.y,4,f.r,0.35,4,12,170);
          else { G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.35, 4); G.FX.burst(f.x, f.y - 6, f.col, 12, 170); }
          if (G.Camera.sees(f.x, f.y, 40)) { G.Audio.sfx('break'); G.Camera.kick(0.12); }
          blast(f, f.r);
          fields.splice(i, 1);
        }
      } else if (f.kind === 'turret') {
        f.shotT -= dt;
        if (f.shotT <= 0) {
          const m = f.m;
          const tg = G.Projectiles.nearest(G.EnemyMgr.all(), f.x, f.y, m.range || 300);
          f.shotT = tg ? m.rate || 0.6 : 0.15;
          if (tg) {
            const a = Math.atan2(tg.y - f.y, tg.x - f.x);
            f.visualAim = a; // visual only: point the placed turret toward the actual shot
            G.Projectiles.spawn(Object.assign({
              x: f.x, y: f.y, vx: Math.cos(a) * (m.speed || 300), vy: Math.sin(a) * (m.speed || 300),
              dmg: f.dmg, r: m.size || 6, life: 1.4, pierce: m.pierce | 0, color: f.col,
              hits: new Set(), vis: f.vis, ghost: f.ghost, owner: f.owner
            }, payload(m)));
            f.kick = 0.12;
          }
        }
        if (f.kick > 0) f.kick -= dt;
      } else if (f.kind === 'patch') {
        f.tick -= dt;
        if (f.tick <= 0) { f.tick = 0.5; blast(f, f.r); }
        if (f.vis.aura && G.U.fxRandom() < dt * 3 && G.Camera.sees(f.x, f.y, 20)) {
          const x=f.x+G.U.fxRand(-f.r,f.r)*0.6;
          // Ravager has its own amber flecks. Keep the legacy RNG draws (including
          // old shared-RNG flags) but omit only its former green aura sprite.
          if(f.m?.id !== 'flame-wheel') G.FX.sp(f.vis.aura,f.vis.pal,x,f.y-4,{vy:-40,life:0.4});
        }
      }
      });
    }
  }

  /* Ravager Burn Trail — approved F4 Scorched Carpet. Cached 8 × 3 low pixel flame
     sprites, layered in footprint order; the native patch's timer and radius are read-only. */
  const scorchedPalette = ['#411617','#963922','#ee5b16','#ffad37','#ffe7a1'];
  const scorchedSprites = new Map();
  const scorchedHash = (a,b,c) => {
    const k=Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453;
    return k-Math.floor(k);
  };
  function scorchedPoly(ctx, pts, color) {
    ctx.fillStyle=color; ctx.beginPath();
    pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath(); ctx.fill();
  }
  function scorchedSprite(frame,variant) {
    const key=frame*3+variant;
    if(scorchedSprites.has(key)) return scorchedSprites.get(key);
    const p=scorchedPalette,H=scorchedHash,cv=document.createElement('canvas');
    cv.width=24;cv.height=32;
    const c=cv.getContext('2d');c.imageSmoothingEnabled=false;
    const lean=Math.round(Math.sin(frame*Math.PI/4+variant*2)*2);
    const tip=5+Math.round(4*H(frame,variant,5)),side=3+Math.floor(H(frame,variant,2)*4);
    const outer=[[2,30],[1,25],[4,21],[2,16],[6,18],[7,12],[5,9],[10,14],[12+lean,tip],[16,2+Math.floor(H(frame,variant,9)*6)],[15+lean,13],[18,17],[19+side/2,10],[21,20],[23,24],[21,29],[17,31],[8,31]];
    const inner=[[4,29],[4,24],[8,18],[7,22],[11,15],[13+lean,10],[15,18],[18,14],[18,22],[21,25],[19,29],[15,30],[8,31]];
    const core=[[7,30],[8,24],[11,26],[12,20],[14+lean,15],[15,22],[18,25],[17,29],[14,31],[10,31]];
    const hot=[[11,30],[11,26],[13+lean,23],[14,28],[16,30]];
    scorchedPoly(c,outer,p[0]);
    scorchedPoly(c,[[2,28],[3,23],[6,21],[5,17],[8,19],[10,13],[12+lean,8],[14,18],[17,16],[20,20],[22,25],[19,29],[15,31],[6,31]],p[1]);
    scorchedPoly(c,inner,p[2]);scorchedPoly(c,core,p[3]);scorchedPoly(c,hot,p[4]);
    c.fillStyle=p[2];c.fillRect(13+lean,8+Math.floor(H(frame,variant,7)*5),2,3);
    // Quantize edge coverage to opaque palette cells for crisp native pixel art.
    const data=c.getImageData(0,0,24,32),rgb=p.map(s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5),16)]);
    for(let i=0;i<data.data.length;i+=4) {
      if(data.data[i+3]<100){data.data[i+3]=0;continue;}
      let best=0,dist=Infinity;
      for(let j=0;j<rgb.length;j++){
        const d=rgb[j].reduce((sum,v,k)=>sum+(data.data[i+k]-v)**2,0);
        if(d<dist){dist=d;best=j;}
      }
      for(let k=0;k<3;k++)data.data[i+k]=rgb[best][k];
      data.data[i+3]=255;
    }
    c.putImageData(data,0,0);scorchedSprites.set(key,cv);return cv;
  }
  function drawScorchedCarpet(ctx,f,alpha,now) {
    const H=scorchedHash,p=scorchedPalette,seed=Math.round(f.x*17+f.y*31);
    const a=Math.min(1,(f.life-f.t)*2,f.t*6),r=f.r;
    if(a<=0||alpha<=0)return;
    ctx.save();ctx.imageSmoothingEnabled=false;
    // Selected F4: a low, wide bed of irregular cinders, never a warning ellipse.
    for(let i=0;i<14;i++){
      const ang=H(seed,i,2)*Math.PI*2,rad=Math.sqrt(H(seed,i,5))*r*.89;
      const x=Math.round(f.x+Math.cos(ang)*rad),y=Math.round(f.y+Math.sin(ang)*rad*.61);
      const w=3+Math.floor(H(seed,i,7)*8),h=2+Math.floor(H(seed,i,9)*2);
      ctx.globalAlpha=alpha*a*(.48+.32*H(seed,i,19));ctx.fillStyle=p[1];ctx.fillRect(x-w/2,y,w,h);
      ctx.fillStyle=p[2];ctx.fillRect(x-w/3,y,w*.45,Math.max(1,h-1));
      if(i%3===0){ctx.fillStyle=p[3];ctx.fillRect(x-1,y,Math.min(w,4),1);}
    }
    const positions=[];
    for(let i=0;i<11;i++){
      const ang=i*2.399963+H(seed,0,3)*6.28,rr=i===0?0:Math.sqrt((i+.35)/11)*r*.77;
      positions.push({x:f.x+Math.cos(ang)*rr,y:f.y+Math.sin(ang)*rr*.53,i});
    }
    positions.sort((a,b)=>a.y-b.y);
    for(const {x,y,i} of positions){
      const variant=Math.floor(H(seed,i,117)*3),phase=Math.floor(now*10+H(seed,i,41)*8)%8;
      const rel=.72+.52*H(seed,i,6),flick=.93+.10*Math.sin(now*10+i*1.8+seed);
      const w=Math.round(17*rel),h=Math.round(12*rel*flick*Math.max(.45,Math.sqrt(a)));
      ctx.globalAlpha=alpha*a*(.76+.24*H(seed,i,11));
      ctx.drawImage(scorchedSprite(phase,variant),Math.round(x-w/2),Math.round(y-h),w,h);
    }
    // Sparse freely rising amber sparks replace the former green aura sprite.
    for(let i=0;i<3;i++){
      const phase=(now*.75+H(seed,i,24))%1,q=H(seed,i,25),dx=(q-.5)*r*1.45;
      const y=f.y-(7+12*.65)*phase-H(seed,i,31)*8;
      const x=f.x+dx+Math.sin(phase*5+i)*phase*4;
      ctx.globalAlpha=alpha*a*(1-phase)*.82;
      ctx.fillStyle=p[i%3===0?4:3];ctx.fillRect(Math.round(x),Math.round(y),i%4===0?2.3:1.4,i%4===0?2.3:1.6);
    }
    ctx.restore();
  }
  function isScorchedField(f) { return f.kind==='patch' && f.m?.id==='flame-wheel'; }
  // The game draws these below hostile telegraphs so their dashed outlines and
  // windup fills remain visible; standalone atlas demos still render them.
  function drawScorchedFields(ctx) {
    const now=performance.now()/1000;
    const warnings=(G.Hazards?.all||[]).filter(h=>!h.hit);
    const overlaps=[];
    for(const f of fields){
      if(!isScorchedField(f)||!G.Camera.sees(f.x,f.y,60))continue;
      const alpha=G.Settings.attackAlpha(true,!!f.owner&&f.owner!==G.Game.player);
      // Attenuate only overlapping fire. A dark keyline beneath the existing
      // enemy dashes provides luminance contrast, clipped to the carpet.
      const overlap=warnings.some(h=>G.Hazards.inside(h,f.x,f.y,f.r));
      drawScorchedCarpet(ctx,f,alpha*(overlap ? .52 : 1),now);
      if(overlap&&alpha>0&&f.t>0&&f.t<f.life)overlaps.push(f);
    }
    if(!overlaps.length)return;
    ctx.save();
    ctx.beginPath();
    for(const f of overlaps){
      ctx.moveTo(f.x+f.r,f.y-4);
      ctx.ellipse(f.x,f.y-4,f.r,f.r*.75+6,0,0,Math.PI*2);
    }
    ctx.clip();
    ctx.globalAlpha=.78;ctx.strokeStyle='#111820';ctx.lineWidth=5;
    for(const h of warnings){
      if(!overlaps.some(f=>G.Hazards.inside(h,f.x,f.y,f.r)))continue;
      ctx.save();
      if(h.kind==='zone'){
        ctx.setLineDash([4,4]);ctx.beginPath();
        ctx.ellipse(h.x,h.y,h.r,h.r*.75,0,0,Math.PI*2);ctx.stroke();
      }else{
        ctx.translate(h.x,h.y);ctx.rotate(h.angle);ctx.setLineDash([6,4]);
        ctx.strokeRect(0,-h.w/2,h.len,h.w);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /* Render ground-level field elements below creatures. */
  function drawGroundFields(ctx, scorchedAlready=false) {
    if(!scorchedAlready)drawScorchedFields(ctx);
    G.Moves12Bridge?.draw(ctx,false);
    const now = performance.now() / 1000;
    for (const f of fields) {
      if (f.kind === "pulse-burst" || f.kind === "beam-stream" || f.kind === "flame-sweep" || isScorchedField(f)) continue;
      const alpha = G.Settings.attackAlpha(true, !!f.owner && f.owner !== G.Game.player);
      if (!G.Camera.sees(f.x, f.y, 60)) continue;
      ctx.save();
      const extraAlpha = alpha;
      if (f.kind === "vortex") {
        const progress=Math.min(1,(f.life-f.t)*2,f.t*6);
        const ellipse=(radius,start,end)=>{ctx.beginPath();ctx.ellipse(f.x,f.y,radius,radius*.6,0,start,end);};
        ctx.globalAlpha=extraAlpha*.22*progress;ctx.fillStyle=f.col;ellipse(f.r,0,6.2832);ctx.fill();
        ctx.globalAlpha=extraAlpha*.6*progress;ctx.strokeStyle=f.col;ctx.lineWidth=2;
        for(let band=0;band<3;band++){const start=now*(3-band*.6)+band*2;ellipse(f.r*(.35+band*.28),start,start+3.4);ctx.stroke();}
      } else if(f.kind==="stunzone"){
        // Friendly incoming ordnance is represented by the actual device
        // descending onto a soft neutral shadow rather than a threat outline.
        const progress=G.U.clamp(f.t/f.delay,0,1);
        ctx.globalAlpha=(.16+.16*progress)*alpha;ctx.fillStyle="#101b24";
        ctx.beginPath();ctx.ellipse(f.x,f.y,9+5*progress,4+3*progress,0,0,6.2832);ctx.fill();
        ctx.globalAlpha=alpha;
        G.VFX.draw(ctx,f.vis.proj,f.vis.pal,f.x,f.y-4-(1-progress)*22,
          {scale:1,angle:progress*4,alpha:.65+.35*progress,frame:Math.floor(now*12)});
      } else if (f.kind === 'patch') {
        const a = Math.min(1, (f.life - f.t) * 2, f.t * 6);
        ctx.globalAlpha = 0.32 * a * alpha;
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.62, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.5 * a * alpha;
        ctx.strokeStyle = f.col; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * 0.8, f.r * 0.5, 0, 0, 6.2832); ctx.stroke();
      } else if (f.kind === 'mine') {
        const armed = f.t >= f.arm, blink = armed && Math.sin(now * 8 + f.x) > 0.3;
        ctx.globalAlpha = 0.18 * alpha;
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * 0.45, f.r * 0.28, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = alpha;
        G.VFX.draw(ctx, f.vis.proj, f.vis.pal, f.x, f.y - 4, { scale: 1, alpha: blink ? 1 : 0.75, frame: 0 });
      } else if (f.kind === 'meteor') {
        const k = G.U.clamp(f.t / f.fall, 0, 1);
        ctx.globalAlpha = (0.2 + k * 0.3) * alpha;
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.3 + k * 0.7), f.r * 0.6 * (0.3 + k * 0.7), 0, 0, 6.2832); ctx.fill();
        // A falling friendly projectile plus its soft shadow is not an enemy warning ring.
      } else if (f.kind === 'turret') {
        ctx.globalAlpha = 0.3 * alpha;
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(f.x, f.y, 11, 4.5, 0, 0, 6.2832); ctx.fill();
      }
      ctx.restore();
    }
  }

  /* Render airborne field elements such as meteors and turrets above ground effects. */
  function drawAirFields(ctx) {
    G.MegaGameplay?.draw(ctx);
    G.MegaAuraSphere448?.draw(ctx);
    G.MegaPsychoCut475?.draw(ctx);
    if (!G.Settings.get('hideAttacks')) G.MegaSignatureFX?.draw(ctx);
    G.Moves12Bridge?.draw(ctx,true);
    const now = performance.now() / 1000;
    for (const f of fields) {
      if (f.kind === "pulse-burst" || f.kind === "beam-stream") continue;
      const alpha = G.Settings.attackAlpha(true, !!f.owner && f.owner !== G.Game.player);
      if (!G.Camera.sees(f.x, f.y, 200)) continue;
      if(f.kind==='flame-sweep'){
        if(!G.Settings.get('hideAttacks')||f.owner!==G.Game.player)G.HaloFlameSweepArt?.draw(ctx,f,alpha);
        continue;
      }
      if (f.kind === 'meteor' && f.t > 0) {
        const k = G.U.clamp(f.t / f.fall, 0, 1);
        G.VFX.draw(ctx, f.vis.proj, f.vis.pal, f.x + (1 - k) * 40, f.y - (1 - k) * 170 - 6,
                   { scale: 1.5, alpha, angle: Math.atan2(170, -40), frame: Math.floor(now * 12) });
      } else if (f.kind === 'turret') {
        const fade = Math.min(1, (f.life - f.t) * 2, f.t * 5);
        if (!G.HaloTurretArt?.draw(ctx, f, fade * alpha)) {
          // A missing/loading placed-object asset must never look like its ammunition.
          // The original generated arsenal thumbnail is a turret, not the projectile.
          const key = G.HaloArsenal?.key(f.m.id, f.m.evolved) || 'move:' + f.m.id;
          ctx.save(); ctx.globalAlpha *= Math.max(0, fade * alpha);
          G.Icons?.draw(ctx, key, f.x - 20, f.y - 32, 40);
          ctx.restore();
        }
      }
    }
  }

  function clearFields(owner) { fields = owner ? fields.filter(f => f.owner !== owner) : [];G.Moves12Bridge?.clear(owner);G.MegaSignatureFX?.clear(owner);G.MegaMoon282?.clear(owner);G.MegaGameplay?.clear(owner);G.MegaMist380?.clear(owner);G.MegaBlizzard362?.clear(owner);G.MegaPsychic65?.clear(owner);G.MegaShell80?.clear(owner);G.MegaCrunch248?.clear(owner);G.MegaAuraSphere448?.clear(owner);G.MegaPsychoCut475?.clear(owner);G.MegaJewel719?.clear(owner);G.MegaLuster381?.clear(owner); }

  const ORB_MAX = 12;
  function orbit(pl, m, dt, now, isGhost = false) {
    const col = G.U.TYPE_COLOR[m.type];
    // rc-1.1b (B4): at most 12 orbs per orbit move, whatever the upgrades, stars and items add.
    const want = Math.min(ORB_MAX, Math.max(1, m.count | 0));
    // Every orbit move owns its own orbs, including multiple moves in a fusion.
    const mine = p => p.orb && p.owner === pl && p.mid === m.id;
    const orbs = G.Projectiles.all().filter(mine);
    // When an upgrade changes orb count, redistribute them
    // from the first orb's current angle without a visible jump.
    const relayout = orbs.length !== want;
    const base = orbs.length ? orbs[0].oa : now * m.speed;
    if (orbs.length > want) for (const p of orbs.slice(want)) G.Projectiles.remove(p);

    for (let i = orbs.length; i < want; i++) {
      G.Projectiles.spawnOrb({
        owner: pl, ghost: isGhost, mid: m.id,
        x: pl.x, y: pl.y, r: m.size, color: col, vis: G.VFX.forMove(m),
        dmg: m.dmg * pl.atk,
        oa: (i / want) * 6.2832, orad: m.radius, ospeed: m.speed,
        rehit: Math.max(0.12, m.cd),
        knock: m.knock || 0, burn: m.burn || 0, poison: m.poison || 0, slow: m.slow || 0, mtype: m.type
      });
    }
    const live = G.Projectiles.all().filter(mine);
    live.forEach((p, i) => {
      p.dmg = m.dmg * pl.atk;
      p.orad = m.radius;
      p.ospeed = m.speed;
      p.r = m.size;
      if (relayout) p.oa = base + (i / live.length) * 6.2832;
    });

    // Occasional focus animation keeps persistent effects visibly active.
    pl.orbCastT = (pl.orbCastT || 0) - dt;
    if (pl.orbCastT <= 0) { pl.orbCastT = 1.6; pl.cast({ kind: 'orbit', cd: 1.6 }); }
  }

  /* Replay a teammate's cast visually without applying damage. */
  function ghostCast(pl, id, lvl, aim, evolved, signature) {
    const def = G.Moves.BY_ID[id];
    if (!def || def.kind === 'orbit') return;
    let m = G.Moves.instance(id, lvl);
    if (evolved) G.Moves.evolve(m);
    // Co-op Mega replay (draw-only): the optional signature id is honoured only after G.MegaSignatures.ghost's checks.
    if (signature !== undefined) m = G.MegaSignatures?.ghost?.(pl, m, signature) ?? m;
    pl.aim = aim;
    ghost = true;
    try {
      pl.cast(m);
      G.FX.withAlly(true, () => run(pl, m));
    } finally { ghost = false; }
  }

  /* Replicate a teammate's orbit state as a visual effect. */
  function ghostOrbit(pl, dt, now) {
    const m = pl.activeMove();
    if (m && m.kind === 'orbit' && !pl.dead) orbit(pl, m, dt, now, true);
    else if (G.Projectiles.all().some(p => p.orb && p.owner === pl)) G.Projectiles.clearOrbs(pl);
  }

  // Critical hits: base x1.75, raised by critical damage; large orange number.
  const isCrit = pl => !ghost && pl.critChance > 0 && Math.random() < pl.critChance;

  /* Item status chances on hit: burn, poison, slow and stun (a full slow for 0.5 s). */
  function itemStatus(pl, e, chanceScale=1) {
    const S = pl.S;
    if (!S || ghost || e.dead) return;
    if (S.burn > 0 && Math.random() < S.burn * chanceScale) e.applyBurn(1);
    if (S.poison > 0 && Math.random() < S.poison * chanceScale) e.applyPoison(1);
    if (S.slow > 0 && Math.random() < S.slow * chanceScale) e.applySlow(G.ITEM_EFFECTS.slowFactor, G.ITEM_EFFECTS.slowDuration);
    if (S.stun > 0 && !e.boss && Math.random() < S.stun * chanceScale) e.applySlow(1, G.Items.BY.kingsrock.stunDur);
  }

  function logicalHitGroup(maxHits){return {seen:new Map(),maxHits:Math.max(1,maxHits)};}

  function logicalPassive(pl,e,damage,extra,range,group=null,scale=1){
    let slot=group?.seen.get(e.id);
    if(slot){
      // An Overcharge ending or changing while a packet is in flight must
      // not carry its old passive multiplier into later ordinary damage.
      if(slot.formKey!==pl.playerMega?.key||slot.formAt!==pl.playerMega?.at)return {damage,passive:null,slot:null};
      return {damage:damage*slot.mul,passive:null,slot,owner:pl};
    }
    if(group&&group.seen.size>=group.maxHits)return {damage,passive:null,slot:null};
    const logicalDamage=group?damage*Math.max(1,scale):damage;
    const passive=G.MegaPassives.prepareHit?.(pl,e,logicalDamage,extra,range);
    if(!passive)return {damage,passive:null,slot:null};
    const mul=logicalDamage>0?passive.damage/logicalDamage:1;
    if(group){
      // The active-run codec serializes this graph. Store scalar event data
      // only; never persist a runtime binding, callbacks, or a passive receipt.
      slot={mul,formKey:pl.playerMega?.key,formAt:pl.playerMega?.at,
        event:{targetId:passive.event.targetId,flags:{...passive.event.flags},boss:!!passive.event.boss,hpFrac:passive.event.hpFrac},
        damage:passive.damage,range:passive.range??null,killHandled:false};
      group.seen.set(e.id,slot);
    }
    return {damage:group?damage*mul:passive.damage,passive,slot,owner:pl};
  }

  function finishLogicalPassive(result,e){
    if(!result)return;
    if(result.passive){
      G.MegaPassives.finishHit(result.passive);
      if(result.slot&&e.dead)result.slot.killHandled=true;
    }else if(result.slot&&e.dead&&!result.slot.killHandled){
      result.slot.killHandled=true;
      // The final damage packet may earn the kill; direct-hit requests
      // already ran on the first packet, so replay only the native kill step.
      G.MegaPassives.finishGroupedKill?.(result.owner,e,result.slot);
    }
  }

  function hit(pl, e, dmg, col, dx, dy, knock, m, meta = {}) {
    if (G.Moves12Combat?.control(e)?.kind === 'charm') return {effective:0,killed:false};
    const k = typeK(m.type, e);
    const crit = !meta.effective && isCrit(pl);
    if (!meta.effective) dmg *= k * G.RunItems.superK(pl, k) * (crit ? pl.critMul : 1);
    const before=Math.max(0,e.hp);
    const limit = meta.damageLimit ?? null;
    if (limit !== null && !(dmg > 0 && limit > 0)) return {effective:0,killed:false};
    const passive = G.MegaPassives?.FLAG === true && !ghost
      ? logicalPassive(pl,e,dmg,meta.isExtra||meta.noLink||(meta.source&&meta.source!=='primary'),
        reach(m),meta.logicalGroup,meta.logicalScale) : null;
    if(passive)dmg=passive.damage;
    const creditEffective = limit !== null || meta.creditEffective === true;
    const shield = creditEffective ? Math.max(0, e.shield || 0) : 0;
    const label = crit ? 'crit' : G.Types.label(G.Types.mult(m.type, e.types));
    const apply = () => limit === null ? e.hurt(dmg,col,dx,dy,knock,label) : e.hurt(dmg,col,dx,dy,knock,label,limit);
    if(G.Moves12Bridge)G.Moves12Bridge.withHit({...meta,owner:pl,move:m},apply);else apply();
    const hpLoss = Math.max(0, before - Math.max(0, e.hp));
    const effective = creditEffective ? hpLoss + Math.max(0, shield - Math.max(0, e.shield || 0)) : hpLoss;
    const credited = creditEffective || m.original ? effective : dmg;
    if (!ghost) pl.onDealt(credited);
    pl.dmgDealt += credited;
    if (!ghost && pl === G.Game.player) G.RunStats?.damage(m.megaSignature || m.id, credited);
    if (m.burn) e.applyBurn(m.burn);
    if (m.poison) e.applyPoison(m.poison);
    if (m.slow) e.applySlow(m.slow);
    itemStatus(pl, e, meta.procScale??1);
    finishLogicalPassive(passive,e);
    return {effective,killed:before>0&&!!e.dead};
  }

  function packHit(owner,enemy,amount,move,meta) {
    // A replica foe is hit only by the local co-op caster of a flagged Mega signature; the hit then reaches the host as a claim (Enemy.hurt).
    if(ghost||owner.remote||owner.dead||(enemy.remote&&!G.MegaSignatures?.coopCaster?.(owner,move))||enemy.dead)return {effective:0,killed:false};
    return hit(owner,enemy,amount,G.U.TYPE_COLOR[move.type],enemy.x-owner.x,enemy.y-owner.y,0,move,meta);
  }

  // Collisions.

  /* Squared distance from a point to a segment. */
  function segDist2(ax, ay, bx, by, cx, cy) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 ? ((cx - ax) * dx + (cy - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - cx, qy = ay + dy * t - cy;
    return qx * qx + qy * qy;
  }

  // Halo variants: preserve base stats, original stable IDs and upgrade budgets.
  function haloBlast(p,pl) {
    if(p.haloImpact){
      const f=p.haloFuse,owner=p.owner||pl,o=p.haloImpact,r=o.radius;
      G.FX.withAlly(owner!==G.Game.player,()=>{
        G.FX.sp("halo-attack-"+o.art,"halo_attack_"+o.art,p.x,p.y-G.LIFT,{life:.25,scale:1.8});
        G.FX.burst(p.x,p.y-G.LIFT,o.color,10,120);
        G.FX.burst(p.x,p.y-G.LIFT,"#ff9c42",4,90);
      });
      if(p.ghost||owner.dead)return;
      const primary=f.enemy&&!f.enemy.dead?f.enemy:null;
      const es=G.EnemyMgr.queryCircle(p.x,p.y,r).filter(e=>!e.dead&&!G.Moves12Combat?.control(e)&&
        G.U.dist2(e.x,e.y,p.x,p.y)<=(r+e.r)**2&&G.World.clearShot(p.x,p.y,e.x,e.y));
      if(primary&&!es.includes(primary))es.unshift(primary);
      const prop=f.prop?.destructible&&!f.prop.dead?f.prop:null;
      const move={...G.Moves.BY_ID[p.mid],...p,type:p.mtype,id:p.mid};
      // The direct-hit ordnance owns its prior cast budget plus a small
      // bounded secondary share. Splash-only impacts distribute the budget.
      const others=es.filter(e=>e!==primary),extra=others.length+(prop?1:0);
      if(primary)hit(owner,primary,p.dmg,o.color,primary.x-p.x,primary.y-p.y,p.knock,move);
      if(extra){
        const each=p.dmg*(primary ? .15 : 1)/extra;
        for(const e of others)hit(owner,e,each,o.color,e.x-p.x,e.y-p.y,p.knock,move,{isExtra:true,noLink:true,procScale:.15});
        if(prop)G.World.damageProp(prop,each,o.color);
      }
      return;
    }
    const f=p.haloFuse,needle=p.mid==='bubble',owner=p.owner||pl;
    const color=needle?'#ff67cb':'#53dfff',family=needle?'needler-burst':'emp';
    G.FX.withAlly(owner!==G.Game.player,()=>{
      G.FX.sp('halo-attack-'+family,'halo_attack_'+family,p.x,p.y-G.LIFT,{life:.3,scale:1.4});
      G.FX.ring(p.x,p.y,4,needle?22:42,color,.32,3);
      G.FX.burst(p.x,p.y-G.LIFT,color,7,90);
    });
    if(p.ghost||owner.dead)return;
    if(needle) {
      const e=f.enemy;if(!e||e.dead||G.Moves12Combat?.control(e)?.kind==='charm')return;
      const d=f.damage,apply=()=>e.hurt(d,color,e.x-owner.x,e.y-owner.y,0,null);
      if(G.Moves12Bridge)G.Moves12Bridge.withHit({owner,move:G.Moves.BY_ID[p.mid],source:'halo-needle-burst'},apply);else apply();
      owner.dmgDealt+=d;owner.onDealt(d);
      if(owner===G.Game.player)G.RunStats?.damage(p.sid||p.mid,d);
      return;
    }
    const r=42,m={...G.Moves.BY_ID[p.mid],...p,type:p.mtype,id:p.mid};
    const es=G.EnemyMgr.queryCircle(p.x,p.y,r).filter(e=>!e.dead&&!G.Moves12Combat?.control(e)&&G.U.dist2(e.x,e.y,p.x,p.y)<=(r+e.r)**2&&G.World.clearShot(p.x,p.y,e.x,e.y));
    const prop=f.prop?.destructible&&!f.prop.dead?f.prop:null;
    // Native piercing upgraded later hits; the sticky AOE conversion shares each added
    // contact's budget with a diminishing multiplier rather than duplicating full line damage.
    const splashPierce=G.Moves.BY_ID[p.mid]?.haloSplashPierceFactor ?? 1;
    const num=es.length+(prop?1:0),budget=p.dmg*(1+Math.max(0,p.pierce|0)*splashPierce);
    if(!num)return;
    const share=Math.min(p.dmg,budget/num);
    for(const e of es)hit(owner,e,share,color,e.x-p.x,e.y-p.y,p.knock,m);
    if(prop)G.World.damageProp(prop,share,color);
  }

  // Sweep the grenades along the original path and stick at the first obstruction.
  function haloStick(p) {
    const sx=p.px??p.x,sy=p.py??p.y,dx=p.x-sx,dy=p.y-sy;
    const obstruction=G.World.traceSolid(sx,sy,p.x,p.y,p.r);
    const end=obstruction?obstruction.t:1,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)*end/4));
    for(let i=0;i<=steps;i++){
      const x=sx+dx*end*i/steps,y=sy+dy*end*i/steps;
      const e=G.EnemyMgr.queryCircle(x,y,p.r).find(e=>!e.dead&&!G.Moves12Combat?.control(e)&&G.U.dist2(e.x,e.y,x,y)<=(p.r+e.r)**2&&G.World.clearShot(x,y,e.x,e.y));
      if(e){p.x=x;p.y=y;G.Projectiles.attach(p,e,null,p.haloImpact ? .01 : .68);return true;}
    }
    if(obstruction){p.x=obstruction.x;p.y=obstruction.y;G.Projectiles.attach(p,null,obstruction.block==='wall'?null:obstruction.block,p.haloImpact ? .01 : .68);return true;}
    return false;
  }

  function resolve(dt, pl, now) {
    const projectiles = G.Projectiles.all();

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];

      if(p.haloFuse){
        if(p.t>=p.haloFuse.until){projectiles.splice(i,1);haloBlast(p,pl);}
        continue;
      }
      if(p.friendly&&(p.mid==='mud-shot'||p.haloImpact)&&!p.orb){haloStick(p);continue;}

      const sx=p.orb||p.px==null?p.x:p.px,sy=p.orb||p.py==null?p.y:p.py;
      const solid=p.orb?null:G.World.traceSolid(sx,sy,p.x,p.y,p.r);
      if(solid){p.x=solid.x;p.y=solid.y;}
      // Walls and solid props provide cover from enemy shots.
      if (!p.friendly) {
        if (segDist2(sx,sy,p.x,p.y,pl.x,pl.y)<(p.r+pl.hitR)**2&&G.World.clearShot(sx,sy,pl.x,pl.y)) {
          pl.hurt(p.dmg, p.mtype);
          G.FX.burst(p.x, p.y - G.LIFT, p.color, 7, 110);
          projectiles.splice(i, 1);
        }else if(solid){
          G.FX.burst(p.x,p.y-G.LIFT,p.color,5,70);projectiles.splice(i,1);
        }
        continue;
      }

      // Player projectiles.
      // Teammate orbs are visual only.
      if (p.orb && p.ghost) continue;
      if(p.orb&&!G.World.clearShot((p.owner||pl).x,(p.owner||pl).y,p.x,p.y))continue;

      // Breakable rocks, chests and grass.
      let consumed = false;
      const props=G.World.propsInCircle(p.x,p.y,p.r);
      for (const prop of props) {
        // Resolve a swept solid contact after any enemies encountered before it.
        if(solid&&prop===solid.block)continue;
        if(!G.World.clearShot(sx,sy,prop.x,prop.y,prop))continue;
        if (p.orb) {
          const k = 'p' + prop.id, last = p.hitLog.get(k) || -99;
          if (now - last < p.rehit) continue;
          p.hitLog.set(k, now);
          G.World.damageProp(prop, p.dmg, p.color);
          continue;
        }
        if (p.phits.has(prop.id)) continue;
        p.phits.add(prop.id);
        if (!p.ghost) G.World.damageProp(prop, p.dmg, p.color);
        // Grass does not block projectiles; solid props consume piercing capacity.
        if (prop.solid) {
          if (p.pierce > 0) p.pierce--;
          else { consumed = true; break; }
        }
      }
      if (consumed) {
        if(!p.haloFlameSample)G.FX.burst(p.x, p.y - G.LIFT, p.color, 5, 80);
        projectiles.splice(i, 1);
        continue;
      }

      // Use swept enemy collision across the entire projectile movement segment,
      // not just the endpoint. Fast projectiles otherwise skip enemies
      // touching the player and can appear to pass through them
      // without dealing any damage.
      const half = Math.hypot(p.x - sx, p.y - sy) / 2;
      for (const e of G.EnemyMgr.queryCircle((sx + p.x) / 2, (sy + p.y) / 2, half + p.r)) {
        if (G.Moves12Combat?.control(e)?.kind === 'charm') continue;
        if (segDist2(sx, sy, p.x, p.y, e.x, e.y) > (p.r + e.r) * (p.r + e.r)||!G.World.clearShot(p.orb?(p.owner||pl).x:sx,p.orb?(p.owner||pl).y:sy,e.x,e.y)) continue;
        if (p.orb) {
          const last = p.hitLog.get(e.id) || -99;
          const solo = G.MegaPassives?.FLAG === true && p.owner === pl ? G.MegaPassives.modifiers?.(pl)?.cdMul ?? 1 : 1;
          const rehit = solo === 1 ? p.rehit : Math.max(0.12, p.rehit * solo);
          if (now - last < rehit) continue;
          p.hitLog.set(e.id, now);
          // Persistent orbit projectiles discard expired hit records.
          if (p.hitLog.size > 300) for (const [k, t] of p.hitLog) if (now - t > p.rehit) p.hitLog.delete(k);
        } else {
          if (p.hits.has(e.id)) continue;
          p.hits.add(e.id);
        }

        // A teammate ghost projectile collides visually but deals no damage.
        if (p.ghost) {
          if(p.haloRicochet)ricochetImpact(p,e,p.owner||pl);
          if (redirectShot(p, e)) break;
          G.FX.sp('impact', p.vis ? p.vis.pal : 'normal', e.x, e.y - e.bodyH * 0.5, { life: 0.12, scale: 1 });
          if (p.pierce > 0) { p.pierce--; continue; }
          G.FX.burst(p.x, p.y - G.LIFT, p.color, 5, 80);
          projectiles.splice(i, 1);
          break;
        }

        const crit = isCrit(pl);
        const tk = p.mtype ? typeK(p.mtype, e) : 1;
        const k = tk * G.RunItems.superK(pl, tk) * (crit ? pl.critMul : 1);
        const passive=G.MegaPassives?.FLAG===true&&p.owner===pl
          ? logicalPassive(pl,e,p.dmg*k,p.isExtra,targetReach(G.Moves?.BY_ID?.[p.mid]),
            p.haloLogicalGroup,p.haloLogicalScale) : null;
        const execute=p.haloSkewer&&e.hp/e.maxHp<p.haloSkewer.threshold?(e.boss||e.mega?p.haloSkewer.bossK:p.haloSkewer.executeK):1;
        const fullDamage = (passive?.damage ?? p.dmg * k)*execute;
        const needle=p.mid==='bubble'&&!p.orb;
        const damage=needle?fullDamage*.4:fullDamage;
        if(needle){
          const residue=G.Projectiles.spawn({x:p.x,y:p.y,vx:0,vy:0,dmg:0,r:p.r,
            friendly:true,ghost:p.ghost,owner:p.owner||pl,vis:p.vis,mid:p.mid,sid:p.sid,mtype:p.mtype});
          G.Projectiles.attach(residue,e,null,.44,fullDamage*.6);
        }
        const apply=()=>e.hurt(damage,p.color,p.vx||(e.x-pl.x),p.vy||(e.y-pl.y),p.knock,
               crit?'crit':p.mtype?G.Types.label(G.Types.mult(p.mtype,e.types)):null);
        if(G.Moves12Bridge)G.Moves12Bridge.withHit({owner:pl,move:G.Moves.BY_ID[p.mid],source:'primary'},apply);else apply();
        if (!p.haloFlameSample && G.U.fxRandom() < 0.5) G.FX.sp('impact', p.vis ? p.vis.pal : 'normal', e.x, e.y - e.bodyH * 0.5, { life: 0.12, scale: 1 });
        pl.dmgDealt += damage;
        pl.onDealt(damage);
        if (pl === G.Game.player) G.RunStats?.damage(p.sid || p.mid, damage);
        if (p.burn) e.applyBurn(p.burn);
        if (p.poison) e.applyPoison(p.poison);
        if (p.slow) e.applySlow(p.slow);
        const lifeSteal = p.drain || 0;   // draining shots give the caster this much HP per hit
        if (lifeSteal) pl.heal(lifeSteal);
        itemStatus(pl, e, p.haloProcScale ?? 1);
        finishLogicalPassive(passive,e);

        if(p.haloRicochet)ricochetImpact(p,e,p.owner||pl);
        if(p.haloSkewer&&e.dead){
          if(p.haloSkewer.extraXp&&!p.owner?.remote)G.Pickups.dropXp(e.x,e.y,1);
          if(--p.haloSkewer.remaining>0)continue;
        }
        if (!p.orb && redirectShot(p, e)) break;
        if (!p.orb) {
          if (p.pierce > 0) { p.pierce--; }
          else {
            if(!p.haloFlameSample)G.FX.burst(p.x, p.y - G.LIFT, p.color, 5, 80);
            projectiles.splice(i, 1);
            break;
          }
        }
      }
      if(solid&&projectiles.includes(p)&&p.x===solid.x&&p.y===solid.y){
        if(surfaceRicochet(p,sx,sy,solid))continue;
        const prop=solid.block;
        let stop=true;
        if(prop!=='wall'&&prop.destructible){
          if(!p.phits.has(prop.id)){p.phits.add(prop.id);if(!p.ghost)G.World.damageProp(prop,p.dmg,p.color);}
          if(p.pierce>0){p.pierce--;stop=prop.hp>0;}
        }
        if(stop){if(!p.haloFlameSample)G.FX.burst(p.x,p.y-G.LIFT,p.color,5,80);G.Projectiles.remove(p);}
      }
    }

    // Enemy-to-player contact.
    if (pl.dead) return;
    for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, pl.hitR + 40)) {
      if (G.Moves12Combat?.control(e)) continue;
      if (G.MegaPassives?.FLAG === true && G.MegaPassives.enemyControl?.(e)?.feared) continue;
      if (G.U.dist2(e.x, e.y, pl.x, pl.y) > (e.r + pl.hitR) * (e.r + pl.hitR)) continue;
      if (e.touchCd > 0 || e.behavior === 'thief' || e.stunT > 0||!G.World.clearShot(e.x,e.y,pl.x,pl.y)) continue;
      e.touchCd = 0.55;
      e.strike(pl);
      pl.hurt((e.attackDamage ?? e.dmg) * pl.S.contactLess, e.atkType);
      if (pl.S.thorns > 0) G.RunItems.itemHit(pl, e, pl.S.thorns, 'rockyhelmet', '#9aa6b5');
      const [nx, ny] = G.U.norm(e.x - pl.x, e.y - pl.y);
      e.kx += nx * 150; e.ky += ny * 150;
    }
  }

  function targetReach(move) { return move ? reach(move) : null; }

  /* Optional pack adapter: native damage and geometry callbacks, without enabling an absent pack. */
  function contextFor(owner) {
    return {
      owner, get ghost() { return ghost; }, enemies: () => G.EnemyMgr.all(),
      queryCircle: (x, y, radius) => G.EnemyMgr.queryCircle(x, y, radius),
      hit(enemy, move, amount, knock = 0) {
        if (ghost || owner.dead || enemy.dead) return { damage: 0, killed: false };
        const before = Math.max(0, enemy.hp) + Math.max(0, enemy.shield || 0);
        hit(owner, enemy, amount, G.U.TYPE_COLOR[move.type], enemy.x - owner.x, enemy.y - owner.y, knock, move);
        return { damage: Math.max(0, before - Math.max(0, enemy.hp) - Math.max(0, enemy.shield || 0)), killed: !!enemy.dead };
      },
      spawnProjectile: data => G.Projectiles.spawn({ ...data, owner, ghost }),
      isFree: (x, y, radius) => G.World.isFree(x, y, radius), collide: entity => G.World.collide(entity),
      propsInCircle: (x, y, radius) => G.World.propsInCircle(x, y, radius),
      damageProp: (prop, amount, color) => { if (!ghost && !owner.dead) G.World.damageProp(prop, amount, color); },
      dropXp: (x, y, amount) => { if (!ghost && !owner.dead) G.Pickups.dropXp(x, y, amount); },
      effects: G.FX
    };
  }

  return { captureSolo() { return {fields}; },
    restoreSolo(s) { ({fields}=s); },  duelCheckpoint(s) { if (s) ({ fields } = s); return { fields }; },  tick, castManual, resolve, ghostCast, ghostOrbit, updateFields, drawScorchedFields, drawGroundFields, drawAirFields, clearFields, contextFor, packHit, targetReach, moveCooldown,
           get ghosting(){return ghost;},
           get fieldCount() { return fields.length; } };
})();
