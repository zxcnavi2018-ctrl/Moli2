// ===================================================================
//  MOLÍ 2 · CONTROL REMOTO (como en Molí 1): el celular de la docente maneja la laptop o el proyector.
//  Los dos entran con la misma cuenta de docente (DNI + clave) y se encuentran solos por un canal secreto.
//  También las ANIMACIONES de clase (silencio, tambor, atención, acuerdos, roles, puntos por grupo, final,
//  sorteo y temporizador), ahora con el nuevo Molí 3D.
// ===================================================================
(function () {
  const FB = { projectId: 'ciencia6abcd', apiKey: 'AIzaSyB3IlHEFGkCGtZhPZxV5-a47Pg2mAaIjSM' };
  const BASE = `https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents/remote`;
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toV = v => typeof v === 'number' ? { integerValue: String(Math.round(v)) } : v instanceof Date ? { timestampValue: v.toISOString() } : { stringValue: String(v) };
  const fromV = v => 'integerValue' in v ? +v.integerValue : 'timestampValue' in v ? Date.parse(v.timestampValue) : v.stringValue;
  async function leer(id) { const r = await fetch(`${BASE}/${id}?key=${FB.apiKey}`, { cache: 'no-store' }); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(), o = {}; Object.entries(j.fields || {}).forEach(([k, v]) => o[k] = fromV(v)); return o; }
  async function poner(id, obj) { const ks = Object.keys(obj), q = ks.map(k => 'updateMask.fieldPaths=' + k).join('&');
    const r = await fetch(`${BASE}/${id}?${q}&key=${FB.apiKey}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(ks.map(k => [k, toV(obj[k])])) }) });
    if (!r.ok) throw new Error(r.status === 403 ? 'REGLAS' : 'RED'); }
  const hex32 = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const esCel = () => /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent) || (matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 820);
  const R = { rol: null, c: null, last: 0, t: 0, vivo: false, sAt: 0, sAt0: null };
  async function canal() {
    const me = MD.yo(); if (!me || !me.rcs) throw new Error('CLAVE');
    const p = 'p-' + me.rcs; let d = null; try { d = await leer(p); } catch (e) {}
    let c = d && /^[0-9a-f]{32}$/.test(d.c || '') ? d.c : null;
    if (!c) { c = hex32(); await poner(p, { c, at: new Date() }); await poner('c-' + c, { cmd: '', arg: '', seq: 0, at: new Date() }); await poner('s-' + c, { st: '{}', cfg: '', at: new Date() }); }
    return c;
  }
  function detener() { clearInterval(R.t); R.t = 0; R.rol = null; R.c = null; R.vivo = false; LS.set('moli2:rc:rol', null); pintaChip(); }

  // ---------------- LAPTOP / PROYECTOR: recibe las órdenes ----------------
  async function comoLaptop() {
    detener(); R.c = await canal(); R.rol = 'pc'; LS.set('moli2:rc:rol', 'pc');
    try { const d = await leer('c-' + R.c); R.last = d && +d.seq || 0; } catch (e) {}
    estado(); let n = 0;
    R.t = setInterval(async () => { if (document.hidden) return;
      try { const d = await leer('c-' + R.c); if (d && +d.seq > R.last) { R.last = +d.seq; ejecutar(d.cmd, d.arg || ''); estado(); } } catch (e) {}
      if (++n % 10 === 0) estado(); }, 1000);
    pintaChip();
  }
  let stT = 0;
  function estado() { clearTimeout(stT); stT = setTimeout(() => { if (R.rol !== 'pc') return; const G = window.G; const st = { i: G ? G.TOUR.i : 0, p: puntos(), n: Date.now() % 100000 };
    poner('s-' + R.c, { st: JSON.stringify(st), at: new Date() }).catch(() => {}); }, 300); }
  function ejecutar(cmd, arg) {
    if (window.CanvaMoli && CanvaMoli.activo() && (cmd === 'nx' || cmd === 'pv')) return CanvaMoli.mover(cmd === 'nx' ? 1 : -1);   // 🎨 presentación de Canva en pantalla
    if (window.ComPres && ComPres.abierta() && (cmd === 'nx' || cmd === 'pv')) return ComPres.enviar(cmd);   // presentación de Comunicación abierta: el control la pasa
    const G = window.G; if (!G) return;
    const sh = G.sheet, abierto = sh && sh.style.display === 'block', clic = sel => { const b = sh.querySelector(sel); if (b && !b.disabled) { b.click(); return true; } return false; };
    if (cmd === 'off') { quitarTimer(); puntosReset(); return detener(); }
    if (cmd === 'nx' || cmd === 'pv') { const d = cmd === 'nx' ? 1 : -1;
      if (abierto && (clic(`[data-nav="${d}"]`) || clic(`[data-cv="${d}"]`) || clic(`[data-pp="${d}"]`))) return; return G.go(d); }
    if (cmd === 'ir') { const k = +arg; if (k >= 0 && k < G.STOPS.length && k !== G.TOUR.i) G.go(k - G.TOUR.i); return; }
    if (cmd === 'fs') { const de = document.documentElement; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else de.requestFullscreen && de.requestFullscreen().catch(() => {}); return; }
    if (cmd === 'tm') return +arg ? timer(+arg) : quitarTimer();
    if (cmd === 'an') return animar(arg);
    if (cmd === 'sr') return sorteo(arg);
    if (cmd === 'mx') { G.moli.expr(arg); G.moli.accion('saltar'); setTimeout(() => G.moli.expr('normal'), 2600); }
  }

  // ---------------- CELULAR: el control ----------------
  async function comoCelular() {
    detener(); R.c = await canal(); R.rol = 'phone'; LS.set('moli2:rc:rol', 'phone'); R.sAt0 = null; R.vivo = false;
    const ping = async () => { try { const d = await leer('s-' + R.c); if (d) { if (R.sAt0 == null) R.sAt0 = d.at; else if (d.at !== R.sAt0) { R.vivo = true; R.sAt0 = d.at; } try { R.st = JSON.parse(d.st || '{}'); } catch (e) {} } } catch (e) {} pintaControl(); };
    enviar('pi', ''); ping(); R.t = setInterval(() => { if (!document.hidden) ping(); }, 2500);
    pintaChip(); abrirControl();
  }
  async function enviar(cmd, arg) {
    if (!R.c) return; try { await poner('c-' + R.c, { cmd: String(cmd).slice(0, 10), arg: String(arg || '').slice(0, 60), seq: Date.now(), at: new Date() }); navigator.vibrate && navigator.vibrate(18); }
    catch (e) { aviso('📶 No se pudo enviar. Revisa tu internet.'); }
  }
  const escenas = () => { const B = [...document.querySelectorAll('#dots button')]; return B.length ? B.map(b => { const t = b.textContent.trim(), i = t.split(' ')[0]; return [i, t.slice(i.length).trim()]; }) : ESC; };   // las escenas reales del aula (incluye las nuevas)
  const ESC = [['🏫', 'Mi aula'], ['📗', 'Sesiones'], ['🎟️', 'Exit tickets'], ['💻', 'Laboratorio'], ['📌', 'Corcho'], ['📂', 'Notas'], ['💪', 'Misiones'], ['📽️', 'Pizarra']];
  const ANIM = [['telon', '🎭', 'Telón: saludo'], ['titan', '🔴', 'Modo titán'], ['rap', '🎤', 'Rap de la sesión'], ['ruleta', '🌸', 'Sorteo de roles'], ['cancion', '🎶', 'Canción'], ['desp', '🎤', 'Despedida'], ['palmas', '👏', 'Palmas'], ['shh', '🤫', 'Silencio'], ['drum', '🥁', 'Tambor'], ['angry', '😠', 'Atención'], ['acu', '🤝', 'Acuerdos'], ['rol', '🔬', 'Curiosidad'], ['fin', '🏆', 'Final']];
  const GC = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7'];
  let cuerpo = null;
  function abrirControl() {
    cuerpo = Herramientas.abrir('📱 Control remoto', 'Con tu misma cuenta de docente · la laptop debe estar en «Laptop».', 'decidida', '<div class="rc"></div>', true);
    Herramientas.cerrarActual = () => { cuerpo = null; };
    cuerpo.addEventListener('click', e => { const b = e.target.closest('[data-rc]'); if (!b) return; const k = b.dataset.rc, v = b.dataset.v || '';
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      if (k === 'off') { enviar('off', ''); setTimeout(detener, 400); Herramientas.cerrar(); return; }
      if (k === 'srs') { LS.set('moli2:rc:srs', v); return pintaControl(); }
      if (k === 'sr') return sortear();
      if (k === 'g') { const p = puntos(); p[+v] = (p[+v] || 0) + 1; LS.set(PK, p); }
      enviar(k === 'g' ? 'an' : k, k === 'g' ? 'g' + (+v + 1) : v); pintaControl(); });
    pintaControl();
  }
  function pintaControl() {                                            // se arma una vez; después sólo se actualiza lo que cambia (no parpadea)
    if (!cuerpo) return; const st = R.st || {}, p = (st.p && st.p.length ? st.p : puntos()), sec = LS.get('moli2:rc:srs', 'A'), box = cuerpo.querySelector('.rc');
    if (box.firstChild) {
      const e = box.querySelector('.rc-est'); e.innerHTML = `<i class="${R.vivo ? 'on' : ''}"></i>${R.vivo ? 'Laptop conectada' : 'Buscando tu laptop… (ábrela y elige «💻 Laptop»)'}`;
      box.querySelectorAll('[data-rc="ir"]').forEach(b => b.classList.toggle('on', +b.dataset.v === st.i));
      box.querySelectorAll('[data-rc="g"] small').forEach((x, k) => { x.textContent = p[k] || 0; });
      box.querySelectorAll('[data-rc="srs"]').forEach(b => b.classList.toggle('on', b.dataset.v === sec)); box.querySelector('.rc-go').textContent = `¡Sortear en ${MD.espInfo().gn} ${sec}!`;
      return;
    }
    box.innerHTML = `<p class="rc-est"><i class="${R.vivo ? 'on' : ''}"></i>${R.vivo ? 'Laptop conectada' : 'Buscando tu laptop… (ábrela y elige «💻 Laptop»)'}</p>
      <div class="rc-card"><b>🎬 Escenas</b><div class="rc-g8">${escenas().map(([i, t], k) => `<button data-rc="ir" data-v="${k}" class="${st.i === k ? 'on' : ''}"><i>${i}</i>${t}</button>`).join('')}</div></div>
      <div class="rc-card"><b>📽️ Proyección</b><div class="rc-pad"><button data-rc="pv">◀</button><button data-rc="fs">⛶ Pantalla</button><button data-rc="nx">▶</button></div>
        <div class="rc-tm">⏱️ ${[5, 10, 15, 20].map(m => `<button data-rc="tm" data-v="${m}">${m} min</button>`).join('')}<button data-rc="tm" data-v="0">✕</button></div></div>
      <div class="rc-card"><b>🏅 Grupos · +1 punto</b><div class="rc-gp">${GC.map((c, k) => `<button data-rc="g" data-v="${k}" style="--c:${c}">G${k + 1}<small>${p[k] || 0}</small></button>`).join('')}</div></div>
      <div class="rc-card"><b>🎲 Sorteo</b><div class="rc-sr">${['A', 'B', 'C', 'D'].map(x => `<button data-rc="srs" data-v="${x}" class="${sec === x ? 'on' : ''}">${MD.espInfo().gn} ${x}</button>`).join('')}<button data-rc="sr" class="rc-go">¡Sortear en ${MD.espInfo().gn} ${sec}!</button></div></div>
      <div class="rc-card"><b>🤖 Animaciones de Molí</b><div class="rc-an">${ANIM.map(([k, i, t]) => `<button data-rc="an" data-v="${k}"><i>${i}</i>${t}</button>`).join('')}</div>
        <div class="rc-mx">${['feliz', 'estrellas', 'sorpresa', 'guiño', 'pensativo', 'triste', 'enojado', 'normal'].map(x => `<button data-rc="mx" data-v="${x}">${{ feliz: '😊', estrellas: '🤩', sorpresa: '😮', 'guiño': '😉', pensativo: '🤔', triste: '😢', enojado: '😠', normal: '🙂' }[x]}</button>`).join('')}</div></div>
      <p class="rc-pie"><button data-rc="off">⏻ Apagar el control</button></p>`;
  }
  async function sortear() {
    const sec = LS.get('moli2:rc:srs', 'A'); let E = [];
    try { E = (await Docente.estudiantes()).filter(e => e.section === sec); } catch (e) { return aviso('🔐 Conecta tu cuenta de docente para el sorteo.'); }
    if (!E.length) return aviso('No hay estudiantes en ' + MD.espInfo().gn + ' ' + sec + '.');
    const k = 'moli2:rc:sr:' + sec; let ya = LS.get(k, []); let libres = E.filter(e => !ya.includes(e.key)); if (!libres.length) { ya = []; libres = E; }
    const w = libres[Math.floor(Math.random() * libres.length)]; ya.push(w.key); LS.set(k, ya);
    enviar('sr', sec + '|' + w.key); aviso('🎲 Salió: ' + w.name);
  }
  function aviso(t) { if (!cuerpo) return; let a = cuerpo.querySelector('.rc-av'); if (!a) { a = document.createElement('p'); a.className = 'rc-av'; cuerpo.prepend(a); } a.textContent = t; }

  // ---------------- chip en la esquina (sólo docente) ----------------
  const chip = document.createElement('button'); chip.id = 'rcChip'; chip.hidden = true;
  const ponChip = () => { if (!chip.isConnected && document.body) document.body.appendChild(chip); };
  document.addEventListener('DOMContentLoaded', ponChip); ponChip();
  function pintaChip() { chip.hidden = !R.rol; chip.textContent = R.rol === 'pc' ? '💻 Laptop · control activo' : R.rol === 'phone' ? '📱 Control' : ''; chip.classList.toggle('pc', R.rol === 'pc'); }
  chip.addEventListener('click', e => { e.stopPropagation(); if (R.rol === 'phone') abrirControl(); else if (R.rol === 'pc' && confirm('¿Desconectar el control remoto de esta pantalla?')) detener(); });

  // ---------------- 💻 / 📱: qué hace este equipo ----------------
  function equipo() {
    const b = Herramientas.abrir('💻 Laptop o 📱 celular', 'El control remoto usa tu misma cuenta de docente en los dos equipos.', 'idea', `
      <div class="rc-eq"><button data-q="pc"><i>💻</i><b>Laptop / proyector</b><small>Esta pantalla la verá la clase. Tu celular la maneja.</small></button>
      <button data-q="ph"><i>📱</i><b>Celular (control)</b><small>Desde aquí manejas la laptop: escenas, animaciones, sorteo…</small></button></div>
      <p class="hp-msg"></p>${R.rol ? '<p class="rc-pie"><button data-q="off">⏻ Desconectar este equipo</button></p>' : ''}`);
    b.addEventListener('click', async e => { const q = e.target.closest('[data-q]'); if (!q) return; const m = b.querySelector('.hp-msg');
      if (q.dataset.q === 'off') { detener(); Herramientas.cerrar(); return; }
      m.textContent = 'Conectando…';
      try { if (q.dataset.q === 'pc') { await comoLaptop(); m.textContent = '✅ Listo: esta pantalla espera tu celular. En tu celular elige «📱 Celular».'; setTimeout(() => Herramientas.cerrar(), 1800); }
        else await comoCelular(); }
      catch (x) { m.textContent = x.message === 'CLAVE' ? '🔐 Vuelve a entrar con tu DNI y clave (toca tu fotocheck → Cerrar sesión y entra otra vez).' : x.message === 'REGLAS' ? '🔧 Falta publicar las reglas de Firebase del control remoto.' : '📶 No pude conectarme. Revisa tu internet.'; } });
  }
  function remoto() { if (R.rol === 'phone') return abrirControl(); if (R.rol === 'pc') return equipo(); return esCel() ? comoCelular().catch(() => equipo()) : equipo(); }
  Herramientas.extra.remoto = remoto; Herramientas.extra.equipo = equipo;
  window.RemotoCmd = ejecutar;                                         // el 🎮 Mando de control usa las mismas animaciones
  // si este equipo ya era la laptop, se vuelve a conectar sola
  addEventListener('load', () => { if (LS.get('moli2:rc:rol', null) === 'pc' && MD.esDocente()) setTimeout(() => comoLaptop().catch(() => {}), 3000); });

  // =================================================================
  //  ANIMACIONES DE CLASE (con el nuevo Molí 3D)
  // =================================================================
  const capa = document.createElement('div'); capa.id = 'anim';
  const ponCapa = () => { if (!capa.isConnected && document.body) document.body.appendChild(capa); };
  document.addEventListener('DOMContentLoaded', ponCapa); ponCapa();
  let capaT = 0, capaN = 0;
  const IMG = n => `img/moli/${n}.webp`;
  function mostrar(html, ms, cls) { ponCapa(); clearTimeout(capaT); const n = ++capaN; capa.className = 'on ' + (cls || ''); capa.innerHTML = html; capaT = setTimeout(() => cerrarCapa(n), ms); }
  function cerrarCapa(n) { if (n != null && n !== capaN) return; const m = capaN; capa.classList.add('fuera'); setTimeout(() => { if (m === capaN) { capa.className = ''; capa.innerHTML = ''; } }, 450); }
  capa.addEventListener('click', () => cerrarCapa(capaN));
  const molí3d = (expr, acc) => { const G = window.G; if (!G) return; G.moli.expr(expr); if (acc) G.moli.accion(acc, 1); setTimeout(() => G.moli.expr('normal'), 4000); };
  // ---- sonidos (sin archivos) ----
  let ac = null; const A = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)());
  function tono(f, t0, d, tipo = 'sine', v = .25) { const a = A(), o = a.createOscillator(), g = a.createGain(); o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, a.currentTime + t0); g.gain.linearRampToValueAtTime(v, a.currentTime + t0 + .01); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + t0 + d); o.connect(g).connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + d + .05); }
  function ruido(t0, d, f = 3000, v = .3) { const a = A(), n = a.sampleRate * d, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
    const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; g.gain.value = v; s.connect(fl).connect(g).connect(a.destination); s.start(a.currentTime + t0); }
  const golpe = t0 => { tono(90, t0, .25, 'sine', .7); ruido(t0, .08, 180, .5); };
  function sonido(d, arma) { const a = A(), n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); let ult = 0;
    for (let i = 0; i < n; i++) { ult = .97 * ult + .03 * (Math.random() * 2 - 1); x[i] = ult * 9; }                       // ruido suave (rosado)
    const s = a.createBufferSource(); s.buffer = b; arma(a, s, a.currentTime); s.start(); }
  function jet(d) { sonido(d, (a, s, t) => {                             // ✈️ la turbina del avión: «shhhhhh» que crece y se va
    const bp = a.createBiquadFilter(), g = a.createGain(), lp = a.createBiquadFilter(), g2 = a.createGain();
    bp.type = 'bandpass'; bp.Q.value = .7; bp.frequency.setValueAtTime(700, t); bp.frequency.linearRampToValueAtTime(2600, t + d * .55); bp.frequency.linearRampToValueAtTime(900, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55, t + d * .4); g.gain.linearRampToValueAtTime(.4, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d);
    lp.type = 'lowpass'; lp.frequency.value = 160; g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(.5, t + d * .4); g2.gain.linearRampToValueAtTime(0, t + d);
    s.connect(bp).connect(g).connect(a.destination); s.connect(lp).connect(g2).connect(a.destination); }); }
  function helice(d) { sonido(d, (a, s, t) => {                          // 🚁 el «chop-chop-chop» de las hélices
    const lp = a.createBiquadFilter(), am = a.createGain(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 520; lfo.type = 'square'; lfo.frequency.value = 13; lg.gain.value = .5; am.gain.value = .5; lfo.connect(lg).connect(am.gain);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.9, t + .5); g.gain.setValueAtTime(.9, t + d - .8); g.gain.linearRampToValueAtTime(0, t + d);
    s.connect(lp).connect(am).connect(g).connect(a.destination); lfo.start(t); lfo.stop(t + d); }); }
  function espacio(d) { const a = A(), t = a.currentTime;                // 🚀 zumbido suave de la nave
    [55, 82.5].forEach(f => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + 1); g.gain.setValueAtTime(.09, t + d - 1); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d); }); }
  // ✈️ avión de pasajeros (mira a la derecha), Molí de piloto en la ventana de la cabina
  const AVION = img => `<svg class="an-avion" viewBox="0 0 400 170" aria-hidden="true">
    <path d="M70 70 L40 12 Q38 6 46 6 L64 6 Q70 6 74 12 L118 66 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="3" stroke-linejoin="round"/>
    <path d="M40 86 Q40 58 90 56 L320 56 Q372 58 386 88 Q372 116 320 118 L90 118 Q40 116 40 86 Z" fill="#f8fafc" stroke="#334155" stroke-width="3.5"/>
    <path d="M60 104 Q200 116 368 100" stroke="#2563eb" stroke-width="8" fill="none" stroke-linecap="round"/>
    ${[0, 1, 2, 3, 4].map(q => `<rect x="${112 + q * 26}" y="72" width="13" height="17" rx="6" fill="#7dd3fc" stroke="#1e3a8a" stroke-width="2"/>`).join('')}
    <path d="M180 92 L120 150 Q116 156 124 156 L150 156 Q156 156 160 150 L240 96 Z" fill="#3b82f6" stroke="#1e3a8a" stroke-width="3" stroke-linejoin="round"/>
    <rect x="160" y="122" width="54" height="16" rx="8" fill="#94a3b8" stroke="#334155" stroke-width="2.5"/>
    <path d="M352 66 Q372 72 382 86 L352 86 Z" fill="#bae6fd" stroke="#1e3a8a" stroke-width="2.5"/>
    <clipPath id="anCab"><circle cx="306" cy="76" r="44"/></clipPath><circle cx="306" cy="76" r="47" fill="#bae6fd" stroke="#1e3a8a" stroke-width="5"/>
    <image href="${img}" x="256" y="28" width="100" height="100" clip-path="url(#anCab)"/><path d="M276 52 Q290 40 306 38" stroke="#fff" stroke-width="4" fill="none" opacity=".7" stroke-linecap="round"/></svg>`;
  const AVIONNAV = img => `<svg class="an-avion" viewBox="0 0 400 170" aria-hidden="true">
    <path d="M70 70 L40 12 Q38 6 46 6 L64 6 Q70 6 74 12 L118 66 Z" fill="#16a34a" stroke="#14532d" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="66" cy="34" r="13" fill="none" stroke="#15803d" stroke-width="7"/><circle cx="66" cy="34" r="13" fill="none" stroke="#86efac" stroke-width="2" stroke-dasharray="2 5"/><path d="M60 46 l6 -5 l6 5" fill="#dc2626"/><circle cx="66" cy="44" r="3.5" fill="#dc2626"/>
    <clipPath id="anFus"><path d="M40 86 Q40 58 90 56 L320 56 Q372 58 386 88 Q372 116 320 118 L90 118 Q40 116 40 86 Z"/></clipPath>
    <path d="M40 86 Q40 58 90 56 L320 56 Q372 58 386 88 Q372 116 320 118 L90 118 Q40 116 40 86 Z" fill="#fff"/>
    <g clip-path="url(#anFus)">${Array.from({ length: 16 }, (_, q) => `<path d="M${20 + q * 26} 130 L${50 + q * 26} 40 L${62 + q * 26} 40 L${32 + q * 26} 130 Z" fill="${q % 2 ? '#dc2626' : '#16a34a'}" opacity=".9"/>`).join('')}</g>
    <path d="M40 86 Q40 58 90 56 L320 56 Q372 58 386 88 Q372 116 320 118 L90 118 Q40 116 40 86 Z" fill="none" stroke="#7f1d1d" stroke-width="3.5"/>
    <path d="M60 104 Q200 116 368 100" stroke="#facc15" stroke-width="8" fill="none" stroke-linecap="round"/>
    <path d="M70 60 Q190 48 330 58" stroke="#14532d" stroke-width="2" fill="none"/>
    ${Array.from({ length: 11 }, (_, q) => `<circle class="an-foco" cx="${78 + q * 24}" cy="${57 - Math.sin(q / 10 * Math.PI) * 6}" r="5" style="--d:${(q % 4) * .18}s;--c:${['#fde047', '#f87171', '#60a5fa', '#c084fc'][q % 4]}"/>`).join('')}
    ${[0, 1, 2, 3, 4].map(q => `<rect x="${112 + q * 26}" y="72" width="13" height="17" rx="6" fill="#fef9c3" stroke="#7f1d1d" stroke-width="2"/>`).join('')}
    <path d="M180 92 L120 150 Q116 156 124 156 L150 156 Q156 156 160 150 L240 96 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="3" stroke-linejoin="round"/>
    <path d="M150 122 L200 104" stroke="#fde047" stroke-width="4" stroke-linecap="round"/>
    <rect x="160" y="122" width="54" height="16" rx="8" fill="#facc15" stroke="#a16207" stroke-width="2.5"/>
    <path d="M352 66 Q372 72 382 86 L352 86 Z" fill="#bae6fd" stroke="#7f1d1d" stroke-width="2.5"/>
    <clipPath id="anCab2"><circle cx="306" cy="76" r="44"/></clipPath><circle cx="306" cy="76" r="47" fill="#e0f2fe" stroke="#facc15" stroke-width="6"/>
    <image href="${img}" x="256" y="28" width="100" height="100" clip-path="url(#anCab2)"/><path d="M276 52 Q290 40 306 38" stroke="#fff" stroke-width="4" fill="none" opacity=".7" stroke-linecap="round"/></svg>`;
  // 🚁 helicóptero rojo con Molí enojado en la burbuja
  const TRINEO = img => `<svg class="an-trineo" viewBox="0 0 800 250" aria-hidden="true">
    <path d="M250 150 Q330 120 380 160 Q520 120 520 160 Q660 120 660 160" stroke="#fbbf24" stroke-width="3" fill="none"/>
<g transform="translate(330 92)"><g class="an-reno" style="--r:-.5s">
      <path d="M22 62 l-6 34 M34 66 l-2 32 M72 66 l4 32 M84 62 l10 30" class="an-pata" stroke="#5b3416" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="54" cy="56" rx="42" ry="21" fill="#8b5a2b"/><ellipse cx="50" cy="64" rx="26" ry="9" fill="#c8a27a"/><path d="M14 50 q-12 -6 -8 -16 q8 4 10 12z" fill="#fff"/>
      <path d="M78 50 Q92 34 98 18 L112 22 Q104 46 92 62 Z" fill="#8b5a2b"/>
      <path d="M76 52 Q92 44 98 26" stroke="#dc2626" stroke-width="7" fill="none"/><circle cx="90" cy="44" r="5" fill="#facc15" stroke="#a16207" stroke-width="1.5"/>
      <path d="M100 14 q-6 -16 -16 -20 M96 4 q-8 -2 -12 -10 M108 12 q2 -16 12 -22 M114 0 q8 -2 10 -10" stroke="#6b3f1d" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="106" cy="20" rx="15" ry="11" fill="#8b5a2b"/><ellipse cx="94" cy="10" rx="6" ry="3.5" fill="#6b3f1d" transform="rotate(-30 94 10)"/>
      <circle cx="108" cy="16" r="3.2" fill="#111827"/><circle cx="109" cy="15" r="1" fill="#fff"/>
      <circle cx="121" cy="22" r="4" fill="#3b2412"/></g></g><g transform="translate(470 92)"><g class="an-reno" style="--r:-.25s">
      <path d="M22 62 l-6 34 M34 66 l-2 32 M72 66 l4 32 M84 62 l10 30" class="an-pata" stroke="#5b3416" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="54" cy="56" rx="42" ry="21" fill="#8b5a2b"/><ellipse cx="50" cy="64" rx="26" ry="9" fill="#c8a27a"/><path d="M14 50 q-12 -6 -8 -16 q8 4 10 12z" fill="#fff"/>
      <path d="M78 50 Q92 34 98 18 L112 22 Q104 46 92 62 Z" fill="#8b5a2b"/>
      <path d="M76 52 Q92 44 98 26" stroke="#dc2626" stroke-width="7" fill="none"/><circle cx="90" cy="44" r="5" fill="#facc15" stroke="#a16207" stroke-width="1.5"/>
      <path d="M100 14 q-6 -16 -16 -20 M96 4 q-8 -2 -12 -10 M108 12 q2 -16 12 -22 M114 0 q8 -2 10 -10" stroke="#6b3f1d" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="106" cy="20" rx="15" ry="11" fill="#8b5a2b"/><ellipse cx="94" cy="10" rx="6" ry="3.5" fill="#6b3f1d" transform="rotate(-30 94 10)"/>
      <circle cx="108" cy="16" r="3.2" fill="#111827"/><circle cx="109" cy="15" r="1" fill="#fff"/>
      <circle cx="121" cy="22" r="4" fill="#3b2412"/></g></g><g transform="translate(610 92)"><g class="an-reno" style="--r:0s">
      <path d="M22 62 l-6 34 M34 66 l-2 32 M72 66 l4 32 M84 62 l10 30" class="an-pata" stroke="#5b3416" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="54" cy="56" rx="42" ry="21" fill="#8b5a2b"/><ellipse cx="50" cy="64" rx="26" ry="9" fill="#c8a27a"/><path d="M14 50 q-12 -6 -8 -16 q8 4 10 12z" fill="#fff"/>
      <path d="M78 50 Q92 34 98 18 L112 22 Q104 46 92 62 Z" fill="#8b5a2b"/>
      <path d="M76 52 Q92 44 98 26" stroke="#dc2626" stroke-width="7" fill="none"/><circle cx="90" cy="44" r="5" fill="#facc15" stroke="#a16207" stroke-width="1.5"/>
      <path d="M100 14 q-6 -16 -16 -20 M96 4 q-8 -2 -12 -10 M108 12 q2 -16 12 -22 M114 0 q8 -2 10 -10" stroke="#6b3f1d" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="106" cy="20" rx="15" ry="11" fill="#8b5a2b"/><ellipse cx="94" cy="10" rx="6" ry="3.5" fill="#6b3f1d" transform="rotate(-30 94 10)"/>
      <circle cx="108" cy="16" r="3.2" fill="#111827"/><circle cx="109" cy="15" r="1" fill="#fff"/>
      <circle cx="121" cy="22" r="6" fill="#ef4444" class="an-nariz"/></g></g>
    <path d="M30 118 L36 70 Q40 60 52 60 L60 60" fill="none" stroke="#7f1d1d" stroke-width="10" stroke-linecap="round"/>
    <image href="${img}" x="44" y="-6" width="150" height="150"/>
    <text x="178" y="120" font-size="44" class="an-tamb">🥁</text>
    <path d="M24 120 Q22 196 92 196 L226 196 Q262 196 268 160 Q276 128 300 124 Q312 122 312 110 Q296 106 284 116 Q262 132 240 120 L24 120 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="5" stroke-linejoin="round"/>
    <path d="M44 140 Q120 160 236 140" stroke="#fde047" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="140" cy="168" r="10" fill="#fde047"/><circle cx="104" cy="164" r="6" fill="#fde047"/><circle cx="176" cy="164" r="6" fill="#fde047"/>
    <path d="M60 196 l-6 26 M210 196 l6 26" stroke="#a16207" stroke-width="7"/>
    <path d="M6 214 Q14 232 44 232 L262 232 Q300 232 312 206 Q318 194 330 196" stroke="#facc15" stroke-width="9" fill="none" stroke-linecap="round"/></svg>`;
  const HELI = img => `<svg class="an-heli-s" viewBox="0 0 400 260" aria-hidden="true">
    <rect x="196" y="18" width="10" height="34" fill="#334155"/><g class="an-rot1"><ellipse cx="201" cy="20" rx="190" ry="9" fill="rgba(30,41,59,.75)"/></g>
    <path d="M40 120 L190 108 L190 132 L40 130 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="3"/><path d="M40 130 L24 96 L52 96 L62 126 Z" fill="#b91c1c" stroke="#7f1d1d" stroke-width="3"/>
    <g class="an-rot2"><ellipse cx="30" cy="112" rx="7" ry="30" fill="rgba(30,41,59,.7)"/></g>
    <path d="M150 120 Q150 52 236 50 Q320 52 336 118 Q330 176 250 180 L180 180 Q150 176 150 120 Z" fill="#ef4444" stroke="#7f1d1d" stroke-width="4"/>
    <clipPath id="anBur"><path d="M232 64 Q306 66 318 122 L232 124 Z"/></clipPath><path d="M232 64 Q306 66 318 122 L232 124 Z" fill="#bae6fd" stroke="#1e3a8a" stroke-width="3"/>
    <image href="${img}" x="222" y="50" width="104" height="104" clip-path="url(#anBur)"/>
    <path d="M170 150 Q240 160 320 146" stroke="#fde047" stroke-width="7" fill="none" stroke-linecap="round"/>
    <line x1="190" y1="180" x2="180" y2="214" stroke="#334155" stroke-width="5"/><line x1="290" y1="180" x2="300" y2="214" stroke="#334155" stroke-width="5"/>
    <path d="M140 214 L340 214 Q352 214 356 204" stroke="#334155" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`;
  // 🎭 TEATRO: se abre el telón y Molí habla. «+»: saludo · «A»: la despedida con su orquesta de Molís, piano y música suave; al final se cierra el telón y aplauden
  const TEL_TXT = ['¿Cómo están, estos niños tan buenos del sexto A?', 'Hoy les dedico unas palabras…', 'En el poco tiempo que hemos compartido, he aprendido mucho de ustedes… y seguramente, ustedes, mucho de mí.', 'Los felicito: está a punto de culminar una parte importante de su largo camino.', 'Les deseo lo mejor.', 'Atentamente… Molí 💙'];
  const TEL_DUR = [3.1, 2.04, 6.17, 4.92, 1.51, 1.51];
  // 🎤🎶 LA CANCIÓN DE MOLÍ: se abre el telón y Molí canta (canción original, épica) con su orquesta; la letra aparece como karaoke; al final, telón y aplausos
  const CANCIONES = { cancion: { lin: [[4.8, '¡Sexto aaah… prepárense ya!'], [9.6, 'la ciencia nos va a despertar,'], [14.4, 'con cuaderno y lápiz en la mano,'], [19.2, '¡hoy descubrimos el cuerpo humano!'],
    [24, '🎶 ¡Aprender, aprender,'], [28.8, 'nadie nos va a detener! 🎶'], [33.6, '¡Molí te ayudará,'], [38.4, 'juntos vamos a brillar! ✨'], [43.2, '🎶 ¡Aprender, aprender,'], [48, 'todos vamos a mejorar! 🌟']], d: 4.8, fin: 57.6, dur: 61.9, mp3: 'cancion' },
    rap: { lin: [[5.68, "¡Veintiocho días, el ciclo da la vuelta,"],
    [8.5, "el cuerpo se prepara, la ciencia no es secreta!"],
    [11.32, "Día uno: menstruación, el endometrio se va,"],
    [14.15, "es natural y sano, ¡nadie se debe burlar!"],
    [16.97, "Fase folicular: la FSH despierta,"],
    [19.79, "madura un óvulo, y el estrógeno se alerta."],
    [22.62, "Día catorce, ovulación: ¡sale el campeón!"],
    [25.44, "el óvulo a la trompa, comienza la misión."],
    [28.27, "¡Ciclo, ciclo, cada mes vuelve a empezar!"],
    [31.09, "¡Cada cuerpo es distinto, aprende a respetar!"],
    [33.91, "Fase lútea: progesterona en acción,"],
    [36.74, "el útero se prepara con dedicación."],
    [39.56, "Estrógeno y progesterona, hormonas del ovario,"],
    [42.38, "la FSH y la LH las manda el cerebro a diario."],
    [45.21, "Si no hay fecundación, el ciclo vuelve a girar,"],
    [48.03, "y un nuevo día uno empieza a contar."],
    [50.85, "¡Ciclo, ciclo, cada mes vuelve a empezar!"],
    [53.68, "¡Cada cuerpo es distinto, aprende a respetar!"]], con: {
      0: [['🔄', 'Ciclo ovárico', 'Cambios que se repiten cada mes (unos 28 días).']],
      2: [['🩸', 'Menstruación', 'Se desprende la capa interna del útero (días 1 a 5).'], ['🧱', 'Endometrio', 'La capa que recubre el útero por dentro.']],
      4: [['🌱', 'Fase folicular', 'Días 6 a 13: madura un óvulo en el ovario.'], ['🧠', 'FSH', 'Hormona del cerebro que hace madurar el óvulo.']],
      5: [['⚪', 'Óvulo', 'La célula sexual femenina (gameto).'], ['🌸', 'Estrógeno', 'Hormona del ovario que engrosa el endometrio.']],
      6: [['✨', 'Ovulación', 'Día 14: el ovario libera el óvulo.']],
      7: [['〰️', 'Trompa de Falopio', 'Conducto que lleva el óvulo hacia el útero.']],
      10: [['🫖', 'Fase lútea', 'Días 15 a 28: el útero se prepara.'], ['💜', 'Progesterona', 'Hormona que mantiene el endometrio listo.']],
      11: [['🏠', 'Útero', 'Órgano donde puede crecer un bebé.']],
      12: [['🟣', 'Ovario', 'Produce los óvulos y las hormonas femeninas.']],
      13: [['🧠', 'LH', 'Hormona del cerebro que provoca la ovulación.'], ['🧠', 'Hipófisis', 'Glándula del cerebro que envía la FSH y la LH.']],
      14: [['💞', 'Fecundación', 'Unión del óvulo con un espermatozoide.']],
      15: [['📅', 'Día 1', 'Es el primer día del periodo: empieza un nuevo ciclo.']] }, d: 2.82, fin: 62.12, dur: 66.42, mp3: 'rap', rap: 1 },
    rap4: { ban: "🎤 El Rap de la Fecundación ⚪", lin: [[5.68, "¡Sexto, atención, la vida va a empezar,"], [8.5, "un óvulo y un espermatozoide se van a encontrar!"], [11.32, "En la trompa de Falopio ocurre la unión,"], [14.15, "se llama fecundación, ¡qué gran misión!"], [16.97, "Así nace el cigoto, la primera célula,"], [19.8, "se divide y se divide, ¡nadie lo calcula!"], [22.62, "Se vuelve blastocisto, viaja sin parar,"], [25.44, "llega al útero y se anida en su lugar."], [28.27, "¡Primer trimestre, la vida empieza ya,"], [31.09, "semana a semana el bebé crecerá!"], [33.91, "Semana seis: el corazón empieza a latir,"], [36.74, "el tubo neural y los órganos van a surgir."], [39.56, "El cordón umbilical lo une a la placenta,"], [42.38, "le da oxígeno y alimento, ¡y así se sustenta!"], [45.21, "Hasta la semana nueve, embrión se llamará,"], [48.03, "luego es feto, ¡y siete centímetros medirá!"], [50.85, "¡Primer trimestre, la vida empieza ya,"], [53.68, "semana a semana el bebé crecerá!"]],
      con: { 0: [["⚪", "Óvulo", "Célula sexual femenina"]], 1: [["🏊", "Espermatozoide", "Célula sexual masculina"]], 2: [["🌸", "Trompa de Falopio", "Aquí se unen las células"]], 3: [["💫", "Fecundación", "Unión del óvulo y el espermatozoide"]], 4: [["🔴", "Cigoto", "La primera célula del bebé"]], 6: [["🟢", "Blastocisto", "Bolita de muchas células"]], 7: [["🏠", "Anidación", "Se pega a la pared del útero"]], 8: [["1️⃣", "Primer trimestre", "Semanas 1 a 13"]], 10: [["❤️", "Semana 6", "¡Late el corazón!"]], 12: [["🔗", "Cordón umbilical", "Une al bebé con la placenta"]], 14: [["👶", "Embrión → Feto", "Hasta la semana 9 / desde la 10"]], 15: [["📏", "Semana 13", "≈ 7 cm"]] }, d: 2.82, fin: 62.12, dur: 66.12, mp3: 'rap4', rap: 1 },
    rap5: { ban: "🎤 El Rap del Bebé que Crece 🍉", lin: [[5.68, "¡Segundo trimestre, el bebé sigue creciendo,"], [8.5, "del tamaño de un limón, y ya se está moviendo!"], [11.32, "Lanugo en su piel, un vello fino y suave,"], [14.15, "el vérnix lo protege, ¡eso ya se sabe!"], [16.97, "En la semana veinte, como un plátano mide,"], [19.8, "escucha la voz de mamá, ¡y nunca la olvide!"], [22.62, "Huellas digitales, únicas de verdad,"], [25.44, "abre los ojitos y siente la claridad."], [28.27, "¡Crece, crece, semana a semana,"], [31.09, "del limón a la sandía, con fuerza y con ganas!"], [33.91, "Tercer trimestre: gana grasa y peso,"], [36.74, "sus pulmones maduran, ¡qué gran proceso!"], [39.56, "Se pone de cabeza, listo para salir,"], [42.38, "semana cuarenta: ¡ya va a nacer y a sonreír!"], [45.21, "Dilatación, expulsión y alumbramiento,"], [48.03, "las tres etapas del parto, ¡qué gran momento!"], [50.85, "¡Crece, crece, semana a semana,"], [53.68, "del limón a la sandía, con fuerza y con ganas!"]],
      con: { 0: [["2️⃣", "Segundo trimestre", "Semanas 14 a 27"]], 1: [["🍋", "Semana 14", "Como un limón ≈ 9 cm"]], 2: [["🧸", "Lanugo", "Vello fino que cubre su piel"]], 3: [["🧴", "Vérnix", "Crema que protege su piel"]], 4: [["🍌", "Semana 20", "Como un plátano ≈ 25 cm"]], 5: [["👂", "Oído", "Escucha sonidos y voces"]], 6: [["🖐️", "Huellas digitales", "Únicas para cada persona"]], 7: [["👀", "Ojos", "Distingue luz y oscuridad"]], 9: [["🍉", "Del limón a la sandía", "9 cm → 50 cm"]], 10: [["3️⃣", "Tercer trimestre", "Semanas 28 a 40"]], 11: [["🫁", "Pulmones", "Se preparan para respirar"]], 12: [["🔄", "De cabeza", "La mejor posición para nacer"]], 13: [["🎉", "Semana 40", "≈ 50 cm y 3 kg"]], 14: [["🏥", "El parto", "Dilatación · expulsión · alumbramiento"]] }, d: 2.82, fin: 62.12, dur: 66.12, mp3: 'rap5', rap: 1 },
    rap6: { ban: "🎤 El Rap de la Tecnología 🔬", lin: [[5.68, "¡La ciencia y la tecnología llegan a ayudar,"], [8.5, "a la mamá y al bebé los vamos a cuidar!"], [11.32, "La ecografía usa ondas de ultrasonido,"], [14.15, "ve al bebé por dentro, sin dolor y sin ruido."], [16.97, "Como el murciélago, el eco rebota,"], [19.8, "y en la pantalla la imagen se nota."], [22.62, "El monitor fetal escucha el corazón,"], [25.44, "cuenta los latidos con mucha precisión."], [28.27, "¡Tecnología, ciencia para la vida,"], [31.09, "bien usada nos cuida, ¡esa es la medida!"], [33.91, "Si el bebé nace antes, la incubadora está,"], [36.74, "calientito y protegido, ¡fuerte crecerá!"], [39.56, "Vacunas y controles en cada etapa,"], [42.38, "la mamá bien cuidada, ¡nada se le escapa!"], [45.21, "Pero ojo: hay que usarla con cuidado,"], [48.03, "opina, investiga, ¡sé un científico preparado!"], [50.85, "¡Tecnología, ciencia para la vida,"], [53.68, "bien usada nos cuida, ¡esa es la medida!"]],
      con: { 0: [["🔬", "Ciencia y tecnología", "Al servicio de la vida"]], 2: [["🖥️", "Ecografía", "Imagen con ultrasonido"]], 3: [["✅", "Sin daño", "No duele ni usa rayos X"]], 4: [["🦇", "El eco", "Las ondas rebotan y vuelven"]], 6: [["💓", "Monitor fetal", "Escucha los latidos del bebé"]], 8: [["🧬", "Ciencia para la vida", "Beneficios para la salud"]], 10: [["🛏️", "Incubadora", "Para bebés que nacen antes"]], 12: [["💉", "Vacunas y controles", "Cuidan a la mamá y al bebé"]], 14: [["⚠️", "Uso responsable", "Siempre con personal de salud"]], 15: [["🧑‍🔬", "¡Tu opinión!", "Investiga y argumenta"]] }, d: 2.82, fin: 62.12, dur: 66.12, mp3: 'rap6', rap: 1 } };
  // 🔴 MODO TITÁN: Molí canta una canción épica (original) y de sus ojos salen rayos de luz roja
  const TITAN = { lin: [[4.8, 'Algo despierta en el salón…'], [9.6, 'la ciencia enciende su poder…'], [14.4, '¡sexto, nadie nos va a detener!'], [19.2, '¡AAAAAAH! 🔴']], rayo: 19.2, fin: 26.5, dur: 30.3 };
  // 🌱🌸 SORTEO DE ROLES: crece una plantita y, al abrirse la flor, sale un rol (Helper, Líder, Designer, Timer o Speaker) y un grupo (G1 a G5)
  function ruleta() {
    const ROLES = [['🧰', 'HELPER', '#2563eb'], ['⭐', 'LÍDER', '#f59e0b'], ['🎨', 'DESIGNER', '#db2777'], ['⏱️', 'TIMER', '#16a34a'], ['🎤', 'SPEAKER', '#7c3aed']];
    const r = Math.floor(Math.random() * 5), g = 1 + Math.floor(Math.random() * 5), [e, nm, c] = ROLES[r];
    const PC = ['#f472b6', '#fb7185', '#f9a8d4', '#ec4899'];
    const pet = Array.from({ length: 10 }, (_, q) => `<g transform="rotate(${q * 36} 200 150)"><ellipse class="pl-pet" cx="200" cy="88" rx="30" ry="58" fill="${PC[q % 4]}" stroke="#be185d" stroke-width="3" style="--r:${q * .04}s"/></g>`).join('');
    const brillo = Array.from({ length: 14 }, (_, q) => `<i class="pl-br" style="left:${8 + (q * 47) % 84}%;top:${6 + (q * 29) % 60}%;--r:${(q % 7) * .15}s">${['✨', '🌟', '💫'][q % 3]}</i>`).join('');
    mostrar(`<div class="an-st an-pl"><div class="pl-tit">🌱 ¡Sorteo de roles!</div>
      <svg class="pl-svg" viewBox="0 0 400 520" aria-hidden="true">
        <path class="pl-tallo" d="M200 430 C190 360 214 300 200 240 C192 205 204 180 200 150" stroke="#16a34a" stroke-width="14" fill="none" stroke-linecap="round"/>
        <g class="pl-hoja h1"><path d="M198 360 C150 350 120 320 112 290 C150 290 185 315 198 360Z" fill="#22c55e" stroke="#15803d" stroke-width="3"/></g>
        <g class="pl-hoja h2"><path d="M202 300 C250 290 280 262 290 232 C252 230 215 255 202 300Z" fill="#4ade80" stroke="#15803d" stroke-width="3"/></g>
        <g class="pl-flor">${pet}<circle class="pl-cen" cx="200" cy="150" r="46" fill="#fde047" stroke="#ca8a04" stroke-width="4"/></g>
        <ellipse class="pl-boton" cx="200" cy="150" rx="22" ry="30" fill="#f472b6" stroke="#be185d" stroke-width="3"/>
        <path d="M120 430 H280 L262 515 H138 Z" fill="#c2410c" stroke="#7c2d12" stroke-width="4"/><rect x="110" y="418" width="180" height="26" rx="8" fill="#ea580c" stroke="#7c2d12" stroke-width="4"/><ellipse cx="200" cy="432" rx="80" ry="8" fill="#422006"/>
      </svg>
      <div class="pl-res"><span>${e}</span><b style="color:${c}">${nm}</b><i>G${g}</i></div><div class="pl-brs">${brillo}</div>
      <img class="pl-mo" src="${window.moliDibujo ? moliDibujo('curiosa') : IMG('curiosa')}" alt=""></div>`, 14000, 'planta');
    const S = capa.querySelector('.an-pl'), vivo = () => S.isConnected && capa.classList.contains('on');
    for (let q = 0; q < 14; q++) tono(300 + q * 40, q * .28, .25, 'sine', .08);       // la plantita crece: notitas que suben
    setTimeout(() => { if (!vivo()) return; const cr = S.querySelector('.pl-boton').getBoundingClientRect(), rs = S.querySelector('.pl-res'); rs.style.left = (cr.left + cr.width / 2) + 'px'; rs.style.top = (cr.top + cr.height / 2) + 'px'; S.classList.add('abre'); S.querySelector('.pl-mo').src = window.moliDibujo ? moliDibujo('estrellas') : IMG('estrellas');
      [523, 659, 784, 1047].forEach((f, q) => tono(f, q * .12, .5, 'triangle', .22)); tono(1319, .5, 1, 'triangle', .2); for (let q = 0; q < 12; q++) tono(2093 + (q % 3) * 300, .2 + q * .08, .12, 'sine', .04); }, 4300);
  }
  function titan() {
    const nav = window.esNavidad && esNavidad(), ojo = nav ? [[39.5, 42.9], [58.6, 42.9]] : [[37, 29], [61, 29]];
    const brasas = Array.from({ length: 30 }, (_, q) => `<i class="ti-br" style="left:${(q * 37) % 100}%;--d:${3 + q % 4}s;--r:${-q * .4}s;--s:${.4 + (q % 3) * .3}"></i>`).join('');
    const edif = Array.from({ length: 14 }, (_, q) => `<i class="ti-ed" style="left:${q * 7.4}%;height:${12 + (q * 37) % 22}vh;width:${5 + q % 3}vw"></i>`).join('');
    mostrar(`<div class="an-st an-titan"><div class="ti-cielo"></div>${brasas}<div class="ti-ciudad">${edif}</div>
      <div class="ti-mo"><img src="${window.moliDibujo ? moliDibujo('enojado') : IMG('enojado')}" alt="">${ojo.map(([x, y], q) => `<i class="ti-ojo" style="left:${x}%;top:${y}%"><b class="ti-rayo r${q}"></b></i>`).join('')}</div>
      <div class="ti-tit">🔴 ¡Molí, modo titán!</div><div class="tl-sub ti-kar"></div><div class="ti-flash"></div></div>`, TITAN.dur * 1000, 'titan');
    const S = capa.querySelector('.an-titan'), sub = S.querySelector('.ti-kar'), vivo = () => S.isConnected && capa.classList.contains('on');
    const au = new Audio('audio/telon/titan.mp3'); let t0 = performance.now(); au.play().then(() => { t0 = performance.now() - au.currentTime * 1000; }).catch(() => {});
    const ahora = () => (au.currentTime > 0 && !au.paused ? au.currentTime : (performance.now() - t0) / 1000);
    let iL = -1, fase = 0;
    const tk = setInterval(() => { if (!vivo()) { clearInterval(tk); try { au.pause(); } catch (e) {} return; }
      const t = ahora(); S.style.setProperty('--carga', Math.min(1, t / TITAN.rayo).toFixed(3));
      const k = TITAN.lin.findIndex(([a], q) => t >= a && (q === TITAN.lin.length - 1 ? t < TITAN.fin : t < TITAN.lin[q + 1][0]));
      if (k !== iL) { iL = k; if (k >= 0) { sub.classList.remove('ve'); void sub.offsetWidth; sub.textContent = TITAN.lin[k][1]; sub.classList.add('ve'); } else sub.classList.remove('ve'); }
      if (fase === 0 && t >= TITAN.rayo) { fase = 1; S.classList.add('rayo'); }
      if (fase === 1 && t >= TITAN.fin) { fase = 2; S.classList.remove('rayo'); S.classList.add('fin'); }
    }, 80);
  }
  function cancion(cual) { const CANCION = CANCIONES[cual] || CANCIONES.cancion, RAP = !!CANCION.rap;
    const fig = n => window.moliDibujo ? moliDibujo(n) : IMG(n);
    const ORQ = RAP ? [['🎧', 'feliz'], ['🎛️', 'genial'], ['🥁', 'salta'], ['🔊', 'idea'], ['🎹', 'curiosa'], ['🎤', 'estrellas']] : [['🎻', 'feliz'], ['🎺', 'genial'], ['🥁', 'salta'], ['🎸', 'idea'], ['🎻', 'curiosa'], ['🎷', 'estrellas']];
    const notas = Array.from({ length: 12 }, (_, q) => `<i class="tl-nota" style="left:${4 + q * 8}%;--d:${3 + q % 3}s;--r:${-q * .5}s">${q % 3 ? '🎵' : '🎶'}</i>`).join('');
    const focos = Array.from({ length: 5 }, (_, q) => `<i class="tl-foco" style="left:${10 + q * 20}%;--r:${q * .3}s;--c:${['#f472b6', '#60a5fa', '#facc15', '#4ade80', '#c084fc'][q]}"></i>`).join('');
    mostrar(`<div class="an-st an-tel desp canta${RAP ? ' rap' : ''}">${focos}${RAP ? `<div class="rp-ban">${CANCION.ban || '🎤 El Rap del Ciclo Ovárico 🌸'}</div><div class="rp-con"></div>` : ''}<div class="tl-luz"></div>${notas}<div class="tl-esc"><div class="tl-orq">${ORQ.map(([e, im], q) => `<div class="tl-mus" style="--r:${q * .37}s"><img src="${fig(im)}" alt=""><i>${e}</i></div>`).join('')}</div>
      <div class="tl-piano"><img src="${fig('genial')}" alt=""><svg viewBox="0 0 220 120" aria-hidden="true"><path d="M10 40 L150 40 Q210 40 212 80 L212 92 L10 92 Z" fill="#111827" stroke="#374151" stroke-width="3"/><path d="M30 40 L110 6 L120 10 L60 40Z" fill="#1f2937"/><rect x="14" y="60" width="140" height="16" fill="#f8fafc"/>${Array.from({ length: 13 }, (_, q) => `<rect x="${20 + q * 10.5}" y="60" width="5" height="9" fill="#111827"/>`).join('')}<rect x="20" y="92" width="8" height="26" fill="#111827"/><rect x="190" y="92" width="8" height="26" fill="#111827"/></svg><i class="tl-notas">🎵</i></div>
      <div class="tl-main"><img src="${fig('estrellas')}" alt=""><svg class="tl-mic" viewBox="0 0 60 200" aria-hidden="true"><rect x="27" y="40" width="6" height="150" fill="#9ca3af"/><ellipse cx="30" cy="194" rx="26" ry="6" fill="#4b5563"/><rect x="18" y="8" width="24" height="38" rx="12" fill="#374151"/><rect x="18" y="8" width="24" height="20" rx="10" fill="#9ca3af"/></svg></div></div>
      <div class="tl-sub tl-kar"></div><div class="tl-cort izq"></div><div class="tl-cort der"></div><div class="tl-val"></div></div>`, CANCION.dur * 1000, 'teatro');
    const S = capa.querySelector('.an-tel'), sub = S.querySelector('.tl-sub'), vivo = () => S.isConnected && capa.classList.contains('on');
    const au = new Audio(`audio/telon/${CANCION.mp3}.mp3`); au.volume = 1; let t0 = performance.now(), tick = null;
    const ahora = () => (au.currentTime > 0 && !au.paused ? au.currentTime : (performance.now() - t0) / 1000);
    au.play().then(() => { t0 = performance.now() - au.currentTime * 1000; }).catch(() => {});
    setTimeout(() => S.classList.add('abre'), 150);
    let iL = -1, cerro = false;
    tick = setInterval(() => { if (!vivo()) { clearInterval(tick); try { au.pause(); } catch (e) {} return; }
      const t = ahora(); S.style.setProperty('--beat', (t / (RAP ? 60 / 85 : .6) % 1).toFixed(2));
      const k = CANCION.lin.findIndex(([a]) => t >= a && t < a + CANCION.d);
      if (k !== iL) { iL = k; const RC = S.querySelector('.rp-con'); if (RC && CANCION.con && k >= 0) { const C = CANCION.con[k]; if (C) RC.innerHTML = C.map(([e, h, x], q) => `<div class="rp-c rp-c${q}"><i>${e}</i><b>${h}</b><span>${x}</span></div>`).join(''); else if (!CANCION.con[k - 1]) RC.innerHTML = ''; } if (k >= 0) { sub.classList.remove('ve'); void sub.offsetWidth; sub.textContent = CANCION.lin[k][1]; sub.classList.add('ve'); S.classList.add('habla'); } else { S.classList.remove('habla'); if (t > CANCION.lin[CANCION.lin.length - 1][0]) sub.classList.remove('ve'); } }
      if (!cerro && t >= CANCION.fin) { cerro = true; S.classList.remove('abre'); S.classList.add('cierra'); setTimeout(() => { if (vivo()) { sub.textContent = '👏👏👏'; sub.classList.add('ve'); } }, 1500); }
    }, 100);
  }
  function teatro(desp) {
    const a = A(), M = a.createGain(); M.gain.value = 1; M.connect(a.destination); const t0 = a.currentTime;
    const nota = (f, t, d, v, tipo = 'triangle') => { const o = a.createOscillator(), g = a.createGain(); o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + t); g.gain.linearRampToValueAtTime(v, t0 + t + .02); g.gain.exponentialRampToValueAtTime(.0008, t0 + t + d); o.connect(g).connect(M); o.start(t0 + t); o.stop(t0 + t + d + .05); };
    const pad = (fs, t, d, v) => { const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const g = a.createGain(); g.gain.setValueAtTime(0, t0 + t); g.gain.linearRampToValueAtTime(v, t0 + t + .9); g.gain.setValueAtTime(v, t0 + t + d - .6); g.gain.linearRampToValueAtTime(0, t0 + t + d + .2); lp.connect(g).connect(M);
      fs.forEach(f => [-4, 4].forEach(dt => { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(lp); o.start(t0 + t); o.stop(t0 + t + d + .3); })); };
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const aplausos = (t, d) => { for (let i = 0; i < d * 55; i++) { const s = t + Math.random() * d, v = .05 + Math.random() * .1 * Math.min(1, (t + d - s) / 1.2 + .2); ruido(s, .035, 1800 + Math.random() * 2200, v); } };
    // la música: Am – F – C – G (suave y un poquito triste): piano en arpegios y cuerdas de la orquesta
    const PROG = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], MEL = [76, 72, 71, 72, 69, 72, 74, 71];
    const musica = (ini, fin) => { let t = ini, c = 0; while (t < fin) { const ch = PROG[c % 4], T = 2.6;
        [0, 1, 2, 1, 0, 1, 2, 1].forEach((j, q) => nota(hz(ch[j] + 12), t + q * T / 8, 1.4, .07));
        nota(hz(ch[0] - 12), t, 2.6, .09, 'sine'); pad(ch.map(hz), t, T, .018);
        if (c % 2 === 0) nota(hz(MEL[(c / 2) % 8 | 0]), t + .1, 2.2, .045, 'sine'); t += T; c++; } };
    const VOZ = desp ? TEL_DUR : [2.14], ABRE = 2.2, GAP = .75;
    const habla = VOZ.reduce((s, d) => s + d + GAP, 0), fin = ABRE + habla + (desp ? 1.8 : .6), cierre = fin + 2.2, total = cierre + (desp ? 3.6 : .4);
    if (desp) { musica(.3, fin + 1.2); aplausos(fin + 1.6, 4); } else { [523, 659, 784, 1047].forEach((f, j) => nota(f, ABRE - .3 + j * .12, .6, .16)); aplausos(fin + 1.6, 1.6); }
    ruido(.1, 1.8, 400, .05); ruido(fin + .2, 1.8, 400, .05);                   // el «fssshh» del telón al abrir y al cerrar
    const fig = n => window.moliDibujo ? moliDibujo(n) : IMG(n);
    const ORQ = [['🎻', 'feliz'], ['🎺', 'genial'], ['🪈', 'curiosa'], ['🥁', 'salta'], ['🎻', 'idea'], ['🎷', 'estrellas']];
    const orq = desp ? `<div class="tl-orq">${ORQ.map(([e, im], q) => `<div class="tl-mus" style="--r:${q * .37}s"><img src="${fig(im)}" alt=""><i>${e}</i></div>`).join('')}</div>
      <div class="tl-piano"><img src="${fig('pensativa')}" alt=""><svg viewBox="0 0 220 120" aria-hidden="true"><path d="M10 40 L150 40 Q210 40 212 80 L212 92 L10 92 Z" fill="#111827" stroke="#374151" stroke-width="3"/><path d="M30 40 L110 6 L120 10 L60 40Z" fill="#1f2937"/>
        <rect x="14" y="60" width="140" height="16" fill="#f8fafc"/>${Array.from({ length: 13 }, (_, q) => `<rect x="${20 + q * 10.5}" y="60" width="5" height="9" fill="#111827"/>`).join('')}<rect x="20" y="92" width="8" height="26" fill="#111827"/><rect x="190" y="92" width="8" height="26" fill="#111827"/></svg><i class="tl-notas">🎵</i></div>` : '';
    const notas = desp ? Array.from({ length: 10 }, (_, q) => `<i class="tl-nota" style="left:${8 + q * 9}%;--d:${3 + q % 3}s;--r:${-q * .6}s">${q % 2 ? '🎵' : '🎶'}</i>`).join('') : '';
    mostrar(`<div class="an-st an-tel${desp ? ' desp' : ''}"><div class="tl-luz"></div>${notas}<div class="tl-esc">${orq}
      <div class="tl-main"><img src="${fig(desp ? 'feliz' : 'hola')}" alt=""><svg class="tl-mic" viewBox="0 0 60 200" aria-hidden="true"><rect x="27" y="40" width="6" height="150" fill="#9ca3af"/><ellipse cx="30" cy="194" rx="26" ry="6" fill="#4b5563"/>
        <rect x="18" y="8" width="24" height="38" rx="12" fill="#374151"/><rect x="18" y="8" width="24" height="20" rx="10" fill="#9ca3af"/>${Array.from({ length: 4 }, (_, q) => `<line x1="20" x2="40" y1="${12 + q * 4}" y2="${12 + q * 4}" stroke="#4b5563" stroke-width="1.5"/>`).join('')}</svg></div></div>
      <div class="tl-sub"></div><div class="tl-cort izq"></div><div class="tl-cort der"></div><div class="tl-val"></div></div>`, total * 1000, 'teatro');
    const S = capa.querySelector('.an-tel'), sub = S.querySelector('.tl-sub'), vivo = () => S.isConnected && capa.classList.contains('on');
    const parar = () => { try { M.gain.cancelScheduledValues(a.currentTime); M.gain.setTargetAtTime(0, a.currentTime, .15); } catch (e) {} try { au.pause(); } catch (e) {} };
    const vig = setInterval(() => { if (!vivo()) { clearInterval(vig); parar(); } }, 300);
    const au = new Audio(); au.volume = 1;
    setTimeout(() => S.classList.add('abre'), 100);
    const txt = desp ? TEL_TXT : ['¡Buenos días, niños del sexto A! ☀️'], arch = desp ? TEL_TXT.map((_, i) => 'desp-' + i) : ['saludo'];
    let ts = ABRE * 1000; txt.forEach((x, i) => { setTimeout(() => { if (!vivo()) return; sub.classList.remove('ve'); void sub.offsetWidth; sub.textContent = x; sub.classList.add('ve'); S.classList.add('habla');
        try { au.src = `audio/telon/${arch[i]}.mp3`; au.play().catch(() => {}); } catch (e) {} }, ts);
      ts += (VOZ[i] + GAP) * 1000; setTimeout(() => S.classList.remove('habla'), ts - GAP * 1000); });
    setTimeout(() => { if (vivo()) { S.classList.remove('abre'); S.classList.add('cierra'); } }, fin * 1000);
    setTimeout(() => { if (vivo() && desp) sub.textContent = '👏👏👏'; }, (fin + 1.6) * 1000);
  }
  function animar(k) {
    try { A().resume && A().resume(); } catch (e) {}
    if (k === 'ruleta') return ruleta();
    if (k === 'palmas') return palmas();
    const NAV = window.esNavidad && esNavidad();                       // 🎄 del 1 de noviembre al 6 de enero: avión navideño, tambor = trineo, atención = árbol
    // ===== 🫀 ANIMACIONES DEL CUERPO HUMANO (todas con respeto) =====
    const MI = n => window.moliDibujo ? moliDibujo(n) : IMG(n);
    if (k === 'shh') { molí3d('guiño'); sonido(7, (a, s, t) => { const f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.frequency.value = 500; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + 1.5); g.gain.linearRampToValueAtTime(0, t + 7); s.connect(f).connect(g).connect(a.destination); });
      for (let i = 0; i < 9; i++) { tono(60, i * .8, .18, 'sine', .45); tono(55, i * .8 + .22, .16, 'sine', .3); }      // 🤫🔴 Molí viaja en su nave por la sangre; se oye el corazón «pum-pum»
      const cel = Array.from({ length: 16 }, (_, q) => `<i class="vs-gl" style="top:${10 + (q * 37) % 78}%;--d:${2.2 + (q % 5) * .6}s;--r:${-(q * .45)}s;--s:${.6 + (q % 3) * .3}"></i>`).join('');
      return mostrar(`<div class="an-st an-vaso">${cel}<div class="vs-nave"><div class="vs-cap"><img src="${MI('decidida')}" alt=""></div><i class="vs-luz"></i></div>
        <div class="an-big shh">🤫 Shhhhh…</div><div class="an-bub">¡Viajamos en silencio por el cuerpo! ¡Respetamos las normas!</div></div>`, 7600, 'sangre'); }
    if (k === 'drum') { molí3d('feliz', 'saltar');                     // ❤️ ¡PUM-PUM! un corazón gigante late y la línea del monitor salta: ¡atentos!
      for (let i = 0; i < 7; i++) { const t0 = .3 + i * .85; tono(62, t0, .3, 'sine', .9); ruido(t0, .07, 160, .5); tono(58, t0 + .24, .25, 'sine', .6); ruido(t0 + .24, .06, 160, .35); }
      return mostrar(`<div class="an-st an-cora"><svg class="co-ecg" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60 H300 L330 10 L360 110 L390 30 L410 60 H600 L630 10 L660 110 L690 30 L710 60 H1000"/></svg>
        <div class="co-cor"><svg viewBox="0 0 400 360" aria-hidden="true"><defs><radialGradient id="cog" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fecdd3"/><stop offset=".5" stop-color="#f43f5e"/><stop offset="1" stop-color="#9f1239"/></radialGradient></defs><path d="M200 340 C70 250 20 170 40 100 C62 30 160 20 200 90 C240 20 338 30 360 100 C380 170 330 250 200 340Z" fill="url(#cog)" stroke="#881337" stroke-width="8"/><ellipse cx="110" cy="100" rx="40" ry="20" fill="#fff" opacity=".45" transform="rotate(-30 110 100)"/></svg></div>
        <img class="co-mo" src="${MI('salta')}" alt=""><div class="an-pum"><b>¡PUM!</b><b>¡PUM!</b><b>¡PUM!</b></div><div class="an-bub">❤️ ¡Nuestro corazón late al mismo ritmo! ¡Atentos!</div></div>`, 6800, 'corazon'); }
    if (k === 'acu') {                                                  // 🧠⚡ acuerdos: cada norma es un impulso que viaja por las neuronas y se enciende
      const L = [['✋', 'Levantamos la mano para participar'], ['🤐', 'No conversamos cuando otro habla'], ['🪑', 'Nos quedamos en nuestro sitio'], ['🤝', 'Respetamos a todos']], PASO = 4400;
      const N = [[14, 30], [38, 18], [62, 30], [86, 18]]; molí3d('feliz', 'señalar'); let i = 0;
      const lin = N.slice(1).map(([x, y], q) => `<line x1="${N[q][0]}" y1="${N[q][1]}" x2="${x}" y2="${y}"/>`).join('');
      const neu = N.map(([x, y], q) => `<div class="ne-n" style="left:${x}%;top:${y}%"><i></i><b>${q + 1}</b></div>`).join('');
      const paso = () => { if (!capa.classList.contains('on')) return; const x = L[i], n = capa.querySelectorAll('.ne-n')[i]; if (!n) return;
        const z = capa.querySelector('.ne-imp'); z.style.left = N[i][0] + '%'; z.style.top = N[i][1] + '%'; z.classList.remove('va'); void z.offsetWidth; z.classList.add('va');
        [1200, 1600, 2100].forEach((f, j) => tono(f, j * .05, .12, 'square', .05)); ruido(0, .15, 4000, .12);
        setTimeout(() => { n.classList.add('on'); [659, 880, 1047].forEach((f, j) => tono(f, j * .08, .35, 'triangle', .2));
          const c = capa.querySelector('.ne-card'); c.classList.remove('ve'); void c.offsetWidth; c.innerHTML = `<i>${x[0]}</i><b>${x[1]}</b>`; c.classList.add('ve'); i++; if (i < L.length) setTimeout(paso, PASO - 600); }, 600); };
      mostrar(`<div class="an-st an-neu"><h2>🧠 Acuerdos de convivencia: ¡encendemos nuestras neuronas!</h2><div class="ne-red"><svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true">${lin}</svg>${neu}<i class="ne-imp"></i></div>
        <div class="ne-card"><i>⚡</i><b>¡Cada norma enciende una neurona!</b></div><img class="ne-mo" src="${MI('feliz')}" alt=""></div>`, L.length * PASO + 2200, 'cerebro');
      return setTimeout(paso, 900); }
    if (k === 'rol') {                                                  // 🔬❓ ¡Misterio del microscopio! suena algo curioso, la imagen se enfoca y aparece un dato del cuerpo humano
      const OV = "<svg viewBox=\"0 0 100 100\" width=\"1.2em\"><circle cx=\"50\" cy=\"50\" r=\"46\" fill=\"none\" stroke=\"#fde68a\" stroke-width=\"5\" stroke-dasharray=\"2 6\" stroke-linecap=\"round\"/><circle cx=\"50\" cy=\"50\" r=\"38\" fill=\"#fff\" stroke=\"#e2e8f0\" stroke-width=\"4\"/><circle cx=\"56\" cy=\"46\" r=\"12\" fill=\"#fdba74\"/></svg>", ES = "<svg viewBox=\"0 0 120 60\" width=\"1.4em\"><path d=\"M45 30 C60 14 75 46 90 30 S108 16 118 30\" stroke=\"#2563eb\" stroke-width=\"5\" fill=\"none\" stroke-linecap=\"round\"/><ellipse cx=\"26\" cy=\"30\" rx=\"22\" ry=\"16\" fill=\"#60a5fa\" stroke=\"#1d4ed8\" stroke-width=\"3\"/><ellipse cx=\"18\" cy=\"24\" rx=\"7\" ry=\"4\" fill=\"#fff\" opacity=\".7\"/></svg>";
      const DS = {
        1: [['🧬', 'Las células sexuales, llamadas gametos, llevan solo la mitad de la información de las demás células.'], ['👶', 'Todos empezamos siendo una sola célula: ¡el cigoto!'], ['🌱', 'El sistema reproductor empieza a madurar en la pubertad, y cada persona la vive a su propio ritmo.'], ['🔬', 'Los óvulos y los espermatozoides son tan pequeños que se estudian con microscopio.'], ['🧠', 'Una glándula del cerebro del tamaño de un garbanzo, la hipófisis, controla el sistema reproductor.'], [OV, 'El óvulo es la célula más grande del cuerpo humano: ¡casi se puede ver a simple vista!']],
        2: [[ES, 'El espermatozoide es una de las células más pequeñas: ¡mide unos 0,05 milímetros!'], ['🌡️', 'Los testículos están fuera del cuerpo porque necesitan estar unos 2 grados más fríos.'], ['⏱️', 'Un espermatozoide tarda unos 70 días en formarse.'], ['🏊', 'El espermatozoide nada moviendo su cola, que se llama flagelo.'], ['🔋', 'La vesícula seminal produce un líquido con azúcar que da energía a los espermatozoides.'], ['💪', 'La testosterona produce los cambios de la pubertad en los varones, como el cambio de voz.']],
        3: [[OV, 'El óvulo es la célula más grande del cuerpo humano: ¡mide unos 0,1 milímetros!'], ['👧', 'Una niña nace con todos los óvulos que tendrá en su vida.'], ['📅', 'El ciclo menstrual dura unos 28 días, pero puede ser más corto o más largo, y eso es normal.'], ['🌸', 'En cada ciclo, normalmente el ovario libera un solo óvulo.'], ['⏳', 'Después de la ovulación, el óvulo vive solo entre 12 y 24 horas.'], ['🧠', 'Las hormonas FSH y LH las envía el cerebro para controlar el ciclo.']],
        4: [['❤️', 'El corazón del bebé empieza a latir en la semana 6 del embarazo.'], ['🧬', 'El cigoto tiene 46 cromosomas: 23 de la mamá y 23 del papá.'], ['🏠', 'Entre los días 6 y 10, el blastocisto se pega a la pared del útero: es la anidación.'], ['🔗', 'La placenta y el cordón umbilical llevan alimento y oxígeno al bebé.'], ['📏', 'Al final del primer trimestre el bebé mide unos 7 centímetros.'], ['👶', 'Hasta la semana 9 se le llama embrión; desde la semana 10, feto.']],
        5: [['🖐️', 'Las huellas digitales se forman antes de nacer y son únicas: ¡ni los gemelos las tienen iguales!'], ['👂', 'Desde la semana 20, el bebé ya puede escuchar la voz de su mamá.'], ['🫁', 'Antes de nacer, el bebé practica movimientos de respiración para entrenar sus pulmones.'], ['😴', 'En el tercer trimestre el bebé tiene horas de sueño y de vigilia, ¡como nosotros!'], ['🦴', 'Un recién nacido tiene cerca de 300 huesos; al crecer, algunos se unen y el adulto tiene 206.'], ['🧴', 'El vérnix es una crema blanca que protege la piel del bebé dentro del útero.'], ['😮', 'Desde el segundo trimestre el bebé puede tener hipo: la mamá lo siente como saltitos.']],
        6: [['🦇', 'La ecografía funciona como los murciélagos: lanza sonidos que rebotan y forman una imagen.'], ['🔇', 'El ultrasonido es tan agudo que nuestros oídos no lo pueden escuchar.'], ['💓', 'El corazón de un bebé late entre 110 y 160 veces por minuto: ¡casi el doble que el de un adulto!'], ['🛏️', 'La incubadora mantiene al bebé a unos 36 grados, como dentro del útero.'], ['💉', 'Algunas vacunas de la mamá también protegen al bebé durante sus primeros meses.'], ['🩺', 'Los controles del embarazo ayudan a descubrir problemas a tiempo.']] };
      const cs = window.cvSes, ses = cs && cs.u === '8' && DS[cs.n] ? cs.n : 0, D = ses ? DS[ses] : [].concat(...Object.values(DS)), ck = 'moli2:cur' + ses;   // 🔬 si estamos en una sesión de la Unidad 8, los datos son de esa sesión
      const x = D[(LS.get(ck, -1) + 1) % D.length]; LS.set(ck, D.indexOf(x)); molí3d('sorpresa');
      [392, 466, 523, 622, 698, 784].forEach((f, j) => tono(f, j * .32, .28, 'sine', .14)); for (let j = 0; j < 10; j++) tono(1800 + (j % 3) * 260, 2 + j * .07, .1, 'triangle', .05);   // tururú misterioso… ¡ding!
      setTimeout(() => [784, 1047, 1319].forEach((f, j) => tono(f, j * .1, .5, 'triangle', .22)), 2600);
      const bur = Array.from({ length: 14 }, (_, q) => `<i class="mi-bu" style="left:${(q * 37) % 100}%;--d:${4 + q % 4}s;--r:${-(q * .6)}s;--s:${.5 + (q % 3) * .4}"></i>`).join('');
      return mostrar(`<div class="an-st an-micro">${bur}<h2>🔬 ¿Qué hay en el microscopio?</h2><div class="mi-lente"><span>${x[0]}</span><i class="mi-q">?</i></div>
        <div class="mi-dato"><b>💡 ¿Sabías que…?</b><p>${x[1]}</p></div><img class="mi-mo" src="${MI('curiosa')}" alt=""></div>`, 11000, 'micro'); }
    if (k === 'telon' || k === 'desp') return teatro(k === 'desp');
    if (k === 'rap') { const c = window.cvSes, n = c && c.u === '8' ? c.n : 0; return cancion(CANCIONES['rap' + n] ? 'rap' + n : 'rap'); }   // 🎤 el rap de la sesión que está en pantalla (S3: el del ciclo)
    if (k === 'cancion') return cancion(k);
    if (k === 'titan') return titan();
    const falta = () => { const h = new Date(), d0 = new Date(h.getFullYear(), h.getMonth(), h.getDate()); let nav = new Date(h.getFullYear(), 11, 25);   // ⭐ cuenta regresiva a Navidad
      if (h.getMonth() === 0) return '🎄 ¡Feliz Navidad y feliz Año Nuevo! 🎉'; const n = Math.round((nav - d0) / 864e5);
      return n === 0 ? '🎄 ¡Hoy es Navidad! 🎁' : n < 0 ? '🎄 ¡Feliz Navidad! 🎁' : n === 1 ? '⭐ ¡Falta <b>1</b> día para Navidad! ⭐' : `⭐ ¡Faltan <b>${n}</b> días para Navidad! ⭐`; };
    if (k === 'angry' && NAV) { molí3d('feliz', 'señalar');            // 🎄⭐ Molí vuela al árbol, prende la estrella y suena «Jingle Bells»
      const JB = [[659,1],[659,1],[659,2],[659,1],[659,1],[659,2],[659,1],[784,1],[523,1.5],[587,.5],[659,4],[698,1],[698,1],[698,1.5],[698,.5],[698,1],[659,1],[659,1],[659,.5],[659,.5],[659,1],[587,1],[587,1],[659,1],[587,2],[784,2]];
      let tt = 2.5; JB.forEach(([f, d]) => { tono(f, tt, d * .2 + .1, 'triangle', .28); tono(f * 2, tt, .12, 'sine', .06); tt += d * .2; });
      tono(1568, 2.3, .5, 'sine', .25); tono(2093, 2.4, .7, 'sine', .2); ruido(2.3, 1.2, 6000, .08);
      for (let i = 0; i < 26; i++) [2637, 3136].forEach((f, q) => tono(f, 2.5 + i * .2 + q * .01, .12, 'triangle', .025));
      const B = [[200,150,'#ef4444'],[160,220,'#3b82f6'],[245,215,'#fbbf24'],[130,300,'#a855f7'],[205,285,'#ef4444'],[275,300,'#22d3ee'],[100,380,'#fbbf24'],[175,370,'#3b82f6'],[250,385,'#ef4444'],[310,375,'#a855f7']];
      const luces = Array.from({ length: 22 }, (_, q) => { const y = 130 + q * 12.5, w = (y - 70) * .62, x = 200 + Math.sin(q * 1.9) * w * .85; return `<circle class="an-foco" cx="${x.toFixed(0)}" cy="${y}" r="6" style="--d:${(q % 5) * .15}s;--c:${['#fde047', '#f87171', '#60a5fa', '#4ade80', '#f0abfc'][q % 5]}"/>`; }).join('');
      const est = Array.from({ length: 30 }, (_, q) => `<b class="an-est" style="left:${(q * 53) % 100}%;top:${(q * 29) % 70}%;--t:${1 + q % 4 * .5}s"></b>`).join('');
      const nieve = Array.from({ length: 26 }, (_, q) => `<i class="an-copo" style="left:${(q * 31) % 100}%;--d:${4 + q % 5}s;--r:${-(q * .7)}s;--s:${.5 + (q % 4) * .25}">❄</i>`).join('');
      mostrar(`<div class="an-st an-arb">${est}${nieve}<div class="an-esc"><svg class="an-tree" viewBox="0 0 400 470" aria-hidden="true">
        <rect x="178" y="420" width="44" height="40" rx="6" fill="#7c4a1e"/><rect x="150" y="440" width="100" height="26" rx="6" fill="#b91c1c"/>
        <path d="M200 70 L330 260 L280 260 L360 420 L40 420 L120 260 L70 260 Z" fill="#15803d" stroke="#14532d" stroke-width="6" stroke-linejoin="round"/>
        <path d="M120 260 Q200 290 280 260 M90 340 Q200 372 310 340" stroke="#fbbf24" stroke-width="5" fill="none" stroke-dasharray="2 12" stroke-linecap="round"/>
        ${B.map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="12" fill="${c}" stroke="#fff" stroke-width="2"/>`).join('')}${luces}
        <g class="an-tope"><circle class="an-halo" cx="200" cy="52" r="56" fill="url(#anHalo)"/><path d="M200 12 L211 42 L243 42 L217 61 L227 92 L200 73 L173 92 L183 61 L157 42 L189 42 Z" fill="#fde047" stroke="#ca8a04" stroke-width="3" stroke-linejoin="round"/></g>
        <defs><radialGradient id="anHalo"><stop offset="0" stop-color="#fff7c2" stop-opacity=".95"/><stop offset="1" stop-color="#fde047" stop-opacity="0"/></radialGradient></defs></svg>
        <div class="an-mvu"><img class="an-m" src="${IMG('estrellas')}" alt=""><i class="an-ests">⭐</i></div></div>
        <div class="an-falta">${falta()}</div><div class="an-bub">🎄 ¡Prestamos atención!</div></div>`, 8200, 'noche');
      return setTimeout(() => { const s = capa.querySelector('.an-arb'); s && s.classList.add('luz'); }, 2400); }
    if (k === 'angry') { molí3d('enojado'); helice(6.5); tono(110, .2, .9, 'sawtooth', .14); tono(98, .8, .9, 'sawtooth', .14);   // 😠🚁 Molí enojado en su helicóptero
      return mostrar(`<div class="an-st an-heli"><div class="an-hv">${HELI(IMG('enojado'))}<div class="an-vena">💢</div><div class="an-humo l">💨</div><div class="an-humo r">💨</div>
        <div class="an-soga"></div><div class="an-bub rojo an-colg">¡Prestamos atención!</div></div></div>`, 7000, 'rojo'); }
    if (/^g[1-6]$/.test(k)) { const g = +k[1] - 1, p = puntos(), antes = p[g] || 0; if (R.rol !== 'phone') { p[g] = antes + 1; LS.set(PK, p); } const ahora = p[g], lleno = ahora >= 10;
      molí3d(lleno ? 'estrellas' : 'feliz', 'saltar'); [523, 659, 784].forEach((f, j) => tono(f, j * .1, .25, 'triangle', .3)); if (lleno) [784, 988, 1175, 1568].forEach((f, j) => tono(f, .4 + j * .12, .35, 'triangle', .3));
      // 🏊⚪ carrera de espermatozoides: cada grupo es un espermatozoide; con cada punto avanza hacia el óvulo (10 puntos = llega)
      const X = n => 9 + 64 * Math.min(10, n) / 10, ESP = c => `<svg viewBox="0 0 120 40" aria-hidden="true"><path class="cr-cola" d="M40 20 C55 8 70 32 85 20 S105 8 118 20" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="24" cy="20" rx="20" ry="14" fill="${c}" stroke="#fff" stroke-width="3"/><ellipse cx="18" cy="15" rx="7" ry="4" fill="#fff" opacity=".6"/><circle cx="12" cy="20" r="3" fill="#1e293b"/></svg>`;
      mostrar(`<div class="an-st an-cr${lleno ? ' lleno' : ''}"><div class="cr-tit">${lleno ? `🏆 ¡El espermatozoide del Grupo ${g + 1} llegó al óvulo!` : `🏊 ¡+1 punto para el Grupo ${g + 1}!`}</div>
        <div class="cr-ov"><i class="cr-zona"></i><i class="cr-nuc"></i></div><div class="cr-meta">⚪ Meta: 10 puntos</div>
        <div class="cr-pis">${GC.map((c, j) => { const v = p[j] || 0, de = j === g ? (R.rol !== 'phone' ? antes : Math.max(0, v - 1)) : v; return `<div class="cr-ln${j === g ? ' yo' : ''}" style="--c:${c}"><b>G${j + 1}</b><span class="cr-pt">${v}</span><div class="cr-esp" style="left:${X(de)}vw" data-x="${X(v)}">${ESP(c)}${j === g ? '<em>+1</em>' : ''}</div></div>`; }).join('')}</div>
        <img class="cr-mo" src="${IMG(lleno ? 'estrellas' : 'feliz')}" alt="">${lleno ? '<div class="an-conf">' + '<i></i>'.repeat(20) + '</div>' : ''}</div>`, lleno ? 7600 : 5400, 'carrera');
      setTimeout(() => { const e = capa.querySelector('.cr-ln.yo .cr-esp'); if (e) e.style.left = e.dataset.x + 'vw'; }, 500);
      return estado(); }
    if (k === 'fin') { const p = puntos(), mx = Math.max(0, ...GC.map((c, j) => p[j] || 0)), gan = GC.map((c, j) => j).filter(j => (p[j] || 0) === mx && mx > 0);
      for (let i = 0; i < 18; i++) golpe(i * .12); setTimeout(() => { [523, 659, 784, 1047].forEach((f, j) => tono(f, j * .15, .5, 'triangle', .35)); ruido(.6, 2.5, 2000, .15); }, 2600);
      molí3d('sorpresa'); setTimeout(() => molí3d(gan.length ? 'estrellas' : 'pensativo', 'girar'), 2700);
      return mostrar(`<div class="an-st an-fin"><div class="an-tel l"></div><div class="an-tel r"></div><div class="an-luz"></div><h2 class="an-quien">¿Quién ganó? 🥁</h2>
        <div class="an-win"><img class="an-m bota" src="${IMG(gan.length ? 'estrellas' : 'pensativa')}" alt="">${gan.length ? `<b>🏆 ${gan.length > 1 ? '¡Empate! ' : ''}${gan.map(j => 'Grupo ' + (j + 1)).join(' y ')}</b><span>${mx} puntos</span>` : '<b>Aún no hay puntos</b>'}
        <div class="an-rk">${GC.map((c, j) => [j, p[j] || 0]).sort((a, b) => b[1] - a[1]).map(([j, v], r) => `<span style="--c:${GC[j]}">${r + 1}.º G${j + 1} · ${v}</span>`).join('')}</div></div>${gan.length ? '<div class="an-conf">' + '<i></i>'.repeat(22) + '</div>' : ''}</div>`, 16000, 'oscuro'); }
  }
  // ---- 👏 palmas: Molí aplaude «palma … palma palma palma palma» y los niños responden «palma palma» (dos veces) ----
  let PAL = null;
  function palmas() {
    if (PAL) PAL.parar();
    const B = [{ t: 0, q: 'm' }, { t: .9, q: 'm' }, { t: 1.14, q: 'm' }, { t: 1.38, q: 'm' }, { t: 1.62, q: 'm' }, { t: 2.35, q: 'n' }, { t: 2.65, q: 'n' }];   // un compás
    const R = 3.6, VUELTAS = 2, golpes = [];
    for (let v = 0; v < VUELTAS; v++) B.forEach(b => golpes.push({ ...b, t: 1.8 + v * R + b.t, v }));
    const fin = 1.8 + VUELTAS * R + .6;
    mostrar(`<div class="an-st an-pal"><div class="pal-mo"><canvas></canvas><img class="an-m bota" src="${IMG('feliz')}" alt="" hidden></div>
      <div class="pal-txt"><b class="pal-q">👏 ¡Aplaudimos con Molí!</b></div>
      <div class="pal-rit">${B.map((b, j) => `${j === 1 ? '<span class="pal-sep"></span>' : j === 5 ? '<span class="pal-sep g"></span>' : ''}<i class="${b.q}" data-j="${j}">👏</i>`).join('')}</div>
      <div class="pal-et"><span class="m">MOLÍ</span><span class="n">¡USTEDES!</span></div></div>`, (fin + 2.4) * 1000, 'naranja');
    const st = capa.querySelector('.an-pal'), cv = st.querySelector('canvas'), x = window.Guion && Guion.tres ? Guion.tres(cv) : null;
    if (!x) { cv.hidden = true; st.querySelector('img').hidden = false; }
    const M = x && x.m, T = [], t0 = performance.now(), q = st.querySelector('.pal-q');
    const en = (s, f) => T.push(setTimeout(f, s * 1000));
    PAL = { parar() { T.forEach(clearTimeout); if (x) x.parar(); if (PAL && PAL.st === st) PAL = null; }, st };
    try { A().resume && A().resume(); } catch (e) {}
    const aplauso = (t, v) => { ruido(t, .05, 1700, v); ruido(t, .03, 3200, v * .6); };   // el «clap» (sin archivos)
    if (M) { M.expr('feliz'); M.accion('saludar'); }
    en(.9, () => { q.textContent = '👀 ¡Miren y escuchen!'; if (M) M.palma(0); });
    golpes.forEach(g => {
      const j = B.findIndex(b => Math.abs(b.t - (g.t - 1.8 - g.v * R)) < 1e-6), el = () => st.querySelector(`.pal-rit i[data-j="${j}"]`);
      if (g.q === 'm') { en(g.t - .07, () => M && M.palma(1)); en(g.t + .06, () => M && M.palma(0)); en(g.t, () => aplauso(0, .7)); }   // el sonido sale junto con el golpe de manos
      en(g.t, () => { const e = el(); if (!e) return; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); });
      if (j === 0) en(g.t - .15, () => { q.textContent = g.v ? '🔁 ¡Otra vez!' : '👏 Molí aplaude…'; st.classList.remove('turno'); st.querySelectorAll('.pal-rit i').forEach(i => i.classList.remove('on')); if (M) { M.palma(0); M.expr('feliz'); } });
      if (j === 5) en(g.t - .45, () => { q.textContent = '🙌 ¡Ahora ustedes!'; st.classList.add('turno'); if (M) { M.palma(null); M.expr('estrellas'); M.accion('señalar', 1); } });
    });
    en(fin, () => { q.textContent = '🌟 ¡Muy bien! ¡Estamos atentos!'; st.classList.remove('turno'); st.classList.add('fin'); if (M) { M.palma(null); M.expr('estrellas'); M.accion('saltar'); } [523, 659, 784].forEach((f, k) => tono(f, k * .12, .3, 'triangle', .3)); });
    en(fin + 2.3, () => PAL && PAL.st === st && PAL.parar());
  }
  // ---- sorteo: los nombres giran y se detiene en el elegido ----
  async function sorteo(arg) {
    const [sec, key] = String(arg).split('|'); let E = [];
    try { E = (await Docente.estudiantes()).filter(e => e.section === sec); } catch (e) {}
    const w = E.find(e => e.key === key); if (!w) return;
    molí3d('sorpresa');
    mostrar(`<div class="an-st an-sr"><img class="an-m flota" src="${IMG('curiosa')}" alt=""><h2>🎲 Sorteo · ${MD.espInfo().gn} ${esc(sec)}</h2><div class="an-nom"><span></span></div></div>`, 20000, 'azul');
    const sp = capa.querySelector('.an-nom span'), otros = E.filter(e => e !== w).sort(() => Math.random() - .5).slice(0, 14); let d = 60, i = 0;
    const gira = () => { if (!sp.isConnected) return; if (d < 420) { sp.textContent = (otros.length ? otros[i++ % otros.length] : w).name; tono(500 + Math.random() * 300, 0, .05, 'square', .08); d *= 1.13; setTimeout(gira, d); }
      else { sp.textContent = w.name; capa.querySelector('.an-sr').classList.add('win'); [523, 659, 784, 1047].forEach((f, j) => tono(f, j * .12, .4, 'triangle', .3)); molí3d('estrellas', 'saltar'); } };
    gira();
  }
  // ---- temporizador: arriba, junto a Molí ----
  const tmx = document.createElement('div'); tmx.id = 'tmx'; let tmI = 0;
  function timer(min) { quitarTimer(); if (!tmx.isConnected) document.body.appendChild(tmx); const fin = Date.now() + min * 60000; tmx.className = 'on';
    const tic = () => { const r = Math.max(0, fin - Date.now()), s = Math.ceil(r / 1000); tmx.innerHTML = `<img src="${IMG('decidida')}" alt=""><b>⏱️ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b>`; tmx.classList.toggle('warn', s <= 60);
      if (r <= 0) { clearInterval(tmI); tmx.classList.add('end'); tmx.innerHTML = `<img src="${IMG('curiosa')}" alt=""><b>⏰ ¡Tiempo!</b>`; for (let i = 0; i < 6; i++) tono(880, i * .3, .18, 'square', .15); molí3d('sorpresa', 'saltar'); setTimeout(quitarTimer, 15000); } };
    tic(); tmI = setInterval(tic, 500); }
  function quitarTimer() { clearInterval(tmI); tmx.className = ''; tmx.innerHTML = ''; }
  // ---- puntos de los grupos ----
  const PK = 'moli2:grpts';
  const puntos = () => LS.get(PK, [0, 0, 0, 0, 0, 0]);
  const puntosReset = () => LS.set(PK, [0, 0, 0, 0, 0, 0]);
  try { const nv = performance.getEntriesByType('navigation')[0]; if (nv && nv.type === 'reload') puntosReset(); } catch (e) {}   // 🔄 al recargar la página (F5) los puntos de los grupos empiezan de cero

  window.Remoto = { comoLaptop, comoCelular, detener, animar, timer, sorteo, ejecutar, estado: () => ({ ...R }) };
})();
