// ===================================================================
//  MOLÍ · 🎨 CANVA EN LA PROYECCIÓN (sólo la docente)
//  «Conectar con Canva» abre la ventana de login de Canva; después Molí muestra la cuadrícula de sus presentaciones
//  (miniatura y nombre) y, al elegir una, la proyecta a pantalla completa, diapositiva por diapositiva.
//  Canva no documenta mostrar una presentación dentro de otra web, así que cada diapositiva se exporta como imagen (JPG):
//  ⚠️ las animaciones, transiciones y videos de Canva NO se ven; sí el diseño de cada diapositiva.
//  Todo pasa por el Worker de canva/worker (ahí vive el client secret). Prueba sin Canva: ?canvamock=1
//  CanvaMoli.abrir() · CanvaMoli.activo() · CanvaMoli.mover(±1)
// ===================================================================
(function () {
  const API = (window.CANVA_API || 'https://moli-canva.TU-USUARIO.workers.dev').replace(/\/$/, '');
  const MOCK = /[?&]canvamock=1/.test(location.search);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const S = { conectado: null, items: [], cont: null, q: '', cargando: false, V: null };
  let P = null, VW = null;

  // ---------- comunicación con el Worker ----------
  async function llamar(ruta, init = {}) {
    if (MOCK) return mock(ruta, init);
    const tk = window.Docente && await Docente.token(); if (!tk) throw new Error('AUTH');
    const r = await fetch(API + ruta, { ...init, headers: { 'Authorization': 'Bearer ' + tk, ...(init.body ? { 'Content-Type': 'application/json' } : {}) } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'HTTP ' + r.status); e.status = r.status; e.retry = +j.retry || 0; throw e; }
    return j;
  }
  // datos de mentira para probar la pantalla sin Canva
  const colores = ['#2563eb', '#db2777', '#16a34a', '#ea580c', '#7c3aed'];
  function lamina(t, k, w = 960, h = 540) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = colores[k % 5]; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold ' + (h / 9) + 'px sans-serif'; g.fillText(t, w / 2, h / 2); return c.toDataURL('image/jpeg', .8);
  }
  async function mock(ruta, init) {
    await wait(300);
    if (ruta === '/canva/status') return { connected: LS('mock') === '1' };
    if (ruta === '/canva/start') { LS('mock', '1'); return { url: 'about:blank' }; }
    if (ruta === '/canva/disconnect') { LS('mock', '0'); return { ok: true }; }
    if (ruta.startsWith('/canva/designs')) return { items: ['La célula', 'Microorganismos en acción', 'Sistema reproductor', 'Método científico'].map((t, i) => ({ id: 'D' + i + 'xxxxxx', title: t, thumb: lamina(t, i, 320, 180), w: 320, h: 180, pages: 5 })), continuation: null };
    if (ruta === '/canva/export') return { id: 'mockjob123', status: 'in_progress' };
    if (ruta.startsWith('/canva/export/')) { const t = (S.V && S.V.title) || 'Diapositiva'; return { status: 'success', urls: [1, 2, 3, 4, 5].map(n => lamina(t + ' · ' + n, n)) }; }
    return {};
  }
  function LS(k, v) { try { if (v === undefined) return localStorage.getItem('moli2:canva:' + k); localStorage.setItem('moli2:canva:' + k, v); } catch (e) {} }

  // ---------- estilos ----------
  const css = document.createElement('style');
  css.textContent = `#cvPanel{position:fixed;inset:0;z-index:90;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,.6);font-family:"Trebuchet MS",system-ui,sans-serif}
  #cvPanel.on{display:flex}#cvPanel .cp{width:min(94vw,980px);max-height:92vh;display:flex;flex-direction:column;background:#fff;border:3px solid #2b2547;border-radius:22px;box-shadow:0 10px 0 rgba(43,37,71,.25),0 24px 60px rgba(0,0,0,.4);overflow:hidden}
  #cvPanel .ch{display:flex;align-items:center;gap:10px;padding:12px 16px;background:linear-gradient(90deg,#7c3aed,#06b6d4);color:#fff}#cvPanel .ch b{font-size:20px;flex:1}
  #cvPanel button{font:900 14px "Trebuchet MS",system-ui,sans-serif;border:0;border-radius:999px;padding:9px 16px;cursor:pointer}
  #cvPanel .cx{background:rgba(255,255,255,.25);color:#fff;width:36px;height:36px;padding:0}#cvPanel .cbtn{background:#fff;color:#5b21b6;box-shadow:0 3px 0 rgba(0,0,0,.25)}
  #cvPanel .cb{padding:14px 16px;overflow:auto}#cvPanel .cmsg{text-align:center;color:#334155;padding:30px 10px;line-height:1.5}
  #cvPanel .cgo{background:linear-gradient(180deg,#8b5cf6,#6d28d9);color:#fff;font-size:18px;padding:14px 26px;box-shadow:0 4px 0 #4c1d95}
  #cvPanel .cq{display:flex;gap:8px;margin-bottom:12px}#cvPanel .cq input{flex:1;border:2px solid #cbd5e1;border-radius:12px;padding:9px 12px;font:600 15px system-ui}
  #cvPanel .cg{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px}
  #cvPanel .cd{border:2px solid #cbd5e1;border-radius:14px;overflow:hidden;background:#f8fafc;text-align:left;padding:0;cursor:pointer;box-shadow:0 3px 0 #cbd5e1}#cvPanel .cd:hover{border-color:#7c3aed}
  #cvPanel .cd img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;background:#e2e8f0}#cvPanel .cd span{display:block;padding:8px 10px;font:800 13px/1.25 system-ui;color:#1e293b}#cvPanel .cd small{display:block;padding:0 10px 8px;color:#64748b;font:600 12px system-ui}
  #cvPanel .cnota{font-size:12px;color:#64748b;padding:8px 16px;border-top:1px solid #e2e8f0;background:#f8fafc}
  #cvView{position:fixed;inset:0;z-index:95;display:none;background:#000;color:#fff;font-family:"Trebuchet MS",system-ui,sans-serif;user-select:none}#cvView.on{display:block}
  #cvView img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}#cvView .vc{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;gap:12px;padding:12px;background:linear-gradient(transparent,rgba(0,0,0,.65));opacity:0;transition:opacity .3s}
  #cvView:hover .vc,#cvView.ver .vc{opacity:1}#cvView button{border:0;border-radius:999px;background:rgba(255,255,255,.9);color:#1e293b;font:900 18px system-ui;min-width:44px;height:44px;padding:0 14px;cursor:pointer}
  #cvView .vn{font:800 15px system-ui;min-width:70px;text-align:center}#cvView .vx{position:absolute;top:12px;right:12px;opacity:.85}#cvView .vl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:800 20px system-ui;background:#0f172a}`;
  document.head.appendChild(css);

  // ---------- panel: conectar y elegir ----------
  function montar() {
    if (P) return P;
    P = document.createElement('div'); P.id = 'cvPanel';
    P.innerHTML = '<div class="cp"><div class="ch"><b>🎨 Mis presentaciones de Canva</b><button class="cbtn" data-c="off" hidden>Desconectar</button><button class="cx" data-c="x" aria-label="Cerrar">✕</button></div><div class="cb"></div><div class="cnota">ℹ️ Cada diapositiva se muestra como imagen: las animaciones y los videos de Canva no se reproducen.</div></div>';
    document.body.appendChild(P);
    P.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-c]');
      if (e.target === P || (b && b.dataset.c === 'x')) return cerrar();
      if (!b) return; const k = b.dataset.c;
      if (k === 'on') conectar(); else if (k === 'off') desconectar(); else if (k === 'buscar') { S.q = P.querySelector('input').value.trim(); cargar(true); } else if (k === 'mas') cargar(false);
      else if (k === 'ver') { const d = S.items.find(x => x.id === b.dataset.id); if (d) proyectar(d); } });
    ['keydown', 'keyup', 'keypress'].forEach(t => P.addEventListener(t, e => { e.stopPropagation(); if (t === 'keydown') { if (e.key === 'Escape') cerrar(); else if (e.key === 'Enter' && e.target.tagName === 'INPUT') { S.q = e.target.value.trim(); cargar(true); } } }));
    ['pointerdown', 'pointerup'].forEach(t => P.addEventListener(t, e => e.stopPropagation()));
    return P;
  }
  const cuerpo = () => P.querySelector('.cb');
  const mensaje = h => { cuerpo().innerHTML = '<div class="cmsg">' + h + '</div>'; };
  function pintar() {
    P.querySelector('[data-c="off"]').hidden = !S.conectado;
    if (!S.conectado) return mensaje('Conecta tu cuenta de Canva para proyectar tus presentaciones.<br><br><button class="cgo" data-c="on">🎨 Conectar con Canva</button><br><br><small>Se abrirá una ventana de Canva. Inicia sesión con tu cuenta y autoriza a Molí. Solo verás tus propios diseños.</small>');
    cuerpo().innerHTML = `<div class="cq"><input type="search" placeholder="Buscar por nombre…" value="${esc(S.q)}" maxlength="100"><button class="cbtn" style="background:#ede9fe" data-c="buscar">🔎</button></div>` +
      (S.items.length ? `<div class="cg">${S.items.map(d => `<button class="cd" data-c="ver" data-id="${esc(d.id)}"><img src="${esc(d.thumb || '')}" alt="" loading="lazy"><span>${esc(d.title)}</span>${d.pages ? `<small>${d.pages} diapositivas</small>` : ''}</button>`).join('')}</div>` : '<div class="cmsg">No encontré presentaciones' + (S.q ? ' con ese nombre' : ' en tu Canva') + '.</div>') +
      (S.cont ? '<div class="cmsg"><button class="cbtn" style="background:#ede9fe" data-c="mas">Ver más</button></div>' : '');
  }
  function errorMsg(e) {
    if (e.message === 'AUTH') return '🔐 Entra a Molí con tu cuenta de docente (fotocheck → «Conectar mi cuenta») y vuelve a intentar.';
    if (e.status === 429) return '⏳ Canva pidió esperar un momento. Intenta de nuevo en ' + (e.retry || 30) + ' segundos.';
    return '📶 No pude hablar con Canva. Revisa tu internet y vuelve a intentar.';
  }
  async function cargar(desde0) {
    if (S.cargando) return; S.cargando = true;
    if (desde0) { S.items = []; S.cont = null; mensaje('⏳ Cargando tus presentaciones…'); }
    try { const j = await llamar('/canva/designs?' + new URLSearchParams({ ...(S.q ? { q: S.q } : {}), ...(!desde0 && S.cont ? { continuation: S.cont } : {}) }));
      S.items = desde0 ? j.items : S.items.concat(j.items); S.cont = j.continuation; pintar(); }
    catch (e) { if (e.status === 401 && e.message === 'not_connected') { S.conectado = false; pintar(); } else mensaje(errorMsg(e) + '<br><br><button class="cbtn" style="background:#ede9fe" data-c="buscar">Reintentar</button>'); }
    finally { S.cargando = false; }
  }
  async function conectar() {
    const w = MOCK ? null : window.open('', 'canva-login', 'width=520,height=740');    // se abre ya (con el clic) para que no lo bloquee el navegador
    if (!MOCK && !w) return mensaje('🚫 El navegador bloqueó la ventana. Permite las ventanas emergentes de Molí y vuelve a intentar.<br><br><button class="cgo" data-c="on">🎨 Conectar con Canva</button>');
    try { if (w) w.document.write('<p style="font:16px system-ui;text-align:center;margin-top:40px">⏳ Abriendo Canva…</p>');
      const j = await llamar('/canva/start'); if (w) w.location.href = j.url; mensaje('⏳ Esperando que inicies sesión y autorices en la ventana de Canva…');
      const ok = await new Promise(res => { const orig = MOCK ? '' : new URL(API).origin, t0 = Date.now();
        const h = e => { if ((MOCK || e.origin === orig) && e.data && e.data.canva) { clearInterval(iv); removeEventListener('message', h); res(e.data.canva === 'ok'); } };
        const iv = setInterval(() => { if (MOCK || (w && w.closed) || Date.now() - t0 > 600000) { clearInterval(iv); removeEventListener('message', h); res(MOCK || null); } }, 800);
        addEventListener('message', h); });
      if (ok === false) return mensaje('⚠️ Canva no completó la conexión. Inténtalo de nuevo.<br><br><button class="cgo" data-c="on">🎨 Conectar con Canva</button>');
      const st = await llamar('/canva/status'); S.conectado = !!st.connected; if (S.conectado) { pintar(); cargar(true); } else pintar();
    } catch (e) { if (w) w.close(); mensaje(errorMsg(e)); }
  }
  async function desconectar() { if (!confirm('¿Desconectar tu cuenta de Canva de Molí?')) return; try { await llamar('/canva/disconnect', { method: 'POST' }); } catch (e) {} S.conectado = false; S.items = []; pintar(); }

  // ---------- visor: pantalla completa, diapositiva por diapositiva ----------
  function visor() {
    if (VW) return VW;
    VW = document.createElement('div'); VW.id = 'cvView';
    VW.innerHTML = '<img alt=""><div class="vl"></div><button class="vx" data-v="x" aria-label="Cerrar">✕</button><div class="vc"><button data-v="-1" aria-label="Anterior">‹</button><span class="vn"></span><button data-v="1" aria-label="Siguiente">›</button><button data-v="fs" aria-label="Pantalla completa">⛶</button></div>';
    document.body.appendChild(VW);
    VW.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-v]');
      if (b) { const k = b.dataset.v; if (k === 'x') return cerrarVisor(); if (k === 'fs') return pantalla(); return mover(+k); }
      mover(e.clientX < innerWidth * 0.3 ? -1 : 1); });
    let x0 = null; VW.addEventListener('pointerdown', e => { x0 = e.clientX; }); VW.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 60) { mover(e.clientX < x0 ? 1 : -1); } x0 = null; });
    return VW;
  }
  const pantalla = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (VW.requestFullscreen) VW.requestFullscreen().catch(() => {}); };
  function ver() {
    const V = S.V; if (!V || !V.urls) return; const im = VW.querySelector('img'); im.src = V.urls[V.i]; VW.querySelector('.vn').textContent = (V.i + 1) + ' / ' + V.urls.length;
    for (const k of [V.i + 1, V.i - 1]) if (V.urls[k]) new Image().src = V.urls[k];                  // la siguiente ya queda cargada
  }
  function mover(d) { const V = S.V; if (!V || !V.urls) return true; const n = V.i + d; if (n >= 0 && n < V.urls.length) { V.i = n; ver(); } return true; }
  async function proyectar(d) {
    visor(); S.V = { id: d.id, title: d.title, i: 0, urls: null }; VW.classList.add('on', 'ver'); const L = VW.querySelector('.vl'); L.style.display = 'flex'; L.textContent = '⏳ Preparando «' + d.title + '»…';
    VW.querySelector('img').removeAttribute('src');
    if (!MOCK && VW.requestFullscreen && !document.fullscreenElement) VW.requestFullscreen().catch(() => {});
    try { const j = await llamar('/canva/export', { method: 'POST', body: JSON.stringify({ design_id: d.id }) }); let st = j;
      for (let n = 0; n < 60 && st.status === 'in_progress'; n++) { await wait(1500); if (!S.V || S.V.id !== d.id) return; st = await llamar('/canva/export/' + encodeURIComponent(j.id)); }
      if (st.status !== 'success' || !st.urls || !st.urls.length) throw Object.assign(new Error('export'), { det: st.error && st.error.code });
      S.V.urls = st.urls; L.style.display = 'none'; ver(); setTimeout(() => VW.classList.remove('ver'), 2500); }
    catch (e) { L.innerHTML = esc(e.det === 'license_required' ? '⚠️ Esta presentación usa elementos premium de Canva que tu cuenta no tiene.' : e.det === 'approval_required' ? '⚠️ Esta presentación necesita aprobación en Canva antes de exportarse.' : errorMsg(e)) + '<br><br><button data-v="x">Cerrar</button>'; }
  }
  function cerrarVisor() { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (VW) VW.classList.remove('on'); S.V = null; }
  addEventListener('keydown', e => { if (!activo()) return; const k = e.key;
    const d = /^(ArrowRight|PageDown| )$/.test(k) ? 1 : /^(ArrowLeft|PageUp)$/.test(k) ? -1 : 0;
    if (d) { e.preventDefault(); e.stopImmediatePropagation(); mover(d); } else if (k === 'Escape') { e.stopImmediatePropagation(); cerrarVisor(); } else if (k === 'f' || k === 'F') pantalla(); }, true);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && VW && VW.classList.contains('on') && S.V && S.V.urls == null && false) cerrarVisor(); });

  // ---------- público ----------
  const activo = () => !!(VW && VW.classList.contains('on'));
  async function abrir() {
    montar(); P.classList.add('on'); mensaje('⏳ Revisando tu conexión con Canva…');
    try { const st = await llamar('/canva/status'); S.conectado = !!st.connected; } catch (e) { S.conectado = false; if (e.message === 'AUTH') return mensaje(errorMsg(e)); }
    pintar(); if (S.conectado) cargar(true);
  }
  function cerrar() { if (P) P.classList.remove('on'); }
  window.CanvaMoli = { abrir, activo, mover };
})();
