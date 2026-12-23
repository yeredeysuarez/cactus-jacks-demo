// C2: todo el contenido está en el HTML; este archivo añade interacción y coloca los eventos confirmados.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const es = document.documentElement.lang === 'es', loc = es ? 'es-ES' : 'en-GB';
  // Hora de Canarias, no la del teléfono. ?t=2026-12-22T20:15 permite probar cualquier momento.
  const forzada = new URLSearchParams(location.search).get('t');
  const ahora = () => {
    const m = forzada && forzada.match(/^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)/);
    if (m) return { f: m[1], h: +m[2] + m[3] / 60 };
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Atlantic/Canary', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    return { f: `${p.year}-${p.month}-${p.day}`, h: +p.hour + p.minute / 60 };
  };
  const { f: hoyF, h } = ahora();
  const suma = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diaDe = f => new Date(f + 'T12:00:00Z').getUTCDay();
  const texto = (f, o) => new Intl.DateTimeFormat(loc, { timeZone: 'UTC', ...o }).format(new Date(f + 'T12:00:00Z'));
  const hora = x => { if (!x) return ''; const [H, m] = x.split(':'); return es ? `${+H}:${m}` : `${H % 12 || 12}${m === '00' ? '' : '.' + m}${H < 12 ? 'am' : 'pm'}`; };
  const deNum = v => { const x = v % 24, H = Math.floor(x); return hora(`${String(H).padStart(2, '0')}:${String(Math.round((x - H) * 60)).padStart(2, '0')}`); };

  // Horario de datos/local.json: tramos [abre, cierra] en horas; más de 24 = madrugada del día siguiente.
  const H = JSON.parse($('#horas').textContent), tramo = f => f in H.x ? H.x[f] : H.s[diaDe(f)];
  const ayer = suma(hoyF, -1), tA = tramo(ayer), tH = tramo(hoyF), deAyer = !!tA && h + 24 < tA[1], abierto = deAyer || (!!tH && h >= tH[0] && h < tH[1]);
  const noche = deAyer ? ayer : hoyF; // mientras sigue abierto de madrugada, cuenta como la noche anterior
  $$('[data-estado]').forEach(e => {
    e.dataset.estado = abierto ? 'abierto' : 'cerrado';
    if (abierto) { e.textContent = e.dataset.abierto.replace('%', deNum((deAyer ? tA : tH)[1])); return; }
    for (let i = 0; i < 15; i++) { const f = suma(hoyF, i), t = tramo(f); if (t && (i || h < t[0])) { e.textContent = (i ? e.dataset.otro : e.dataset.cerrado).replace('#', texto(f, { weekday: 'long' })).replace('%', deNum(t[0])); return; } }
  });
  $$('[data-hasta]').forEach(e => { e.hidden = e.dataset.hasta < noche; });
  $$('[data-idioma]').forEach(a => a.addEventListener('click', () => { a.href = a.getAttribute('href').split(/[?#]/)[0] + location.search + location.hash; }));

  // Menú móvil: se cierra con Escape, al tocar fuera o al salir con el tabulador.
  const mas = $('.mas');
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && mas.open) { mas.open = false; $('summary', mas).focus(); } });
  document.addEventListener('click', e => { if (mas.open && !mas.contains(e.target)) mas.open = false; });
  $('nav', mas).addEventListener('click', e => { if (e.target.closest('a')) mas.open = false; });
  mas.addEventListener('focusout', e => { if (e.relatedTarget && !mas.contains(e.relatedTarget)) mas.open = false; });

  const grupo = (raiz, alVer) => {
    const bs = $$('button[data-ver]', raiz), ps = $$('[data-panel]', raiz);
    const ver = id => { bs.forEach(b => b.setAttribute('aria-pressed', b.dataset.ver === id)); ps.forEach(p => p.classList.toggle('on', p.dataset.panel === id)); };
    bs.forEach(b => b.addEventListener('click', () => ver(b.dataset.ver)));
    return ver;
  };
  $$('[data-selector]').forEach(s => grupo(s));
  // Las fotos de los paneles ocultos se piden al llegar a la sección o al tocarla, no al abrir la página.
  $$('[data-selector],[data-reloj]').forEach(s => {
    const listo = () => { s.classList.add('listo'); io.disconnect(); }, io = new IntersectionObserver(x => { if (x[0].isIntersecting) listo(); });
    io.observe($('.platos-l,.fases-p', s)); ['pointerover', 'focusin'].forEach(e => s.addEventListener(e, listo, { once: true }));
  });

  // Agenda: eventos por fecha concreta (f) o repetidos cada semana (d).
  const datos = $('#agenda-datos'), eventos = datos ? JSON.parse(datos.textContent) : [];
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  const sem = $('[data-semana]'), pend = es ? 'hora por confirmar' : 'time to be confirmed';
  const linea = e => { const d = el('div', 'ev' + (e.c ? ' anulado' : '')); d.append(el(e.c ? 's' : 'strong', '', e.n), el('span', '', e.c ? (es ? 'Cancelado' : 'Cancelled') : hora(e.h) || pend)); if (e.x) d.append(el('p', '', e.x)); return d; };
  const enFecha = f => eventos.filter(e => e.f ? e.f === f : e.d === diaDe(f) && (!e.i || f >= e.i) && (!e.j || f <= e.j) && !(e.z || []).includes(f)).sort((a, b) => ((a.h || '99') < '06' ? '9' + a.h : a.h || '99').localeCompare((b.h || '99') < '06' ? '9' + b.h : b.h || '99'));
  if (sem) {
    const lunes = suma(noche, -((diaDe(noche) + 6) % 7)), ver = grupo(sem);
    for (let i = 0; i < 7; i++) {
      const f = suma(lunes, i), d = String(diaDe(f)), b = $(`button[data-ver="${d}"]`, sem), p = $(`[data-panel="${d}"]`, sem);
      $('.num', b).textContent = +f.slice(8); $('time', p).textContent = texto(f, { day: 'numeric', month: 'long' }); $('time', p).dateTime = f;
      if (f === noche) { $('.hoy', b).hidden = false; b.classList.add('es-hoy'); }
      const hay = enFecha(f); if (hay.length) b.classList.add('hay');
      hay.forEach(e => { const li = $(`[data-k="${e.k}"]`, p), n = $('.nada', li); if (n) n.remove(); $('div', li).append(linea(e)); li.classList.add('con'); });
    }
    ver(String(diaDe(noche)));
  }
  $$('[data-prox]').forEach(z => {
    const ol = $('ol', z), l = [];
    for (let i = 0; i < 60 && l.length < 6; i++) { const f = suma(noche, i); enFecha(f).filter(e => !e.c && (e.f || i < 7)).forEach(e => l.push([f, e])); }
    if (!l.length) return;
    l.slice(0, 6).forEach(([f, e]) => { const li = el('li', 'k-' + e.k), t = el('time', '', texto(f, { weekday: 'short', day: 'numeric', month: 'short' })); t.dateTime = f; li.append(t, linea(e)); ol.append(li); });
    z.hidden = false;
  });

  // Selector horario
  const r = $('#hora');
  if (r) {
    const raiz = $('[data-reloj]'), out = $('#hora-t'), bs = $$('[data-fase]', raiz), ps = $$('[data-fase-panel]', raiz); let antes;
    const fase = v => v < 12 ? 'manana' : v < 15.5 ? 'dia' : v < 19 ? 'tarde' : v < 22.5 ? 'noche' : 'madrugada';
    const pinta = () => {
      const v = +r.value, f = fase(v); out.textContent = deNum(v); r.setAttribute('aria-valuetext', `${deNum(v)}, ${bs.find(b => b.dataset.fase === f).textContent}`);
      r.style.setProperty('--p', (v - r.min) / (r.max - r.min));
      if (f === antes) return; antes = f;
      bs.forEach(b => b.setAttribute('aria-pressed', b.dataset.fase === f)); ps.forEach(p => p.classList.toggle('on', p.dataset.fasePanel === f));
    };
    r.value = abierto ? Math.floor((deAyer ? h + 24 : h) * 2) / 2 : r.min;
    r.addEventListener('input', pinta); bs.forEach(b => b.addEventListener('click', () => { r.value = b.dataset.h; pinta(); })); pinta();
  }

  // Carta: el buscador abre las categorías con resultados y al borrar las deja como estaban.
  const q = $('#buscar'), norm = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), est = $('#buscar-r'), borra = $('[type=reset]', q.form), secs = $$('.sec');
  const items = $$('.plato').map(li => ({ li, t: norm(li.textContent + ' ' + $('h3,h4', li.closest('.sec')).textContent) })); let abiertas;
  const busca = () => {
    const v = norm(q.value), ps = v.split(/\s+/); let n = 0;
    if (v && !abiertas) abiertas = secs.filter(s => s.open);
    items.forEach(({ li, t }) => { const ok = ps.every(p => t.includes(p)); li.hidden = !ok; if (ok) n++; });
    secs.forEach(s => { s.hidden = !$$('.plato', s).some(l => !l.hidden); if (v) s.open = true; else if (abiertas) s.open = abiertas.includes(s); });
    if (!v) abiertas = null;
    document.body.classList.toggle('buscando', !!v); $('.todo').hidden = !$$('.todo .plato').some(l => !l.hidden); borra.hidden = !v;
    est.textContent = !v ? '' : n ? (n === 1 ? est.dataset.uno : est.dataset.n.replace('%', n)) : est.dataset.nada;
  };
  q.addEventListener('focus', () => setTimeout(() => { if (document.activeElement === q) q.scrollIntoView({ block: 'nearest', behavior: 'instant' }); }, 60)); // Safari deja el campo unos píxeles bajo la barra
  q.addEventListener('input', busca); q.form.addEventListener('submit', e => e.preventDefault());
  q.form.addEventListener('reset', () => setTimeout(() => { busca(); q.focus(); }));

  // Un enlace a un plato o a una categoría la despliega antes de llegar.
  const irA = hash => {
    const d = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1))); if (!d) return;
    if (q.value && d.closest('.carta')) { q.value = ''; busca(); }
    const det = d.closest('details:not(.mas)'); if (det) det.open = true;
    return d;
  };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a) irA(a.hash); });
  const llega = () => { const d = irA(location.hash); if (d) d.scrollIntoView(); };
  window.addEventListener('hashchange', llega); llega();

  // Sección actual en la cabecera, el menú y la barra inferior.
  const vistas = new Set(), partes = ['menu', 'whats-on', 'live-sports', 'about', 'gallery', 'find-us'].map(i => document.getElementById(i));
  const io = new IntersectionObserver(xs => {
    xs.forEach(x => x.isIntersecting ? vistas.add(x.target) : vistas.delete(x.target));
    const d = partes.filter(p => vistas.has(p)).pop();
    $$('.nav a,.mas nav a,.rapida a').forEach(a => { const s = document.getElementById(a.hash.slice(1)), si = d && (a.closest('.rapida') ? s.contains(d) : s === d); si ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
  }, { rootMargin: '-35% 0px -60% 0px' });
  partes.forEach(p => io.observe(p));
})();
