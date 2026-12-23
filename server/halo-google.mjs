/* OAuth core adapted from PokéTide server/pt-cloud.js at 9148ca1c4bf37b126839cf6bd6e33936bdfe0d55.
 * PokéTide by Mnilax (https://x.com/Mnilax). Original repository: https://github.com/Mnilax/poketide
 * See repository LICENSE. Halo adaptation isolates Google-only auth from unavailable upstream optional services.
 * No Google tokens, subject, name, email or other profile attributes are kept. */
export const GOOGLE_ENDPOINTS = Object.freeze({
  auth: 'https://accounts.google.com/o/oauth2/v2/auth',
  token: 'https://oauth2.googleapis.com/token',
  jwks: 'https://www.googleapis.com/oauth2/v3/certs'
});
export const GOOGLE_ISSUERS = Object.freeze(['https://accounts.google.com', 'accounts.google.com']);
export const CALLBACK_PATH = '/api/auth/google/callback';
export const MAX_SAVE_BYTES = 512 * 1024;
const OAUTH_TTL_MS = 10 * 60 * 1000, SESSION_TTL_MS = 90 * 24 * 3600 * 1000, DEVICE_TTL_S = 400 * 24 * 3600, CLOCK_SKEW_S = 300;

const enc = new TextEncoder(), dec = new TextDecoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const b64url = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64url = t => {
  if (typeof t !== 'string' || !/^[A-Za-z0-9_-]*$/.test(t)) throw Error('base64url');
  const s = atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};
const random = n => crypto.getRandomValues(new Uint8Array(n));
const sha256 = async v => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof v === 'string' ? enc.encode(v) : v));
const hmacKey = (raw, usage) => crypto.subtle.importKey('raw', enc.encode(raw), { name: 'HMAC', hash: 'SHA-256' }, false, usage);
const hmac = async (key, v) => new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(key, ['sign']), enc.encode(v)));
const flag = v => v === true || String(v ?? '').trim().toLowerCase() === 'true';
const secretOk = v => typeof v === 'string' && v.length >= 32;
const fail = (code, status) => { throw Object.assign(new Error(code), { code, status }); };

export async function googleIdentity(sub, secret) {
  if (typeof sub !== 'string' || !sub || sub.length > 255) fail('token', 401);
  if (!secretOk(secret)) fail('disabled', 503);
  return 'google_' + hex(await hmac(secret, 'google-sub:' + sub));
}
export async function pkcePair() { const verifier = b64url(random(32)); return { verifier, challenge: b64url(await sha256(verifier)) }; }

const jwksCache = new Map();
export const resetKeyCache = () => jwksCache.clear();
async function googleKeys(url, fetchImpl, { refresh = false, now = Date.now() } = {}) {
  const c = jwksCache.get(url);
  if (c && !refresh && c.until > now) return c.keys;
  if (c && refresh && c.fetchedAt > now - 60000) return c.keys;      // At most one forced refresh a minute.
  const r = await fetchImpl(url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!r || !r.ok) fail('unavailable', 502);
  const body = await r.json().catch(() => null);
  const keys = Array.isArray(body?.keys) ? body.keys.filter(k => k?.kty === 'RSA' && typeof k.n === 'string' && typeof k.e === 'string' && typeof k.kid === 'string') : [];
  const age = Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '')?.[1]);
  jwksCache.set(url, { keys, fetchedAt: now, until: now + Math.min(86400, Number.isFinite(age) ? age : 3600) * 1000 });
  return keys;
}
/* Verify a Google ID token and return only its sub. Every failure is the same short code. */
export async function verifyIdToken(idToken, { clientId, nonce, jwksUrl = GOOGLE_ENDPOINTS.jwks, fetchImpl = globalThis.fetch, now = Date.now() }) {
  const bad = () => fail('token', 401);
  if (typeof idToken !== 'string' || idToken.length > 8192) bad();
  const parts = idToken.split('.'); if (parts.length !== 3) bad();
  let header, claims, sig;
  try { header = JSON.parse(dec.decode(fromB64url(parts[0]))); claims = JSON.parse(dec.decode(fromB64url(parts[1]))); sig = fromB64url(parts[2]); } catch { bad(); }
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || header.crit !== undefined) bad();
  let jwk = (await googleKeys(jwksUrl, fetchImpl, { now })).find(k => k.kid === header.kid);
  if (!jwk) jwk = (await googleKeys(jwksUrl, fetchImpl, { refresh: true, now })).find(k => k.kid === header.kid);
  if (!jwk) bad();
  let ok = false;
  try {
    const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, enc.encode(parts[0] + '.' + parts[1]));
  } catch { ok = false; }
  if (!ok) bad();
  const nowS = Math.floor(now / 1000), aud = Array.isArray(claims?.aud) ? claims.aud : [claims?.aud];
  if (!GOOGLE_ISSUERS.includes(claims?.iss)) bad();
  if (!clientId || !aud.includes(clientId) || (aud.length > 1 && claims.azp !== clientId)) bad();
  if (claims.azp !== undefined && claims.azp !== clientId) bad();
  if (!Number.isFinite(claims.exp) || claims.exp <= nowS - 30) bad();
  if (!Number.isFinite(claims.iat) || claims.iat > nowS + CLOCK_SKEW_S) bad();
  if (typeof nonce !== 'string' || !nonce || claims.nonce !== nonce) bad();
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255) bad();
  return claims.sub;
}
async function exchangeCode(cfg, code, verifier, fetchImpl) {
  const r = await fetchImpl(cfg.endpoints.token, {
    method: 'POST', signal: AbortSignal.timeout(8000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ code, client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: cfg.redirectUri, grant_type: 'authorization_code', code_verifier: verifier }).toString()
  }).catch(() => null);
  if (!r) fail('unavailable', 502);
  if (!r.ok) fail(r.status >= 500 ? 'unavailable' : 'token', r.status >= 500 ? 502 : 401);
  const body = await r.json().catch(() => null);
  if (typeof body?.id_token !== 'string') fail('token', 401);
  return body.id_token;                                     // Access and refresh tokens are discarded here.
}

export async function seal(secret, purpose, payload) {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  return body + '.' + b64url(await hmac(secret, `halo-${purpose}:${body}`));
}
export async function unseal(secret, purpose, value, now = Date.now()) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  const [body, mac] = value.split('.');
  if (!body || !mac) return null;
  let ok = false;
  try { ok = await crypto.subtle.verify('HMAC', await hmacKey(secret, ['verify']), fromB64url(mac), enc.encode(`halo-${purpose}:${body}`)); } catch { ok = false; }
  if (!ok) return null;
  try { const p = JSON.parse(dec.decode(fromB64url(body))); return p && p.e > now ? p : null; } catch { return null; }
}
const cookieName = (cfg, base) => cfg.secure ? `__Host-${base}` : base;
export function readCookie(header, name) {
  for (const part of String(header || '').split(/;\s*/)) { const i = part.indexOf('='); if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1); }
  return null;
}
const setCookie = (cfg, base, value, maxAge) => `${cookieName(cfg, base)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${cfg.secure ? '; Secure' : ''}`;
const clearCookie = (cfg, base) => setCookie(cfg, base, '', 0);

function respond(status, body, cookies = [], extra = {}) {
  const h = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra });
  for (const c of cookies) h.append('Set-Cookie', c);
  if (body === null) return new Response(null, { status, headers: h });
  h.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers: h });
}
const back = (params, cookies = [], path = '/') => respond(302, null, cookies, { Location: path + (path.includes('?') ? '&' : '?') + new URLSearchParams({ login: 'google', ...params }).toString() });
const originOf = request => { try { return new URL(request.url).origin; } catch { return ''; } };

// ---------- routes ----------

export function haloConfig(env) {
  const origin = String(env.PUBLIC_ORIGIN || '').trim();
  let originOk = false;
  try { const u = new URL(origin); originOk = u.origin === origin && u.protocol === 'https:'; } catch {}
  const get = k => String(env[k] || '').trim();
  const cfg = {
    enabled: flag(env.GOOGLE_LOGIN) && originOk && !!get('GOOGLE_CLIENT_ID') &&
      !!get('GOOGLE_CLIENT_SECRET') && secretOk(get('GOOGLE_ID_SECRET')) &&
      secretOk(get('SESSION_SECRET')),
    origin, secure: true, endpoints: GOOGLE_ENDPOINTS,
    clientId: get('GOOGLE_CLIENT_ID'), clientSecret: get('GOOGLE_CLIENT_SECRET'),
    idSecret: get('GOOGLE_ID_SECRET'), sessionSecret: get('SESSION_SECRET'),
    redirectUri: originOk ? origin + CALLBACK_PATH : null
  };
  return cfg;
}
const onOrigin = (cfg, req) => cfg.enabled && originOf(req) === cfg.origin;
const stateCookie = (cfg, request, name) => readCookie(request.headers.get('Cookie'), cookieName(cfg, name));
export async function startGoogle(request, cfg, {now = Date.now()} = {}) {
  if (!onOrigin(cfg, request)) return back({status:'error',reason:'disabled'});
  let device = stateCookie(cfg, request, 'halo_device');
  const cookies = [];
  if (!/^[a-f0-9]{64}$/.test(device || '')) {
    device = hex(random(32)); cookies.push(setCookie(cfg,'halo_device',device,DEVICE_TTL_S));
  }
  const state = b64url(random(32)), nonce = b64url(random(16)), {verifier, challenge} = await pkcePair();
  const sealed = await seal(cfg.sessionSecret,'oauth',{s:state,v:verifier,n:nonce,d:hex(await sha256('halo-device:'+device)),e:now+OAUTH_TTL_MS});
  cookies.push(setCookie(cfg,'halo_oauth',sealed,OAUTH_TTL_MS/1000));
  const target = new URL(cfg.endpoints.auth);
  for (const [k,v] of Object.entries({client_id:cfg.clientId,redirect_uri:cfg.redirectUri,response_type:'code',scope:'openid',state,nonce,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'})) target.searchParams.set(k,v);
  return respond(302,null,cookies,{Location:target.toString()});
}
export async function callbackGoogle(request,cfg,store,{fetchImpl=globalThis.fetch,now=Date.now()}={}) {
  const clear=clearCookie(cfg,'halo_oauth'), error=reason=>back({status:'error',reason},[clear]);
  if (!onOrigin(cfg,request)) return error('disabled');
  const url=new URL(request.url), saved=await unseal(cfg.sessionSecret,'oauth',stateCookie(cfg,request,'halo_oauth'),now);
  if (!saved || url.searchParams.get('state') !== saved.s) return error('state');
  const device=stateCookie(cfg,request,'halo_device')||'';
  if (saved.d !== hex(await sha256('halo-device:'+device))) return error('state');
  if (url.searchParams.has('error')) return error('denied');
  const code=url.searchParams.get('code');
  if (!code || code.length>2048) return error('token');
  try {
    const idToken=await exchangeCode(cfg,code,saved.v,fetchImpl);
    const sub=await verifyIdToken(idToken,{clientId:cfg.clientId,nonce:saved.n,jwksUrl:cfg.endpoints.jwks,fetchImpl,now});
    const account=await googleIdentity(sub,cfg.idSecret);
    // A random revocable server-side session supplements upstream HMAC-sealed cookie.
    const sid=hex(random(32)), e=now+SESSION_TTL_MS;
    await revokeSession(cfg,request,store,now);
    store.createSession(hex(await sha256(sid)),account,e,now);
    const token=await seal(cfg.sessionSecret,'session',{a:account,sid,e});
    return back({status:'ok'},[clear,setCookie(cfg,'halo_session',token,SESSION_TTL_MS/1000)]);
  } catch (err) { return error(err.code === 'unavailable' ? 'unavailable' : 'token'); }
}
export async function sessionIdentity(cfg,request,store,now=Date.now()) {
  if (!onOrigin(cfg,request)) return null;
  const s=await unseal(cfg.sessionSecret,'session',stateCookie(cfg,request,'halo_session'),now);
  if (!s || !/^google_[a-f0-9]{64}$/.test(s.a||'') || !/^[a-f0-9]{64}$/.test(s.sid||'')) return null;
  const hash=hex(await sha256(s.sid));
  return store.sessionMatches(hash,s.a,now) ? {account:s.a,hash,scope:hex(await hmac(cfg.idSecret,'halo-account-scope:'+s.a))} : null;
}
export async function revokeSession(cfg,request,store,now=Date.now()) {
  const identity=await sessionIdentity(cfg,request,store,now);
  if (identity) store.dropSession(identity.hash);
}
export async function logoutGoogle(cfg,request,store,now=Date.now()) {
  if (!onOrigin(cfg,request)) return respond(404,{error:'disabled'});
  await revokeSession(cfg,request,store,now);
  return respond(200,{ok:true},[clearCookie(cfg,'halo_session'),clearCookie(cfg,'halo_oauth'),clearCookie(cfg,'halo_device')]);
}
