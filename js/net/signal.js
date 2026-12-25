/* Co-op room signaling over one WebSocket to the room service (planned: a Durable Object per room under /api/coop/room/<id>). It carries connection setup (SDP offers and answers, ICE candidates) and membership; when explicitly configured, the authenticated same-origin Halo relay carries the existing native ctl/state envelopes instead of WebRTC. The socket reconnects with backoff and queues outgoing signals while it is down, so an ICE restart can still complete after a short network loss. Disabled unless G.COOP_CONFIG.signalUrl is set. */
G.COOP_CONFIG = G.COOP_CONFIG || { signalUrl: null, ice: null };
G.Signal = (() => {
  const PING_MS = 10000, DEAD_MS = 25000, BACKOFF = [500, 1000, 2000, 4000, 5000], QMAX = 200;
  const TURN_RETRY_MS = [10000, 20000, 40000, 80000, 120000];
  let ws = null, url = null, want = false, tries = 0, timer = 0, pingT = 0, lastPong = 0;
  let uid = null, host = null, members = [], epoch = 0, run = null, region = null;
  const out = [], fns = new Set();
  const stats = { opens: 0, drops: 0, sent: 0, recv: 0, queued: 0 };
  let generation = 0;
  let roomId = null, turnFlight = null;
  let turnRetryAt = 0, turnFailures = 0;
  // The room service answers /turn with 503 turn-unavailable when it has no relay credentials. That is a
  // supported configuration, not a broken room: signaling still opens and WebRTC uses STUN and host
  // candidates only. Every other refusal (auth, membership, version, a broken directory) stays closed.
  let relayOff = false, relayAuthorized = false;
  const relayMode = () => G.COOP_CONFIG.relaySocket === true;

  async function api(path, body) {
    const res = await fetch('/api/coop/' + path, { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin',
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(relayMode() && G.HaloAccount?.accountScope ? { 'X-Halo-Account': G.HaloAccount.accountScope } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const value = await res.json();
    if (!res.ok) {
      const error = new Error(value.error || 'room-unavailable');
      error.status = res.status; error.code = value.error || 'room-unavailable';
      throw error;
    }
    return value;
  }

  function loadTurn(gen) {
    if (turnFlight) return turnFlight;
    const config = G.COOP_CONFIG;
    if (relayOff && Date.now() < turnRetryAt) {
      if (!(config.iceExpiresAt > Date.now())) config.ice = null;
      return Promise.resolve(false);
    }
    const flight = api('turn?room=' + encodeURIComponent(roomId), {}).then(value => {
      if (!want || generation !== gen) return false;
      relayOff = false;
      turnRetryAt = 0; turnFailures = 0;
      config.ice = value.iceServers; config.iceExpiresAt = value.expiresAt;
      if (G.Net && G.Net.refreshIce) G.Net.refreshIce();
      return true;
    }).catch(e => {
      // No relay on the server: keep going without one instead of refusing to signal.
      // A 429 rate-limit (the account's request budget) is the same kind of answer: no credentials right now, signaling must still open.
      const noRelay = (e.status === 503 && e.code === 'turn-unavailable') || (e.status === 429 && e.code === 'rate-limit');
      if (!noRelay) throw e;
      if (generation !== gen) return false;
      relayOff = true;
      // The server also uses this response for transient provider failures. Retry with a bounded
      // backoff instead of disabling relay for the entire room; the server's issuance budget still applies.
      turnRetryAt = Date.now() + TURN_RETRY_MS[Math.min(turnFailures++, TURN_RETRY_MS.length - 1)];
      // Stale credentials are dropped, so Net falls back to its own STUN list. A set still inside its TTL
      // stays: one failed refresh must not downgrade a live strict-NAT room.
      if (!(config.iceExpiresAt > Date.now())) config.ice = null;
      return false;
    }).finally(() => { if (turnFlight === flight) turnFlight = null; });
    turnFlight = flight; return flight;
  }

  function emit(ev, a, b) { fns.forEach(fn => { try { fn(ev, a, b); } catch (e) { console.warn('[Signal]', e); } }); }

  /* @param o { room, uid, name, host, dex, shiny } */
  function connect(o) {
    const base = G.COOP_CONFIG.signalUrl;
    if (!base) throw new Error('co-op signaling is not configured');
    leave(true);
    uid = o.uid; roomId = o.room; want = true; tries = 0;
    const config = G.COOP_CONFIG, q = new URLSearchParams({ v: config.build || '', p: '1' });
    // Only the historical stand model uses query identity. The production service ignores it.
    // T025 A1 (server switch COOP_A1_HANDOFF, default OFF): this client can carry or follow a run after its leader leaves.
    if (config.a1Handoff === true) q.set('a1', 'coop-a1/1');
    if (config.standIdentity === true) {
      q.set('uid', o.uid); q.set('name', o.name || o.uid); q.set('dex', String(o.dex || 25)); q.set('shiny', o.shiny ? '1' : '0');
      if (o.host) q.set('host', '1');
    }
    if (relayMode()) {
      if (!o.uid || typeof o.uid !== 'string') throw new Error('co-op relay identity unavailable');
      q.set('uid', o.uid);  // server verifies against the authenticated session
      const target = new URL(base, location.href);
      if (target.protocol === 'https:' || target.protocol === 'http:') target.protocol = target.protocol.replace('http','ws');
      const same = new URL(location.href); same.protocol = same.protocol.replace('http','ws');
      if (!/^wss?:$/.test(target.protocol) || target.origin !== same.origin || target.username || target.password) throw new Error('co-op relay must be same-origin');
      url = target.origin + target.pathname.replace(/\/?$/, '/') + encodeURIComponent(o.room) + '?' + q;
    } else url = base.replace(/\/?$/, '/') + encodeURIComponent(o.room) + '?' + q;
    const gen = generation;
    if (relayMode() || config.standIdentity === true) dial();
    // The continuation reads globals (relayOff, url, ws), so it may only act for the attempt that started it:
    // a credential answer that arrives after Leave or after a replacement room must not dial at all.
    else loadTurn(gen).then(ok => { if (generation === gen && (ok || relayOff)) dial(); }).catch(e => { if (generation === gen) { want = false; emit('closed', e.message); } });
  }

  function dial() {
    clearTimeout(timer);
    if (!want) return;
    if (!relayMode() && (!relayOff || Date.now() >= turnRetryAt) && G.COOP_CONFIG.standIdentity !== true && G.COOP_CONFIG.iceExpiresAt < Date.now() + 60000) {
      const gen = generation;
      loadTurn(gen).then(ok => { if (generation === gen && (ok || relayOff)) dial(); }).catch(() => { if (gen === generation) retry(); });
      return;
    }
    // One owned socket at a time: a dial that still finds an older socket closes it instead of orphaning it,
    // so Leave can always retire every transport this client opened.
    if (ws) { const old = ws; ws = null; try { old.close(); } catch (e) { /* Already closed. */ } }
    let s;
    try { s = new WebSocket(url); } catch (e) { retry(); return; }
    ws = s;
    s.onopen = () => {
      if (ws !== s) return;
      relayAuthorized = false;
      stats.opens++; tries = 0; lastPong = Date.now();
      emit('state', 'open');
      while (!relayMode() && out.length && s.readyState === 1) { s.send(out.shift()); stats.sent++; }
      clearInterval(pingT);
      pingT = setInterval(() => {
        if (ws !== s) return;
        if (Date.now() - lastPong > DEAD_MS) { try { s.close(); } catch (e) { /* Ignored. */ } lost(s); return; }
        if (!relayMode() && G.COOP_CONFIG.standIdentity !== true && Date.now() >= turnRetryAt && (relayOff || G.COOP_CONFIG.iceExpiresAt < Date.now() + 300000)) loadTurn(generation).catch(() => { /* Retry before the next repair. Existing P2P channels stay open. */ });
        try { s.send(JSON.stringify({ t: 'ping', at: Date.now() })); } catch (e) { /* Ignored. */ }
      }, PING_MS);
    };
    s.onmessage = e => {
      if (ws !== s) return;
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (!m) return;
      stats.recv++;
      lastPong = Date.now();
      if (m.t === 'hello') {
        if (relayMode() && (m.uid !== uid || typeof m.host !== 'string' || !m.host)) { want=false; relayAuthorized=false; emit('closed','identity-mismatch'); try{s.close()}catch{} return; }
        uid = m.uid; host = m.host; epoch = m.epoch;
        relayAuthorized = relayMode();
        emit('hello', m);
        while (relayMode() && out.length && s.readyState === 1) { s.send(out.shift()); stats.sent++; }
      }
      else if (m.t === 'members' && (!relayMode() || relayAuthorized)) { host = m.host; members = m.m || []; run = m.run || null; region = typeof m.region === 'string' ? m.region : null; emit('members', members, host); }
      else if (m.t === 'a1-world' || m.t === 'a1-ack' || m.t === 'a1-error' || m.t === 'a1-enc-ack') emit('a1', m);
      else if (m.t === 'sig' && (!relayMode() || relayAuthorized)) emit('sig', m.f, m.d);
      else if (m.t === 'relay' && relayMode() && relayAuthorized && typeof m.f === 'string' && (m.channel==='ctl'||m.channel==='state') && typeof m.d==='string' && m.d.length<=262144) emit('relay',m.f,{channel:m.channel,data:m.d});
      else if (m.t === 'closed') { want = false; relayAuthorized=false; emit('closed', m.why); }
    };
    s.onclose = () => lost(s);
    s.onerror = () => { /* onclose follows. */ };
  }

  function lost(s) {
    if (ws !== s) return;
    ws = null; relayAuthorized = false; clearInterval(pingT);
    stats.drops++;
    emit('state', want ? 'reconnecting' : 'closed');
    retry();
  }

  function retry() {
    if (!want) return;
    timer = setTimeout(dial, BACKOFF[Math.min(tries++, BACKOFF.length - 1)]);
  }

  function raw(obj) {
    const text = JSON.stringify(obj);
    if (ws && ws.readyState === 1 && (!relayMode() || relayAuthorized)) { ws.send(text); stats.sent++; return; }
    out.push(text); stats.queued++;
    while (out.length > QMAX) out.shift();
  }

  function leave(silent) {
    generation++;
    turnFlight = null; roomId = null; relayOff = false; relayAuthorized = false;
    turnRetryAt = 0; turnFailures = 0;
    if (ws && ws.readyState === 1 && !silent) { try { ws.send(JSON.stringify({ t: 'leave' })); } catch (e) { /* Ignored. */ } }
    want = false; clearTimeout(timer); clearInterval(pingT);
    if (ws) { const s = ws; ws = null; try { s.close(); } catch (e) { /* Ignored. */ } }
    out.length = 0; members = []; host = null; run = null;
  }

  return {
    connect, leave,
    ensureTurn() {
      if (relayMode() || !want || !roomId) return Promise.resolve(false);
      if (G.COOP_CONFIG.iceExpiresAt > Date.now() + 60000) return Promise.resolve(true);
      return loadTurn(generation);
    },
    create(options) { return api('rooms', { ...options, v: G.COOP_CONFIG.build, p: 1 }); },
    join(room, options) { return api('room/' + encodeURIComponent(room) + '/join', { ...options, v: G.COOP_CONFIG.build, p: 1 }); },
    joinByCode(code, options) { return api('join', { ...options, code, v: G.COOP_CONFIG.build, p: 1 }); },
    invite(room, other) { return api('room/' + encodeURIComponent(room) + '/invite', { uid: other }); },
    leaveRoom(room) { return api('room/' + encodeURIComponent(room) + '/leave', {}); },
    send(to, d) {
      if (!relayMode()) { raw({ t: 'sig', to, d }); return; }
      // Never queue a stale offer or a repair against a disconnected socket.
      if (!relayAuthorized || !ws || ws.readyState !== 1 || ws.bufferedAmount > 1024*1024) throw new Error('co-op relay unavailable');
      ws.send(JSON.stringify({t:'sig',to,d})); stats.sent++;
    },
    relay(to, channel, d) {
      if (!relayMode() || !relayAuthorized || !ws || ws.readyState!==1 || ws.bufferedAmount>1024*1024 || typeof d!=='string' || d.length>262144 || (channel!=='ctl' && channel!=='state')) return false;
      try {const bytes=new TextEncoder(),text=JSON.stringify({t:'relay',to,channel,d});if(bytes.encode(d).length>262144||bytes.encode(text).length>524288)return false;ws.send(text);stats.sent++;return true;}catch{return false;}
    },
    get relayOnline() { return relayMode() && relayAuthorized && !!ws && ws.readyState===1; },
    get relayBufferedAmount() { return ws?.bufferedAmount||0; },
    info(dex, shiny) { raw({ t: 'info', dex, shiny: !!shiny }); },
    // A1 world, world request and run leave to the room object; never queued past a socket loss (a newer one follows).
    a1(obj) { if (!ws || ws.readyState !== 1) return false; try { ws.send(JSON.stringify(obj)); stats.sent++; return true; } catch (e) { return false; } },
    on(fn) { fns.add(fn); }, off(fn) { fns.delete(fn); },
    get uid() { return uid; }, get host() { return host; }, get members() { return members; }, get run() { return run; }, get region() { return region; },
    get online() { return !!ws && ws.readyState === 1; }, get epoch() { return epoch; },
    // The room service said it has no relay: signaling is up, WebRTC must find a direct path.
    get relayUnavailable() { return relayOff; },
    stats
  };
})();
