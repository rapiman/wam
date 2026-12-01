// MOLDEAR UNA CAPA, COMO EN EL KORG M1 (2026-11-25, JP: «copiarle los VDA, VDF, envelope… me
// refiero al gráfico», «todo, que quede bien complejo»). Tres hojas —Volumen, Filtro, Altura, cada
// una en su carpeta de la carátula (`ponerHoja`)— con su envolvente DIBUJADA (los puntos se arrastran: a los lados cambia el tiempo de ese tramo,
// arriba y abajo su nivel) y, debajo, las perillas de lo mismo con los números, lo de la capa, lo
// que hace la intensidad de la nota y lo que hace la tecla (+ alarga, x nada, − acorta cada tiempo).
//
// Todo son parámetros del plugin (`c1…`, `c2…`, `c3…`): se automatizan y se guardan con él.
//
// LA CURVA DEL FILTRO (2026-11-30, JP: «dale a ver la curva»): en la hoja Filtro, arriba de la
// envolvente, y en la carpeta Fácil (`crearCurva`), cuánto deja pasar el filtro de la capa en cada
// frecuencia, con el corte, la resonancia y, en el Morph, el cubo, el morph y la transformación tal
// como están las perillas (sin lo que les suman la envolvente, los vaivenes o la matriz). En el Morph
// se ven además, tenues, los cuatro filtros de las esquinas del cubo. Mientras suena una nota, una
// segunda línea (en el color de la tinta) muestra el filtro como está sonando, con la envolvente, los
// vaivenes y la matriz (lo manda el hilo de audio cada ~43 ms).
import { v, numero, el, lienzo, perilla, elegidor } from '../comun/controles.js';
import { t } from '../comun/idiomas.js';

const W = 536;
const H = 130;
const MESETA = 64; // el ancho del sostenido en el dibujo
const X0 = 8;
// El ancho de un tramo en el dibujo según su tiempo (escala logarítmica, de 0,5 ms a 10 s).
// la curva del filtro: su alto, sus frecuencias (de 20 Hz a 20 kHz, en escala logarítmica) y sus dB
const HC = 110;
const FRECS = Array.from({ length: 180 }, (_, i) => 20 * Math.pow(1000, i / 179));
const DB_ARRIBA = 18;
const DB_ABAJO = -36;
const anchoDe = (ms) => 4 + (106 * Math.log10(1 + Math.max(0, ms))) / 4;
const tiempoDe = (ancho) => Math.max(0.5, Math.min(10000, Math.pow(10, ((Math.max(4, ancho) - 4) * 4) / 106) - 1));

// Los puntos de cada envolvente: `t` el parámetro del tiempo del tramo que termina ahí, `l` el del
// nivel (o `fijo`). `meseta`: antes de este punto va el sostenido.
const PUNTOS = {
  vol: [{ fijo: 0 }, { t: 'vat', l: 'val' }, { t: 'vdt', l: 'vbp' }, { t: 'vst', l: 'vsl' }, { t: 'vrt', fijo: 0, meseta: true }],
  fil: [{ l: 'fl0' }, { t: 'fat', l: 'fal' }, { t: 'fdt', l: 'fbp' }, { t: 'fst', l: 'fsl' }, { t: 'frt', l: 'frl', meseta: true }],
  alt: [{ l: 'pl0' }, { t: 'pat', l: 'pal' }, { t: 'pdt', fijo: 0 }, { t: 'prt', l: 'prl', meseta: true }],
};
const BIPOLAR = { vol: false, fil: true, alt: true };
const ROTULOS = { vat: 'A', vdt: 'D', vst: 'S', vrt: 'R', fat: 'A', fdt: 'D', fst: 'S', frt: 'R', pat: 'A', pdt: 'D', prt: 'R' };
const FILAS = [
  ['capa', ''],
  ['zp', 'Morph'],
  ['f2', 'Filtro 2'],
  ['env', ''],
  ['vel', 'Intensidad de la nota'],
  ['tec', 'Tecla'],
];

export function crearMoldeado(nodo, N, colores) {
  let capa = 1;
  let hoja = 'vol';
  const valores = {};
  for (const p of N.PARAMS) valores[p.id] = p.defecto;
  const controles = {}; // id corto → control de la hoja de ahora
  let tomado = -1;

  const caja = el('div', 'padding:6px 10px 8px;');
  const dibujo = lienzo(W, H);
  dibujo.c.style.cursor = 'grab';
  const cuerpo = el('div', '');
  // la curva del filtro: una en la hoja Filtro y las que pidan otras carpetas
  const curvas = [];
  const nuevaCurva = () => {
    const x = lienzo(W, HC);
    x.c.style.display = 'block';
    x.c.style.marginBottom = '6px';
    curvas.push(x);
    return x;
  };
  const curvaHoja = nuevaCurva();
  let vivoCapas = null;
  caja.append(curvaHoja.c, dibujo.c, cuerpo);
  // grupos de controles de la capa puestos en otras carpetas (Fácil, Fuente): `crearGrupo`
  const extras = [];

  const id = (corto) => `c${capa}${corto}`;
  const leer = (corto) => Number(valores[id(corto)]);
  const mandar = (corto, x) => {
    valores[id(corto)] = x;
    void nodo.setParameterValues({ [id(corto)]: { id: id(corto), value: x, normalized: false } });
  };
  const paramDe = (corto) => N.PARAMS.find((p) => p.id === `c1${corto}`);
  const textoDe = (p, x) => `${numero(x, p.dec !== undefined ? p.dec : 0)}${p.unidad ? ` ${p.unidad}` : ''}`;

  // Un control para un parámetro de la capa (el corto, sin `cN`), anotado en `mapa`.
  const control = (p, mapa) => {
    const corto = p.id.slice(2);
    const nombre = t(p.corto || p.nombre.replace(/^Capa \d+: /, ''));
    if (p.tipo === 'choice') {
      const c = elegidor({
        nombre,
        opciones: p.opciones.map((x) => t(x)),
        alCambiar: (i) => {
          mandar(corto, i);
          pintarCurvas();
        },
      });
      const celda = el('div', `display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;${p.angosto ? '' : 'grid-column:span 2;'}`);
      celda.append(el('div', `color:${v('tinta2')};font-size:11px;white-space:nowrap;`, nombre), c.el);
      mapa[corto] = { ...c, poner: (x) => c.poner(Math.round(x)) };
      return celda;
    }
    const c = perilla({
      nombre,
      min: p.min,
      max: p.max,
      paso: p.paso || 1,
      log: !!p.log,
      porDefecto: p.defecto,
      formato: (x) => textoDe(p, x),
      alCambiar: (x) => {
        mandar(corto, x);
        pintar();
      },
    });
    mapa[corto] = c;
    return c.el;
  };

  // --- los controles de la hoja: por filas (lo de la capa, la envolvente, la intensidad, la tecla).
  // En Volumen, lo de la capa (nivel, afinación, retardo) va en la carpeta Fuente.
  // Morph solo se ve con el tipo Morph; lo de Filtro 2 queda tenue mientras esté apagado (JP, 2026-12-01)
  const piezas = {};
  const filasSub = {};
  const verFilas = () => {
    if (hoja !== 'fil') return;
    if (filasSub.zp) filasSub.zp.style.display = Math.round(leer('ft')) === 4 ? '' : 'none';
    const f2 = Math.round(leer('f2t')) !== 0;
    for (const [corto, e] of Object.entries(piezas)) if (corto.startsWith('f2') && corto !== 'f2t') e.style.opacity = f2 ? '' : '0.35';
  };
  const armar = () => {
    cuerpo.textContent = '';
    for (const k of Object.keys(piezas)) delete piezas[k];
    for (const k of Object.keys(filasSub)) delete filasSub[k];
    for (const k of Object.keys(controles)) delete controles[k];
    const ps = N.PARAMS.filter((p) => p.grupo === `c1${hoja}`);
    let lado = null;
    for (const [sub, rotulo] of FILAS) {
      // (en Altura, la intensidad va en la misma fila que la envolvente: JP, 2026-12-01)
      if (hoja === 'alt' && sub === 'capa') continue;
      if (sub === 'vel' || sub === 'tec') {
        const deCaja = ps.filter((p) => p.sub === sub);
        if (!deCaja.length) continue;
        if (!lado) {
          lado = el('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:6px;align-items:stretch;');
          cuerpo.append(lado);
        }
        const caja = el('div', `border:1px solid ${v('borde')};border-radius:3px;padding:2px 8px 6px;min-width:0;`);
        caja.append(el('div', `color:${v('tinta2')};font-size:11px;margin-bottom:2px;`, t(rotulo)));
        const dentro = el('div', 'display:flex;align-items:center;gap:6px;');
        const pila = el('div', 'flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;');
        for (const p of deCaja) {
          const e = control(p, controles);
          if (p.tipo === 'choice') {
            // la A, D, S o R al lado de su lista, una debajo de la otra
            e.style.flexDirection = 'row';
            e.style.gap = '4px';
            e.style.gridColumn = '';
            e.firstChild.style.width = '12px';
            pila.append(e);
          } else {
            e.style.flex = 'none';
            e.style.width = '64px';
            dentro.append(e);
          }
        }
        dentro.append(pila);
        caja.append(dentro);
        lado.append(caja);
        continue;
      }
      const deFila = ps.filter((p) => (p.sub === sub || (hoja === 'alt' && sub === 'env' && p.sub === 'capa')) && !(hoja === 'vol' && sub === 'capa'));
      if (!deFila.length) continue;
      const fila = el('div', `border:1px solid ${v('borde')};border-radius:3px;padding:2px 8px 6px;margin-top:6px;`);
      if (rotulo) fila.append(el('div', `color:${v('tinta2')};font-size:11px;margin-bottom:2px;`, t(rotulo)));
      const lugares = deFila.reduce((n, p) => n + (p.tipo === 'choice' && !p.angosto ? 2 : 1), 0);
      const grilla = el('div', `display:grid;grid-template-columns:repeat(${Math.max(lugares, 7)},minmax(0,1fr));gap:4px;align-items:start;`);
      for (const p of deFila) {
        const e = control(p, controles);
        piezas[p.id.slice(2)] = e;
        grilla.append(e);
      }
      fila.append(grilla);
      filasSub[sub] = fila;
      cuerpo.append(fila);
    }
    refrescar();
  };
  const refrescar = () => {
    verFilas();
    for (const mapa of [controles, ...extras]) for (const [corto, c] of Object.entries(mapa)) if (!c.agarrada()) c.poner(leer(corto));
    pintar();
  };

  // --- el dibujo
  const yDe = (nivel) => {
    const bip = BIPOLAR[hoja];
    const arriba = 10;
    const abajo = H - 14;
    return bip ? arriba + ((1 - nivel) / 2) * (abajo - arriba) : abajo - nivel * (abajo - arriba);
  };
  const nivelDe = (y) => {
    const bip = BIPOLAR[hoja];
    const arriba = 10;
    const abajo = H - 14;
    const r = (y - arriba) / (abajo - arriba);
    return Math.max(bip ? -1 : 0, Math.min(1, bip ? 1 - 2 * r : 1 - r));
  };
  // dónde cae cada punto
  const posiciones = () => {
    const out = [];
    let x = X0;
    for (const pt of PUNTOS[hoja]) {
      if (pt.meseta) x += MESETA;
      if (pt.t) x += anchoDe(leer(pt.t));
      const nivel = pt.l ? leer(pt.l) / 100 : pt.fijo;
      out.push({ x, y: yDe(nivel), pt });
    }
    return out;
  };
  const pintar = () => {
    const C = colores();
    const g = dibujo.g;
    g.fillStyle = C.pantalla;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = C.borde;
    g.strokeRect(0.5, 0.5, W - 1, H - 1);
    // la línea del cero
    g.strokeStyle = C.borde;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(0, Math.round(yDe(0)) + 0.5);
    g.lineTo(W, Math.round(yDe(0)) + 0.5);
    g.stroke();
    g.setLineDash([]);
    const ps = posiciones();
    // el sostenido, sombreado
    const im = PUNTOS[hoja].findIndex((p) => p.meseta);
    if (im > 0) {
      g.fillStyle = C.acento;
      g.globalAlpha = 0.12;
      g.fillRect(ps[im - 1].x, 1, MESETA, H - 2);
      g.globalAlpha = 1;
    }
    // la curva
    g.strokeStyle = C.acento;
    g.lineWidth = 2;
    g.beginPath();
    ps.forEach((q, i) => {
      if (i === 0) g.moveTo(q.x, q.y);
      else {
        if (q.pt.meseta) g.lineTo(ps[i - 1].x + MESETA, ps[i - 1].y);
        g.lineTo(q.x, q.y);
      }
    });
    g.stroke();
    g.lineWidth = 1;
    // los puntos y los rótulos de los tramos
    g.font = '10px system-ui, sans-serif';
    g.textAlign = 'center';
    ps.forEach((q, i) => {
      const movible = !!(q.pt.t || q.pt.l);
      g.fillStyle = i === tomado ? C.tinta : movible ? C.fondo : C.borde;
      g.strokeStyle = C.tinta;
      g.beginPath();
      g.arc(q.x, q.y, movible ? 5 : 3, 0, 2 * Math.PI);
      g.fill();
      g.stroke();
      if (q.pt.t) {
        const xa = q.pt.meseta ? ps[i - 1].x + MESETA : ps[i - 1].x;
        g.fillStyle = C.tinta2;
        g.fillText(ROTULOS[q.pt.t] || '', (xa + q.x) / 2, H - 3);
      }
    });
    if (im > 0) {
      g.fillStyle = C.tinta2;
      g.fillText(t('Sostenido'), ps[im - 1].x + MESETA / 2, 12);
    }
    pintarCurvas();
  };

  // --- la curva del filtro de la capa elegida
  // Un filtro de estado variable (como número complejo) en la frecuencia `f`.
  const svfC = (tipo, fc, fr, f) => {
    if (!tipo) return [1, 0];
    const k = 1 / (0.5 * Math.pow(40, Math.max(0, Math.min(100, fr)) / 100));
    const x = f / Math.max(20, fc);
    const dr = 1 - x * x;
    const di = k * x;
    const den = dr * dr + di * di;
    const nr = tipo === 1 ? 1 : tipo === 2 ? -x * x : 0;
    const ni = tipo === 3 ? x : 0;
    return [(nr * dr + ni * di) / den, (ni * dr - nr * di) / den];
  };
  // Los dos filtros juntos (dB en cada una de `FRECS`): el 1 y, si lo hay, el 2 en serie o en paralelo.
  // (`ov`: valores que reemplazan a las perillas, como los de lo que suena en vivo)
  const respuestaTotal = (ov) => {
    const Lv = (k) => (ov && ov[k] !== undefined ? ov[k] : leer(k));
    const ft = Math.round(leer('ft'));
    const f2t = Math.round(leer('f2t'));
    if (!f2t) return respuesta(undefined, undefined, ov);
    const fc = Lv('fc');
    const fr = Lv('fr');
    const H1 =
      ft === 4
        ? N.complejoZ(Math.round(leer('zcu')), Lv('zmo') / 100, Lv('ztr') / 100, fc / 2000, Math.pow(2, (Math.max(0, Math.min(100, fr)) - 10) / 45), 48000, FRECS)
        : FRECS.map((f) => svfC(ft, fc, fr, f));
    const b = Math.max(0, Math.min(1, leer('f2b') / 100));
    const ser = leer('f2m') < 0.5;
    return FRECS.map((f, i) => {
      const [ar, ai] = H1[i];
      const [br, bi] = svfC(f2t, Lv('f2c'), leer('f2r'), f);
      let r;
      let m;
      if (ser) {
        // H1 · ((1 − b) + b · H2)
        const cr = 1 - b + b * br;
        const ci = b * bi;
        r = ar * cr - ai * ci;
        m = ar * ci + ai * cr;
      } else {
        r = (1 - b) * ar + b * br;
        m = (1 - b) * ai + b * bi;
      }
      return 20 * Math.log10(Math.hypot(r, m) + 1e-12);
    });
  };
  // Cuánto deja pasar (dB) en cada una de `FRECS`, con los parámetros como están.
  const respuesta = (mo, tr, ov) => {
    const Lv = (k) => (ov && ov[k] !== undefined ? ov[k] : leer(k));
    const ft = Math.round(leer('ft'));
    const fc = Lv('fc');
    const fr = Lv('fr');
    if (ft === 4) {
      const qm = Math.pow(2, (Math.max(0, Math.min(100, fr)) - 10) / 45);
      return N.respuestaZ(Math.round(leer('zcu')), mo === undefined ? Lv('zmo') / 100 : mo, tr === undefined ? Lv('ztr') / 100 : tr, fc / 2000, qm, 48000, FRECS);
    }
    // los de siempre (variable de estado de 12 dB/oct): pasa bajos, altos o banda
    const k = 1 / (0.5 * Math.pow(40, Math.max(0, Math.min(100, fr)) / 100));
    return FRECS.map((f) => {
      if (!ft) return 0;
      const x = f / Math.max(20, fc);
      const den = Math.sqrt((1 - x * x) ** 2 + (k * x) ** 2);
      const m = ft === 1 ? 1 / den : ft === 2 ? (x * x) / den : x / den;
      return 20 * Math.log10(m + 1e-12);
    });
  };
  const xDeF = (f) => (Math.log(f / 20) / Math.log(1000)) * (W - 2) + 1;
  const yDeDb = (db) => 6 + ((DB_ARRIBA - Math.max(DB_ABAJO, Math.min(DB_ARRIBA, db))) / (DB_ARRIBA - DB_ABAJO)) * (HC - 18);
  const trazar = (g, dbs) => {
    g.beginPath();
    dbs.forEach((db, i) => {
      const x = xDeF(FRECS[i]);
      const y = yDeDb(db);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.stroke();
  };
  function pintarCurvas() {
    verFilas();
    if (!curvas.some((x) => x.c.isConnected || x === curvaHoja)) return;
    const C = colores();
    const ft = Math.round(leer('ft'));
    const dbs = respuestaTotal();
    // en vivo: el filtro como está sonando ahora, si suena algo en esta capa
    const vv = vivoCapas && vivoCapas[capa - 1];
    const dbsVivo = vv ? respuestaTotal({ fc: vv.fc, fr: vv.fr, zmo: vv.mo * 100, ztr: vv.tr * 100, f2c: vv.f2 }) : null;
    const esquinas = ft === 4 ? [[0, 0], [1, 0], [0, 1], [1, 1]].map(([mo, tr]) => respuesta(mo, tr)) : [];
    for (const { g } of curvas) {
      g.fillStyle = C.pantalla;
      g.fillRect(0, 0, W, HC);
      g.strokeStyle = C.borde;
      g.strokeRect(0.5, 0.5, W - 1, HC - 1);
      // la grilla: 100 Hz, 1 kHz y 10 kHz; +12, 0, −12 y −24 dB
      g.font = '9px system-ui, sans-serif';
      g.fillStyle = C.tinta2;
      g.textAlign = 'left';
      for (const [f, r] of [[100, '100'], [1000, '1k'], [10000, '10k']]) {
        const x = Math.round(xDeF(f)) + 0.5;
        g.strokeStyle = C.borde;
        g.beginPath();
        g.moveTo(x, 1);
        g.lineTo(x, HC - 12);
        g.stroke();
        g.fillText(r, x + 2, HC - 3);
      }
      for (const db of [12, 0, -12, -24]) {
        const y = Math.round(yDeDb(db)) + 0.5;
        g.strokeStyle = C.borde;
        g.setLineDash(db === 0 ? [] : [2, 3]);
        g.beginPath();
        g.moveTo(1, y);
        g.lineTo(W - 1, y);
        g.stroke();
        g.setLineDash([]);
        g.fillText(db > 0 ? `+${db}` : db < 0 ? `\u2212${-db}` : '0 dB', 3, y - 2);
      }
      // las esquinas del cubo, tenues
      g.strokeStyle = C.tinta2;
      g.globalAlpha = 0.35;
      for (const e of esquinas) trazar(g, e);
      g.globalAlpha = 1;
      // la curva, con su sombra hacia abajo
      g.strokeStyle = C.acento;
      g.lineWidth = 2;
      trazar(g, dbs);
      g.lineWidth = 1;
      if (dbsVivo) {
        g.strokeStyle = C.tinta;
        g.lineWidth = 1.5;
        trazar(g, dbsVivo);
        g.lineWidth = 1;
      }
      g.fillStyle = C.acento;
      g.globalAlpha = 0.12;
      g.beginPath();
      g.moveTo(xDeF(FRECS[0]), HC - 1);
      dbs.forEach((db, i) => g.lineTo(xDeF(FRECS[i]), yDeDb(db)));
      g.lineTo(xDeF(FRECS[FRECS.length - 1]), HC - 1);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      // qué filtro es
      g.fillStyle = C.tinta;
      g.textAlign = 'right';
      g.font = '10px system-ui, sans-serif';
      const nombre = t(N.TIPOS_FILTRO[ft] || '');
      const f2t = Math.round(leer('f2t'));
      const n2 = f2t ? ` + ${t(N.TIPOS_FILTRO[f2t])} (${t(leer('f2m') < 0.5 ? 'Serie' : 'Paralelo')})` : '';
      g.fillText((ft === 4 ? `${nombre} · ${t(N.CUBOS[Math.round(leer('zcu'))] || '')}` : nombre) + n2, W - 6, 13);
    }
  }

  // --- arrastrar los puntos
  const local = (ev) => {
    const r = dibujo.c.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) * W) / r.width, y: ((ev.clientY - r.top) * H) / r.height };
  };
  dibujo.c.addEventListener('pointerdown', (ev) => {
    const { x, y } = local(ev);
    const ps = posiciones();
    let mejor = -1;
    let dist = 12;
    ps.forEach((q, i) => {
      if (!q.pt.t && !q.pt.l) return;
      const d = Math.hypot(q.x - x, q.y - y);
      if (d < dist) {
        dist = d;
        mejor = i;
      }
    });
    if (mejor < 0) return;
    tomado = mejor;
    dibujo.c.style.cursor = 'grabbing';
    try {
      dibujo.c.setPointerCapture(ev.pointerId);
    } catch (e) {
      // puntero de prueba
    }
    pintar();
  });
  dibujo.c.addEventListener('pointermove', (ev) => {
    if (tomado < 0) return;
    const { x, y } = local(ev);
    const ps = posiciones();
    const q = ps[tomado];
    if (q.pt.t) {
      const antes = tomado > 0 ? ps[tomado - 1].x + (q.pt.meseta ? MESETA : 0) : X0;
      const ms = tiempoDe(x - antes);
      const p = paramDe(q.pt.t);
      mandar(q.pt.t, Math.max(p.min, Math.min(p.max, Math.round(ms * 10) / 10)));
    }
    if (q.pt.l) mandar(q.pt.l, Math.round(nivelDe(y) * 100));
    refrescar();
  });
  const soltarPunto = () => {
    if (tomado < 0) return;
    tomado = -1;
    dibujo.c.style.cursor = 'grab';
    pintar();
  };
  dibujo.c.addEventListener('pointerup', soltarPunto);
  dibujo.c.addEventListener('pointercancel', soltarPunto);

  const ponerHoja = (h) => {
    hoja = h;
    curvaHoja.c.style.display = h === 'fil' ? 'block' : 'none';
    armar();
  };
  ponerHoja('vol');

  return {
    el: caja,
    // La capa elegida arriba (1…3).
    ponerCapa(k) {
      if (k === capa) return;
      capa = k;
      refrescar();
    },
    // 'vol' | 'fil' | 'alt'
    ponerHoja,
    // Controles de la capa elegida para otra carpeta: una fila con estos parámetros (cortos).
    // `llenar`: que los controles se repartan todo el ancho (si no, van en una grilla de siete lugares)
    crearGrupo(cortos, llenar) {
      const mapa = {};
      const ps = cortos.map(paramDe).filter(Boolean);
      const lugares = ps.reduce((n, p) => n + (p.tipo === 'choice' && !p.angosto ? 2 : 1), 0);
      const grilla = el('div', `display:grid;grid-template-columns:repeat(${llenar ? lugares : Math.max(lugares, 7)},minmax(0,1fr));gap:4px;align-items:start;`);
      for (const p of ps) grilla.append(control(p, mapa));
      extras.push(mapa);
      for (const [corto, c] of Object.entries(mapa)) c.poner(leer(corto));
      return grilla;
    },
    // Lo que el plugin dice ahora (cada medio segundo): no pisa lo que se está tocando.
    ponerValores(vals) {
      for (const p of N.PARAMS) if (vals[p.id] && vals[p.id].value !== undefined && !(tomado >= 0 && p.id.startsWith(`c${capa}`))) valores[p.id] = Number(vals[p.id].value);
      if (tomado < 0) refrescar();
    },
    pintar,
    // Lo que suena en vivo (por capa): la curva lo dibuja encima, en el color de la tinta.
    ponerVivo(v) {
      vivoCapas = v || null;
      pintarCurvas();
    },
    // La curva del filtro de la capa elegida, para otra carpeta (Fácil).
    crearCurva() {
      const x = nuevaCurva();
      pintarCurvas();
      return x.c;
    },
    iniciar() {
      refrescar();
    },
  };
}
