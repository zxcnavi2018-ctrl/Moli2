// ===================================================================
//  MOLÍ · PUENTE CON CANVA (Cloudflare Worker)
//  OAuth 2.0 con PKCE (app «Canva for your platform»). El client secret vive SOLO aquí (secret de Wrangler).
//  Cada docente se identifica con su token de Firebase (el mismo login de Molí); sus tokens de Canva se guardan
//  CIFRADOS (AES-GCM) en KV bajo su uid, así que cada docente solo ve sus propios diseños.
//
//  Rutas (todas con «Authorization: Bearer <idToken de Firebase>» salvo /canva/callback):
//    GET  /canva/start       -> { url }   URL de login de Canva (se abre en una ventana emergente)
//    GET  /canva/callback    -> (lo llama Canva) guarda los tokens y cierra la ventana
//    GET  /canva/status      -> { connected }
//    GET  /canva/designs     -> { items, continuation }   presentaciones del docente (?q=&continuation=)
//    POST /canva/export      -> { id }    {design_id}  crea la exportación a JPG (una imagen por diapositiva)
//    GET  /canva/export/:id  -> { status, urls }
//    POST /canva/disconnect  -> borra los tokens guardados
//  Documentación usada: canva.dev/docs/apps/rest-apis (authentication, scopes, designs, exports).
// ===================================================================
const API = 'https://api.canva.com/rest/v1';
const AUTHORIZE = 'https://www.canva.com/api/oauth/authorize';
const SCOPES = 'design:meta:read design:content:read';

const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rnd = n => b64u(crypto.getRandomValues(new Uint8Array(n)));

// ---------- CORS ----------
function cors(req, env) {
  const o = req.headers.get('Origin') || '', ok = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const h = { 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Access-Control-Max-Age': '600' };
  if (ok.includes(o)) h['Access-Control-Allow-Origin'] = o;
  return h;
}
const json = (req, env, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req, env) } });

// ---------- quién es el docente: verifica el token de Firebase (RS256) ----------
let JWKS = { at: 0, keys: [] };
async function claves() {
  if (JWKS.keys.length && Date.now() - JWKS.at < 3600e3) return JWKS.keys;
  const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  JWKS = { at: Date.now(), keys: (await r.json()).keys || [] }; return JWKS.keys;
}
async function uidDe(req, env) {
  const m = /^Bearer (.+)$/.exec(req.headers.get('Authorization') || ''); if (!m) return null;
  const [h, p, s] = m[1].split('.'); if (!s) return null;
  try {
    const head = JSON.parse(dec.decode(unb64u(h))), pay = JSON.parse(dec.decode(unb64u(p)));
    if (head.alg !== 'RS256') return null;
    const jwk = (await claves()).find(k => k.kid === head.kid); if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(s), enc.encode(h + '.' + p))) return null;
    if (pay.aud !== env.FIREBASE_PROJECT || pay.iss !== 'https://securetoken.google.com/' + env.FIREBASE_PROJECT || !(pay.exp > Date.now() / 1000) || !pay.sub) return null;
    return pay.sub;
  } catch (e) { return null; }
}

// ---------- tokens de Canva: cifrados en KV ----------
const llave = env => crypto.subtle.importKey('raw', unb64(env.TOKEN_KEY), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function sellar(env, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llave(env), enc.encode(JSON.stringify(obj)));
  return b64(iv) + '.' + b64(ct);
}
async function abrir(env, s) {
  const [iv, ct] = s.split('.');
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await llave(env), unb64(ct))));
}
const guardar = async (env, uid, t) => env.CANVA_KV.put('tok:' + uid, await sellar(env, { a: t.access_token, r: t.refresh_token, e: Date.now() + (t.expires_in || 3600) * 1000 }));

async function pedirToken(env, cuerpo) {
  const r = await fetch(API + '/oauth/token', { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Authorization': 'Basic ' + btoa(env.CANVA_CLIENT_ID + ':' + env.CANVA_CLIENT_SECRET) },
    body: new URLSearchParams(cuerpo) });
  const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || 'token'); e.status = r.status; throw e; } return j;
}
// access token vigente del docente; si venció, se renueva (cada refresh token se usa UNA sola vez: se guarda el nuevo)
async function accesoDe(env, uid) {
  const s = await env.CANVA_KV.get('tok:' + uid); if (!s) return null;
  let t; try { t = await abrir(env, s); } catch (e) { return null; }
  if (Date.now() < t.e - 120000) return t.a;
  try { const n = await pedirToken(env, { grant_type: 'refresh_token', refresh_token: t.r }); await guardar(env, uid, n); return n.access_token; }
  catch (e) { await env.CANVA_KV.delete('tok:' + uid); return null; }    // refresh inválido: debe volver a conectar
}
async function canva(env, uid, ruta, init = {}) {
  const tk = await accesoDe(env, uid); if (!tk) return { status: 401, data: { error: 'not_connected' } };
  const r = await fetch(API + ruta, { ...init, headers: { 'Authorization': 'Bearer ' + tk, ...(init.body ? { 'Content-Type': 'application/json' } : {}) } });
  return { status: r.status, data: await r.json().catch(() => ({})), retry: r.headers.get('Retry-After') };
}

// ---------- rutas ----------
export default {
  async fetch(req, env) {
    const u = new URL(req.url), path = u.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req, env) });

    if (path === '/canva/callback') {                                   // Canva vuelve aquí con ?code&state
      const st = u.searchParams.get('state') || '', code = u.searchParams.get('code'), raw = st && await env.CANVA_KV.get('st:' + st);
      const fin = (ok, msg) => new Response(`<!doctype html><meta charset=utf-8><title>Canva</title><body style="font:16px system-ui;text-align:center;padding:40px"><p>${ok ? '✅ Conectado con Canva. Puedes cerrar esta ventana.' : '⚠️ ' + msg}</p><script>try{opener&&opener.postMessage({canva:${ok ? '"ok"' : '"error"'}},${JSON.stringify(env.APP_ORIGIN)})}catch(e){}${ok ? 'setTimeout(()=>close(),600)' : ''}</script>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
      if (!raw || !code) return fin(false, u.searchParams.get('error_description') || 'La conexión no se completó. Inténtalo de nuevo.');
      await env.CANVA_KV.delete('st:' + st);                              // el state sirve una sola vez
      const { uid, v } = JSON.parse(raw);
      try { const t = await pedirToken(env, { grant_type: 'authorization_code', code, code_verifier: v, redirect_uri: env.REDIRECT_URI }); await guardar(env, uid, t); }
      catch (e) { return fin(false, 'Canva no aceptó la conexión (' + (e.status || 'red') + ').'); }
      return fin(true);
    }

    if (!path.startsWith('/canva/')) return new Response('Molí · puente con Canva', { status: 200 });
    const uid = await uidDe(req, env); if (!uid) return json(req, env, { error: 'auth' }, 401);

    if (path === '/canva/start') {
      const v = rnd(64), st = rnd(32), ch = b64u(await crypto.subtle.digest('SHA-256', enc.encode(v)));
      await env.CANVA_KV.put('st:' + st, JSON.stringify({ uid, v }), { expirationTtl: 600 });
      const url = AUTHORIZE + '?' + new URLSearchParams({ code_challenge: ch, code_challenge_method: 's256', scope: SCOPES, response_type: 'code', client_id: env.CANVA_CLIENT_ID, state: st, redirect_uri: env.REDIRECT_URI });
      return json(req, env, { url });
    }
    if (path === '/canva/status') return json(req, env, { connected: !!await accesoDe(env, uid) });
    if (path === '/canva/disconnect' && req.method === 'POST') { await env.CANVA_KV.delete('tok:' + uid); return json(req, env, { ok: true }); }

    if (path === '/canva/designs') {
      const q = new URLSearchParams({ limit: '50', ownership: 'any', sort_by: 'modified_descending' });
      if (u.searchParams.get('q')) q.set('query', u.searchParams.get('q').slice(0, 255));
      if (u.searchParams.get('continuation')) q.set('continuation', u.searchParams.get('continuation'));
      const r = await canva(env, uid, '/designs?' + q);
      if (r.status !== 200) return json(req, env, { error: r.data.error || r.data.code || 'canva', retry: r.retry }, r.status);
      const items = (r.data.items || []).filter(d => (d.design_types || []).includes('presentation'))   // no hay filtro por tipo en la API: se filtra aquí
        .map(d => ({ id: d.id, title: d.title || 'Sin título', thumb: d.thumbnail && d.thumbnail.url, w: d.thumbnail && d.thumbnail.width, h: d.thumbnail && d.thumbnail.height, pages: d.page_count || null, updated: d.updated_at }));
      return json(req, env, { items, continuation: r.data.continuation || null });
    }

    if (path === '/canva/export' && req.method === 'POST') {
      const b = await req.json().catch(() => ({})); if (!/^[\w-]{6,40}$/.test(b.design_id || '')) return json(req, env, { error: 'design_id' }, 400);
      const r = await canva(env, uid, '/exports', { method: 'POST', body: JSON.stringify({ design_id: b.design_id, format: { type: 'jpg', quality: 90, export_quality: 'regular' } }) });
      if (r.status !== 200) return json(req, env, { error: r.data.error || r.data.code || 'canva', retry: r.retry }, r.status);
      return json(req, env, { id: r.data.job.id, status: r.data.job.status, urls: r.data.job.urls || null });
    }
    const mx = /^\/canva\/export\/([\w-]{8,64})$/.exec(path);
    if (mx) {
      const r = await canva(env, uid, '/exports/' + mx[1]);
      if (r.status !== 200) return json(req, env, { error: r.data.error || r.data.code || 'canva', retry: r.retry }, r.status);
      const j = r.data.job; return json(req, env, { status: j.status, urls: j.urls || null, error: j.error || null });
    }
    return json(req, env, { error: 'not_found' }, 404);
  }
};
