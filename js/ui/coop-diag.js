/* Co-op diagnostics for the "Copy diagnostics" button (lobby and results screen).
   The assembled text is LOCAL ONLY: it is placed on the clipboard and is never sent to the server.
   It must never contain another player's uid or nickname, tokens/cookies, a URL carrying the room
   code, the contents of the save, or any IP address. Peer uids are replaced by positional p1..p4. */
G.CoopUIDiag = (() => {
  const MAX = 4096;

  // Every string emitted is a closed vocabulary or a narrowly validated version.
  const stages=['config','create','join','ready','start-prepare','start-commit','start-read'];
  const actions=['create','join','ready','start'];
  const reasons=new Set(('ok pending network-error exception unknown rejected unavailable request-failed invalid-response invalid-code signed-out identity profile-required account-changed distinct-account-required origin coop-disabled beta-closed build-mismatch build-unavailable version bad-body method not-found no-room room-unavailable already-in-room invitation-required full room-limit invite-limit lobby-stale host-only not-host not-member not-ready private-only not-public normal-runs-only room-in-run run-in-progress run-mismatch run-moved run-stopped run-version-mismatch stale-socket roster mega-schema mega-initialization mega-journal-unavailable mega-run-stale mega-version mega-admission journal-off pending-limit direct-unavailable peers-connecting start-key start-time finish-busy too-large binding mv megaPassives seq expiresAt activations members status stale room host mode phase revision runRevision run runKey configVersion rosterMember partner admission participant-selector ready settings public').split(' '));
  const steps=new Set(('config read peers prepare commit verify admission enter failed journal-off received entered no-start-message snapshot room-read').split(' '));
  const peerModes=new Set(['direct','relay','connecting','reconnecting','unstable','closed','failed','new','unknown']);
  const peerTransports=new Set(['websocket','webrtc']);
  const outcomes=new Set(['pending','ok','rejected','exception']);
  const events=new Map(), commands=new Map();
  function choice(v,set){return typeof v==='string'&&set.has(v)?v:''}
  function reason(v){return v==null||v===''?'':choice(v,reasons)||'unknown'}
  function num(v){return typeof v==='number'&&Number.isFinite(v)?String(Math.round(v)):''}
  function status(v){return Number.isInteger(v)&&(v===0||v>=100&&v<=599)?String(v):''}
  function version(v,pattern){return typeof v==='string'&&v.length<=40&&pattern.test(v)?v:''}
  function utc(now){if(now==null)return '';try {return new Date(now).toISOString()}catch{return ''}}
  function recordHttp(stage,http,code){
    if(!stages.includes(stage))return;
    events.set(stage,{status:status(http)===''?null:http,code:reason(code),at:Date.now()});
  }
  // only an allowlisted action name, never its arguments or returned payload
  function recordAction(stage,outcome,code){
    if(!actions.includes(stage))return;
    commands.set(stage,{outcome:choice(outcome,outcomes),code:reason(code),at:Date.now()});
  }
  function renderRecord(row,command){
    if(!row)return '';
    return [command?choice(row.outcome,outcomes):status(row.status),reason(row.code),typeof row.at==='number'?utc(row.at):''].join('/');
  }

  /* Normalize the peer collection into an ordered list of the four safe fields only. The peer's uid,
     nickname, token and every other field are never read, so they cannot leak into the text. A Map or a
     plain object keyed by uid is iterated by sorted keys for determinism; an array keeps its order. */
  function peersOf(net) {
    const list = [];
    const push = p => {
      if (!p || typeof p !== 'object') return;
      list.push({ mode: choice(p.mode,peerModes), rtt: num(p.rtt), quiet: num(p.quiet), stateBuf: num(p.stateBuf), transport: choice(p.transport,peerTransports) });
    };
    if (Array.isArray(net)) { for (const p of net) push(p); }
    else if (net instanceof Map) { for (const p of [...net.keys()].sort().map(k => net.get(k))) push(p); }
    else if (net && typeof net === 'object') { for (const k of Object.keys(net).sort()) push(net[k]); }
    return list.slice(0, 4);
  }

  /* Pure assembler. `diag` carries the G.Coop.diag() counters plus the run context the caller already
     sanitized (role, players, lastAppliedState); `net` is the per-peer info;
     `build` is the client build fingerprint; `now` is the timestamp the caller chooses (a Date or epoch
     milliseconds) so the same input produces the same text. */
  function coopDiagText(diag, net, build, now) {
    const d = diag && typeof diag === 'object' ? diag : {};
    const lines = [];
    lines.push('release=' + version(d.release,/^\d{1,3}\.\d{1,3}\.\d{1,4}-alpha$/));
    lines.push('protocolBuild=' + version(build,/^halo-\d{1,3}\.\d{1,3}\.\d{1,4}-alpha-coop-\d{1,3}$/));
    lines.push('signedIn=' + (typeof d.signedIn==='boolean'?String(d.signedIn):''));
    lines.push('gate=' + [choice(d.gate,new Set(['allowed','hidden','idle'])),choice(d.gateBuild,new Set(['match','mismatch','unavailable']))].join('/'));
    lines.push('utc=' + utc(now));
    lines.push('role=' + choice(d.mode,new Set(['host','guest','none'])));
    lines.push('players=' + num(d.players));
    if (d.roomPhase) lines.push('lobby=' + [choice(d.roomPhase,new Set(['inactive','lobby','prepared','playing','ended'])),num(d.lobbyPlayers),num(d.lobbyConnected),num(d.lobbyReady),choice(d.relay,new Set(['idle','connecting','connected','unavailable'])),typeof d.lobbyTruth==='boolean'?String(d.lobbyTruth):''].join('/'));

    const counters = ['protocolErrors', 'resyncs', 'cutAheadOfFacts', 'staleGenDrops', 'uncalibratedApplies',
      'recoveryLatencyMS', 'stateSilenceMS', 'appliedStateAgeMS'];
    lines.push('diag=' + counters.map(k => k + ':' + num(d[k])).join(','));
    lines.push('net=' + peersOf(net).map((p, i) => 'p' + (i + 1) + ':mode:' + p.mode + '/rtt:' + p.rtt +
      '/quiet:' + p.quiet + '/stateBuf:' + p.stateBuf + (p.transport ? '/transport:' + p.transport : '')).join(','));
    const draw=d.drawCadence; if(draw)lines.push('draw=' + ['fps','maxGapMS','slowPct','ageMS','fpsLimit'].map(k=>k+':'+num(draw[k])).join(',') + ',battery:' + (typeof draw.battery==='boolean'?String(draw.battery):''));
    const cadence=d.mode==='guest'&&d.guestStateCadence; if(cadence)lines.push('stateCadence=' + ['samples','p50MS','p95MS','ageMS'].map(k=>k+':'+num(cadence[k])).join(','));
    const las = d.lastAppliedState && typeof d.lastAppliedState === 'object' ? d.lastAppliedState : {};
    lines.push('lastAppliedState=' + [las.sq,las.evAt??las.evSeq,las.ageAtApplyMS,las.runGen,las.connGen].map(num).join('/'));
    /* The last Start run attempt: the step it reached and what answered. A start that refused used to leave only the
       generic toast behind, so a report from a device could not say which request or message ended it. */
    const st = d.start && typeof d.start === 'object' ? d.start : null;
    if (st) lines.push('start=' + [choice(st.step,steps),reason(st.code),status(st.status),num(st.peers),num(st.ageMS)].join('/'));
    /* The guest side of the same start: what this page received and where it stopped. */
    const gs = d.guestStart && typeof d.guestStart === 'object' ? d.guestStart : null;
    if (gs) lines.push('guestStart=' + [choice(gs.step,steps),reason(gs.code),status(gs.status),num(gs.attempt),num(gs.ageMS)].join('/'));
    for(const stage of stages)if(d.http?.[stage])lines.push('http.'+stage+'='+renderRecord(d.http[stage],false));
    for(const stage of actions)if(d.actions?.[stage])lines.push('action.'+stage+'='+renderRecord(d.actions[stage],true));
    const text = lines.join('\n');
    return text.length > MAX ? text.slice(0, MAX) : text;
  }

  /* Build the sanitized `diag`/`net` inputs from the live browser objects. This is the only place that
     touches G.*, and it strips identity before handing anything to coopDiagText. No room identifier is emitted. */
  function collect() {
    const coop = (typeof G !== 'undefined' && G.Coop) || {};
    const diag = typeof coop.diag === 'function' ? coop.diag() : {};
    const mode = coop.active || G.Net?.open_ ? (coop.isHost||G.Net?.isHost ? 'host' : 'guest') : 'none';
    const l = G.CoopUIEntry?.session?.lobby?.();
    const roster = Array.isArray(l?.players) ? l.players : [];
    const playing = coop.active === true;
    const players = playing && typeof coop.players === 'function' ? coop.players().filter(Boolean).length : roster.length;
    const net = [];
    if (typeof G !== 'undefined' && G.Net && typeof G.Net.peers === 'function') {
      for (const u of G.Net.peers()) {
        const info = typeof G.Net.info === 'function' ? G.Net.info(u) : null;
        if (info) net.push({ mode: info.mode, rtt: info.rtt, quiet: info.quiet, stateBuf: info.stateBuf !== undefined ? info.stateBuf : info.buf, transport: info.transport });
      }
    }
    const last = diag.lastAppliedState && typeof diag.lastAppliedState === 'object' ? diag.lastAppliedState : {};
    const build = G.CoopUIProvider?.clientBuild?.() || G.COOP_CONFIG?.build || '';
    const gate=G.CoopUIEntry?.gate;
    // The provider keeps the last start attempt; a page without one simply prints no start= line.
    let start = null;
    try { start = typeof G.CoopUIProvider?.startDiagnostics === 'function' ? G.CoopUIProvider.startDiagnostics() : null; }
    catch (e) { start = null; }
    let guestStart = null;
    try { guestStart = typeof G.Coop?.guestStartDiagnostics === 'function' ? G.Coop.guestStartDiagnostics() : null; }
    catch (e) { guestStart = null; }
    const sanitized = Object.assign({}, diag, { mode, players, release:G.PUBLIC_VERSION, signedIn:G.HaloAccount?.signedIn===true, gate:gate?(gate.enabled&&gate.allowed?'allowed':'hidden'):'idle', gateBuild:gate?.build, roomPhase:l?.phase, lobbyPlayers:roster.length, lobbyConnected:roster.filter(p=>p.connected===true).length, lobbyReady:roster.filter(p=>p.ready===true).length, relay:l?.relay, lobbyTruth:l?.lobbyTruth, lastAppliedState: last, drawCadence:G.Game?.coopDrawDiagnostics?.(), start, guestStart, http:Object.fromEntries(events), actions:Object.fromEntries(commands) });
    return coopDiagText(sanitized, net, build, Date.now());
  }

  async function copy() {
    if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') return false;
    try { await navigator.clipboard.writeText(collect()); return true; }
    catch (e) { return false; }
  }

  return { coopDiagText, text: coopDiagText, collect, copy, recordHttp, recordAction, MAX };
})();
