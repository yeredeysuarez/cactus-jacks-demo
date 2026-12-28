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

  // Letra más grande, para leer la carta en la mesa. Se recuerda en este dispositivo.
  const raizH = document.documentElement, letras = $$('[data-letra]'), marcaL = () => letras.forEach(b => b.setAttribute('aria-pressed', raizH.classList.contains('grande')));
  letras.forEach(b => b.addEventListener('click', () => {
    const y = b.getBoundingClientRect().top, fija = () => scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' }), si = raizH.classList.toggle('grande'); marcaL();
    try { if (si) localStorage.cjLetra = 1; else localStorage.removeItem('cjLetra'); } catch { /* sin almacenamiento: solo en esta visita */ }
    fija(); setTimeout(fija, 60); // el botón no se mueve de sitio
  })); marcaL();

  const movil = matchMedia('(max-width: 47.99rem)'), quieto = matchMedia('(prefers-reduced-motion: reduce)');
  // Las tiras de fotos se deslizan en el móvil: también con teclado.
  $$('.tira').forEach(m => { const pon = () => { if (movil.matches) { m.tabIndex = 0; m.setAttribute('role', 'group'); m.setAttribute('aria-label', m.dataset.nombre); } else ['tabindex', 'role', 'aria-label'].forEach(a => m.removeAttribute(a)); }; pon(); movil.addEventListener('change', pon); });

  // Agenda: eventos por fecha concreta (f) o repetidos cada semana (d).
  const datos = $('#agenda-datos'), eventos = datos ? JSON.parse(datos.textContent) : [];
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  const tipos = es ? { musica: 'Música', espectaculo: 'Show', deporte: 'Deporte' } : { musica: 'Music', espectaculo: 'Show', deporte: 'Sport' }, pend = es ? 'Hora por confirmar' : 'Time to be confirmed';
  const linea = (e, li) => { li.className = 'ev' + (e.c ? ' anulado' : ''); li.append(el('strong', '', e.c ? (es ? 'Cancelado' : 'Cancelled') : hora(e.h) || pend)); const d = el('span'); d.append(el(e.c ? 's' : 'b', '', e.n), el('small', '', tipos[e.k])); if (e.a && e.a !== e.n) d.append(el('p', 'artista', e.a)); if (e.x) d.append(el('p', '', e.x)); li.append(d); return li; };
  const orden = x => !x ? '99' : x < '06' ? '9' + x : x, enFecha = f => eventos.filter(e => e.f ? e.f === f : e.d === diaDe(f) && (!e.i || f >= e.i) && (!e.j || f <= e.j) && !(e.z || []).includes(f)).sort((a, b) => orden(a.h).localeCompare(orden(b.h)));
  const sem = $('[data-semana]');
  if (sem) {
    // Semana actual y las cuatro siguientes. Las fechas se calculan aquí: los cambios de mes y de año salen solos.
    const bs = $$('.dias button', sem), ps = $$('[data-panel]', sem), base = ps.map(p => $('li', p)), lunes0 = suma(noche, -((diaDe(noche) + 6) % 7)), SEMANAS = 4, nav = $('.sem', sem), pasos = $$('[data-paso]', nav); let n = 0;
    const ver = id => { bs.forEach(b => b.setAttribute('aria-pressed', b.dataset.ver === id)); ps.forEach(p => p.classList.toggle('on', p.dataset.panel === id)); };
    const pinta = () => {
      const lunes = suma(lunes0, n * 7), fin = suma(lunes, 6), o = { day: 'numeric', month: 'long' }, anyo = lunes.slice(0, 4) !== fin.slice(0, 4);
      $('[data-rango]', nav).textContent = `${texto(lunes, lunes.slice(0, 7) === fin.slice(0, 7) ? { day: 'numeric' } : anyo ? { ...o, year: 'numeric' } : o)} – ${texto(fin, { ...o, year: 'numeric' })}`.replace(' –', '\u00a0–');
      pasos[0].disabled = n === 0; pasos[1].disabled = n === SEMANAS;
      bs.forEach((b, i) => {
        const f = suma(lunes, i), p = ps[i], ul = $('ul', p), nada = $('.nada', p), hoyEs = f === noche;
        $('.num', b).textContent = +f.slice(8); $('time', p).textContent = texto(f, o); $('time', p).dateTime = f;
        $('.hoy-m', b).hidden = !hoyEs; b.classList.toggle('es-hoy', hoyEs); b.classList.remove('hay');
        if (!tramo(f)) { ul.replaceChildren(el('li', '', es ? 'Cerrado' : 'Closed')); nada.hidden = true; return; }
        const hay = enFecha(f), lis = hay.map(e => { const li = linea(e, el('li')); li.dataset.h = e.h || ''; return li; });
        ul.replaceChildren(...[base[i], ...lis].sort((a, b) => orden(a.dataset.h).localeCompare(orden(b.dataset.h))));
        b.classList.toggle('hay', hay.length > 0); nada.hidden = hay.some(e => !e.c);
      });
    };
    const semanaA = (k, dia) => { if (k < 0 || k > SEMANAS) return; n = k; pinta(); ver(dia ?? (n ? '1' : String(diaDe(noche)))); };
    bs.forEach(b => b.addEventListener('click', () => ver(b.dataset.ver)));
    pasos.forEach(b => b.addEventListener('click', () => { semanaA(n + +b.dataset.paso); if (b.disabled) pasos.find(x => x !== b).focus(); }));
    semanaA(0);
    // Móvil: deslizar el panel con el dedo pasa de un día a otro. Los botones hacen lo mismo.
    const caja = $('.dias-p', sem); let x0, y0;
    caja.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    caja.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) < 50 || Math.abs(dx) < 1.5 * Math.abs(dy)) return; const i = ps.findIndex(p => p.classList.contains('on')) + (dx < 0 ? 1 : -1); if (bs[i]) ver(bs[i].dataset.ver); else semanaA(n + (dx < 0 ? 1 : -1), dx < 0 ? '1' : '0'); }, { passive: true });
  }
  $$('[data-prox]').forEach(z => {
    const ol = $('ol', z), l = [];
    for (let i = 0; i < 60 && l.length < 6; i++) { const f = suma(noche, i); if (tramo(f)) enFecha(f).filter(e => !e.c && (e.f || i < 7)).forEach(e => l.push([f, e])); }
    if (!l.length) return;
    l.slice(0, 6).forEach(([f, e]) => { const li = el('li'), t = el('time', '', texto(f, { weekday: 'short', day: 'numeric', month: 'short' })); t.dateTime = f; li.append(t); ol.append(linea(e, li)); });
    z.hidden = false;
  });

  // Portada: lo que se sirve hasta cierta hora pasa a «terminado» cuando toca. La tarjeta del bar usa [data-estado].
  const dia = $('[data-hoy]');
  if (dia) {
    const t = tramo(noche), v = deAyer ? h + 24 : h, s = $('[data-a]', dia);
    if (s) { s.hidden = !t; if (t && v >= +s.dataset.a) { const e = $('em', s); e.textContent = e.dataset.fin; s.classList.add('fin'); } }
    const ev = t ? enFecha(noche).filter(e => !e.c) : [], n = $('[data-noche]');
    if (ev.length) { $('span', n).textContent = ev.map(e => (e.h ? hora(e.h) + ' ' : '') + e.n).join(', '); n.hidden = false; }
  }

  // Safari deja a veces el control enfocado bajo la cabecera o la barra: se termina de colocar. Solo con teclado o al escribir.
  document.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) setTimeout(() => { if (document.activeElement === e.target) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' }); }, 60); });

  // Carta: buscador y sección actual en la fila de categorías.
  const q = $('#buscar');
  if (q) {
    const norm = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), est = $('#buscar-r'), borra = $('[type=reset]', q.form), secs = $$('.sec,.parte'), titulos = li => { const p = li.closest('.sub'); return (p ? $('h3', p).textContent + ' ' : '') + $('h2', li.closest('.sec:not(.sub)')).textContent; }, items = $$('.plato').map(li => ({ li, t: norm(li.textContent + ' ' + titulos(li)) }));
    const busca = () => {
      const v = norm(q.value), ps = v.split(/\s+/); let n = 0;
      items.forEach(({ li, t }) => { const ok = ps.every(p => t.includes(p)); li.hidden = !ok; if (ok) n++; });
      secs.forEach(s => { s.hidden = !$$('.plato', s).some(l => !l.hidden); });
      document.body.classList.toggle('buscando', !!v); $('.hoja').hidden = !n; borra.hidden = !v;
      est.textContent = !v ? '' : n ? (n === 1 ? est.dataset.uno : est.dataset.n.replace('%', n)) : est.dataset.nada;
    };
    q.addEventListener('input', busca); q.form.addEventListener('submit', e => { e.preventDefault(); q.blur(); });
    q.form.addEventListener('reset', () => setTimeout(() => { busca(); q.focus(); }));
    const fila = $('.chips ul'), chips = $$('.chips a'), partes = chips.map(a => document.getElementById(a.hash.slice(1)));
    const marca = i => chips.forEach((a, k) => { if (k !== i) return a.removeAttribute('aria-current'); a.setAttribute('aria-current', 'true'); fila.scrollTo({ left: a.offsetLeft - (fila.clientWidth - a.offsetWidth) / 2, behavior: quieto.matches ? 'instant' : 'smooth' }); });
    const vistas = new Set(), io = new IntersectionObserver(xs => { if (!movil.matches) return; xs.forEach(x => x.isIntersecting ? vistas.add(x.target) : vistas.delete(x.target)); marca(partes.findLastIndex(p => vistas.has(p))); }, { rootMargin: '-30% 0px -65% 0px' });
    partes.forEach(p => io.observe(p));
  }

  // Mapa de Google: solo se carga al pedirlo, en el sitio del plano. Así no pesa ni deja cookies al abrir la página.
  // Sin clave: mapa incrustado. Con clave en datos/local.json: mapa propio con el cactus de marcador. Si falla, vuelve el plano dibujado.
  const gm = $('[data-mapa]');
  if (gm) {
    const d = gm.dataset, lam = $('.lamina'), plano = lam.firstElementChild, abre = gm.textContent, cap = $('.plano figcaption'), aviso = gm.nextElementSibling; let puesto = false;
    const vuelve = () => { puesto = false; lam.replaceChildren(plano); gm.textContent = abre; cap.hidden = aviso.hidden = false; };
    const marco = () => { const f = el('iframe'); f.src = d.mapa; f.title = d.t; f.allowFullscreen = true; f.referrerPolicy = 'no-referrer-when-downgrade'; f.tabIndex = 0; lam.replaceChildren(f); f.focus({ preventScroll: true }); };
    const propio = () => {
      const c = el('div', 'gmapa'); c.setAttribute('role', 'region'); c.setAttribute('aria-label', d.t); c.tabIndex = -1; lam.replaceChildren(c);
      const falla = () => { if (puesto) marco(); }, reloj = setTimeout(falla, 8000);
      window.gm_authFailure = falla;
      window.cjMapa = () => { clearTimeout(reloj); if (!puesto) return; const G = window.google.maps, pos = { lat: +d.lat, lng: +d.lng }, i = el('img', 'gm-cactus'); i.src = d.icono; i.alt = ''; const m = new G.Map(c, { center: pos, zoom: 17, mapId: d.id, gestureHandling: 'cooperative', streetViewControl: false, mapTypeControl: false }); new G.marker.AdvancedMarkerElement({ map: m, position: pos, title: d.nombre, content: i }); c.focus({ preventScroll: true }); };
      if (window.google?.maps?.marker) return window.cjMapa();
      const s = el('script'); s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(d.clave)}&v=weekly&loading=async&libraries=marker&callback=cjMapa&language=${es ? 'es' : 'en-GB'}&region=ES`; s.async = true; s.onerror = () => { clearTimeout(reloj); falla(); }; document.head.append(s);
    };
    gm.parentElement.hidden = false;
    gm.addEventListener('click', () => { if (puesto) return vuelve(); if (navigator.onLine === false) return; puesto = true; gm.textContent = d.plano; cap.hidden = aviso.hidden = true; d.clave ? propio() : marco(); });
    addEventListener('offline', () => { if (puesto) vuelve(); });
  }

  // Plano: la calle se traza y el marcador cae una sola vez, al verlo.
  const pl = $('.plano'); if (pl) { const ve = new IntersectionObserver(x => { if (x[0].isIntersecting) { pl.classList.add('vista'); ve.disconnect(); } }, { threshold: .5 }); ve.observe(pl); }

  // Al abrir una página, ningún enlace ni botón queda a medias bajo la barra inferior: si uno cae justo en su borde, su bloque baja lo justo.
  const barra = $('.rapida'), movidos = [];
  const asoma = () => {
    if (!barra || scrollY > 4 || innerHeight >= document.documentElement.scrollHeight) return;
    const { display, position } = getComputedStyle(barra);
    if (display !== 'none' && position !== 'sticky') return;
    movidos.splice(0).forEach(e => { e.style.marginTop = ''; });
    if (display === 'none') return;
    const z = barra.getBoundingClientRect().top;
    for (let i = 0; i < 6; i++) {
      const e = $$(':is(main,.pie) :is(a,button,input)').find(x => { if (x.closest('.chips') || !x.checkVisibility?.({ visibilityProperty: true })) return false; const q = x.getBoundingClientRect(); return q.height <= 90 && q.top < z - 1 && q.bottom > z - 1; });
      if (!e) break;
      const b = e.closest('.dentro,.acc,.dias,.sem,.busca,.pie-a,.pie-b,ul,p') || e, falta = z + 4 - e.getBoundingClientRect().top;
      b.style.marginTop = parseFloat(getComputedStyle(b).marginTop) + falta + 'px'; movidos.push(b);
    }
  };
  asoma(); document.fonts?.ready.then(asoma); addEventListener('resize', asoma);
})();
