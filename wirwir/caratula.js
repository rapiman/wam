// LA CARÁTULA DE WIRWIR (2026-11-24). Arriba el teclado con las zonas (clic: elegir la zona de
// esa tecla); la zona elegida con su tramo, su raíz y si es golpe (batería); sus capas (hasta 3),
// cada una con su audio, la forma de onda y las cuatro marcas que se arrastran —dónde parte la nota,
// el comienzo y el final del loop, y el fin—, el loop, si cada parte sigue la altura de la nota, y
// su volumen, paneo y afinación. Abajo, la envolvente y lo general (parámetros del plugin).
//
// Mismos controles y colores que los demás plugins propios (`comun/controles.js`), sigue el tema
// de la ventana y habla el idioma de la página (`comun/idiomas.js`).
import { v, coloresDe, numero, el, lienzo, perilla, casilla, interruptor, elegidor } from '../comun/controles.js';
import { t } from '../comun/idiomas.js';
import { nucleoWirwir } from './nucleo.js';
import { osciladorWirwir } from './oscilador.js';
import { filtroZWirwir } from './filtroz.js';
import { efectosWirwir } from './efectos.js';
import { parejos } from './tajadas.js';
import { crearMoldeado } from './moldear.js';
import { FABRICA, DIGITAL1, SAXO90, estadoDeFabrica, empaquetar, desempaquetar, sinDireccion, empaquetarOnda, desempaquetarOnda, EN_CAJA_ONDA } from './presets.js';

const N = nucleoWirwir(osciladorWirwir, filtroZWirwir, efectosWirwir);
const NOTA_BAJA = 24; // C1
const NOTA_ALTA = 108; // C8
const NOMBRES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nombreNota = (n) => `${NOMBRES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
const negra = (n) => [1, 3, 6, 8, 10].includes(((n % 12) + 12) % 12);
const entre = (x, a, b) => Math.min(b, Math.max(a, x));
const copia = (x) => JSON.parse(JSON.stringify(x));

const boton = (texto, alClic, titulo) => {
  const b = el('button', `font:inherit;font-size:11px;color:${v('tinta')};background:${v('pantalla')};border:1px solid ${v('borde')};padding:1px 6px;cursor:pointer;`, texto);
  b.type = 'button';
  if (titulo) b.title = titulo;
  b.addEventListener('click', alClic);
  return b;
};

export function crearCaratula(nodo) {
  let inst = copia(nodo.inst);
  let zSel = inst.zonas.length ? 0 : -1;
  let cSel = 0;
  // lo que suena en vivo (lo manda el nodo; ver `alVivo` más abajo)
  let vivo = null;
  const guardar = () => nodo.ponerInstrumento(copia(inst));
  const zona = () => (zSel >= 0 ? inst.zonas[zSel] : null);
  const capa = () => {
    const z = zona();
    return z ? z.capas[cSel] || null : null;
  };

  const caja = el(
    'div',
    `display:inline-flex;flex-direction:column;box-sizing:border-box;width:568px;user-select:none;` +
      `background:${v('fondo')};color:${v('tinta')};border:1px solid ${v('borde')};font:12px/1.3 var(--pzw-letra,system-ui,sans-serif);`,
  );
  // LAS CARPETAS, COMO EN EL KORG M1 VST (2026-11-25, JP: «ordenar mejor, carpetas parecido a
  // korg m1 vst»): arriba los botones de las carpetas y, siempre a la vista, la capa elegida (1–3);
  // abajo, una carpeta a la vez, de alto fijo y con su propia barra si no cabe.
  const cabecera = el('div', `display:flex;flex-wrap:wrap;align-items:center;gap:3px;padding:6px 8px;border-bottom:1px solid ${v('borde')};`);
  cabecera.append(el('span', 'font-weight:bold;font-size:13px;margin-right:4px;', 'Wirwir'));

  // --- LOS PRESETS (2026-11-26): el instrumento entero, de fábrica, en un archivo o en la caja (si
  // el anfitrión lo ofrece). Ver `presets.js`. (El guardado en el navegador salió el 2026-11-29.)
  const filaPresets = el('div', `display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:4px 8px;border-bottom:1px solid ${v('borde')};`);
  const estiloCampo = `font:inherit;font-size:11px;color:${v('tinta')};background:${v('pantalla')};border:1px solid ${v('borde')};padding:1px 4px;`;
  const selPreset = el('select', `${estiloCampo}max-width:230px;`);
  const nombrePreset = el('input', `${estiloCampo}width:120px;`);
  nombrePreset.placeholder = t('Nombre del preset');
  nombrePreset.addEventListener('keydown', (ev) => ev.stopPropagation());
  const avisoPreset = el('span', `color:${v('tinta2')};font-size:11px;`);
  const avisar = (texto) => {
    avisoPreset.textContent = texto;
    clearTimeout(avisar.reloj);
    avisar.reloj = setTimeout(() => (avisoPreset.textContent = ''), 4000);
  };
  // EN LA CAJA (2026-11-27, JP: «2»): dentro de Pizarrita la caja de ritmos guarda presets en su
  // configuración, y los ve cualquiera que abra esa caja. El anfitrión pone en el nodo
  // `pz.presets()` → [{ nombre, datos }], y si se puede editar, `pz.guardarPreset({ nombre, datos })`
  // y `pz.borrarPreset(nombre)`. Fuera de Pizarrita no están y el grupo no sale.
  const pz = nodo.pz || {};
  let enCaja = [];
  const leerCaja = async () => {
    if (typeof pz.presets !== 'function') return [];
    try {
      const l = await pz.presets();
      return Array.isArray(l) ? l.filter((x) => x && typeof x.nombre === 'string' && desempaquetar(x.datos)) : [];
    } catch {
      return [];
    }
  };
  const llenarPresets = async (elegido = '') => {
    enCaja = await leerCaja();
    const opcion = (valor, texto) => {
      const o = el('option', '', texto);
      o.value = valor;
      return o;
    };
    const fab = el('optgroup');
    fab.label = t('De fábrica');
    FABRICA.forEach((P, i) => fab.append(opcion(`f${i}`, t(P.nombre))));
    const grupos = [opcion('', `— ${t('Preset')} —`), fab];
    if (typeof pz.presets === 'function') {
      const caja = el('optgroup');
      caja.label = t('En la caja');
      for (const x of enCaja) caja.append(opcion(`c:${x.nombre}`, x.nombre));
      grupos.push(caja);
    }
    selPreset.replaceChildren(...grupos);
    selPreset.value = elegido;
  };
  // Un estado encima de los parámetros como vienen (un preset viejo puede no traer los nuevos).
  const aplicar = async (estado) => {
    const base = estadoDeFabrica({ inst: estado.inst || { zonas: [] } }, N.PARAMS);
    await nodo.setState({ ...estado, parameterValues: { ...base.parameterValues, ...(estado.parameterValues || {}) }, inst: estado.inst || base.inst });
  };
  selPreset.addEventListener('change', () => {
    const val = selPreset.value;
    if (!val) return;
    if (val.startsWith('f')) {
      const P = FABRICA[Number(val.slice(1))];
      if (P) void aplicar(estadoDeFabrica(P, N.PARAMS));
      nombrePreset.value = '';
    } else if (val.startsWith('c:')) {
      const x = enCaja.find((y) => `c:${y.nombre}` === val);
      const d = x && desempaquetar(x.datos);
      if (d) void aplicar(d.estado);
      nombrePreset.value = x ? x.nombre : '';
    }
  });
  // (lo que otra persona guarde en la caja aparece al volver a abrir Wirwir)
  const estadoActual = async () => {
    const e = await nodo.getState();
    const n = sinDireccion(nodo);
    if (n) avisar(t('Los audios abiertos desde el computador no quedan en el preset'));
    return e;
  };
  const nombreOAvisar = () => {
    const nombre = nombrePreset.value.trim();
    if (!nombre) {
      nombrePreset.focus();
      avisar(t('Falta el nombre del preset'));
    }
    return nombre;
  };
  // «Guardar» y «Borrar»: en la caja, si se puede (dentro de Pizarrita, con permiso). Fuera de
  // Pizarrita no hay dónde guardar: queda el archivo (JP, 2026-11-29).
  const enLaCaja = typeof pz.guardarPreset === 'function';
  const botonGuardar = boton(t('Guardar'), async () => {
    const nombre = nombreOAvisar();
    if (!nombre) return;
    const r = await pz.guardarPreset({ nombre, datos: empaquetar(nombre, await estadoActual()) });
    if (r === false) return avisar(t('No se pudo guardar en la caja'));
    await llenarPresets(`c:${nombre}`);
    if (!avisoPreset.textContent) avisar(t('Guardado en la caja'));
  });
  const botonBorrar = boton(t('Borrar'), async () => {
    const val = selPreset.value;
    if (!val.startsWith('c:') || typeof pz.borrarPreset !== 'function') return;
    await pz.borrarPreset(val.slice(2));
    await llenarPresets();
    nombrePreset.value = '';
  });
  const botonBajar = boton(t('Bajar'), async () => {
    const nombre = nombrePreset.value.trim() || 'Wirwir';
    const blob = new Blob([JSON.stringify(empaquetar(nombre, await estadoActual()), null, 1)], { type: 'application/json' });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${nombre.replace(/[\\/:*?"<>|]+/g, '_')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  const subida = el('input');
  subida.type = 'file';
  subida.accept = '.json,application/json';
  subida.style.display = 'none';
  subida.addEventListener('change', async () => {
    const f = subida.files && subida.files[0];
    subida.value = '';
    if (!f) return;
    let d = null;
    try {
      d = desempaquetar(JSON.parse(await f.text()));
    } catch {
      d = null;
    }
    if (!d) return avisar(t('Ese archivo no es un preset de Wirwir'));
    await aplicar(d.estado);
    nombrePreset.value = d.nombre;
    selPreset.value = '';
  });
  const botonSubir = boton(t('Subir'), () => subida.click());
  botonGuardar.title = t('Guardar en la caja');
  botonBajar.title = t('Bajar archivo');
  botonSubir.title = t('Subir archivo');
  filaPresets.append(selPreset, nombrePreset, ...(enLaCaja ? [botonGuardar, botonBorrar] : []), botonBajar, botonSubir, subida);
  filaPresets.append(avisoPreset);
  void llenarPresets();

  // --- el teclado con las zonas
  const tec = lienzo(536, 52);
  tec.c.style.cursor = 'pointer';
  const marcoTec = el('div', 'padding:8px 10px 4px;');
  marcoTec.append(tec.c);
  const anchoTecla = 536 / (NOTA_ALTA - NOTA_BAJA + 1);
  const xNota = (n) => (n - NOTA_BAJA) * anchoTecla;
  const notaEn = (x) => entre(Math.floor(x / anchoTecla) + NOTA_BAJA, NOTA_BAJA, NOTA_ALTA);
  tec.c.addEventListener('pointerdown', (ev) => {
    const r = tec.c.getBoundingClientRect();
    const n = notaEn(((ev.clientX - r.left) * 536) / r.width);
    const i = inst.zonas.findIndex((z) => n >= z.baja && n <= z.alta);
    if (i >= 0) {
      zSel = i;
      cSel = 0;
      pintarTodo();
    }
  });

  // --- la zona elegida
  const filaZona = el('div', `display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:4px 10px 6px;border-bottom:1px solid ${v('borde')};`);
  const titZona = el('span', 'font-weight:bold;');
  const fmtNota = (x) => nombreNota(Math.round(x));
  const cBaja = casilla({ nombre: t('Desde'), min: 0, max: 127, paso: 1, porDefecto: 36, formato: fmtNota, alCambiar: (x) => ponerZona({ baja: Math.round(x) }) });
  const cAlta = casilla({ nombre: t('Hasta'), min: 0, max: 127, paso: 1, porDefecto: 36, formato: fmtNota, alCambiar: (x) => ponerZona({ alta: Math.round(x) }) });
  const cRaiz = casilla({ nombre: t('Raíz'), min: 0, max: 127, paso: 1, porDefecto: 60, formato: fmtNota, alCambiar: (x) => ponerZona({ raiz: Math.round(x) }) });
  const iGolpe = interruptor({ nombre: t('Golpe'), porDefecto: false, alCambiar: (si) => ponerZona({ golpe: si }) });
  iGolpe.el.title = t('Golpe (batería)');
  const etiqueta = (texto, control) => {
    const s = el('span', 'display:inline-flex;align-items:center;gap:4px;');
    s.append(el('span', `color:${v('tinta2')};`, texto), control);
    return s;
  };
  const zonaNueva = (golpe, tajadas = false) => {
    // Piano: lo que quede libre del teclado, con la raíz al medio. Batería: la próxima tecla libre
    // desde el bombo (C1, 36). Tajadas: desde C3 (48), y se alarga sola con los cortes.
    const ocupada = (n) => inst.zonas.some((z) => n >= z.baja && n <= z.alta);
    let z;
    if (tajadas) {
      let n = 48;
      while (n < 127 && ocupada(n)) n++;
      z = { baja: n, alta: n, raiz: n, golpe: true, tajadas: true, sens: 50, capas: [{}] };
    } else if (golpe) {
      let n = 36;
      while (n < 127 && ocupada(n)) n++;
      z = { baja: n, alta: n, raiz: n, golpe: true, capas: [{}] };
    } else {
      let a = NOTA_BAJA;
      while (a < NOTA_ALTA && ocupada(a)) a++;
      let b = a;
      while (b < NOTA_ALTA && !ocupada(b + 1)) b++;
      z = { baja: a, alta: b, raiz: entre(60, a, b), golpe: false, capas: [{}] };
    }
    inst.zonas.push(z);
    zSel = inst.zonas.length - 1;
    cSel = 0;
    guardar();
    pintarTodo();
  };
  const borrarZona = () => {
    if (zSel < 0) return;
    inst.zonas.splice(zSel, 1);
    zSel = Math.min(zSel, inst.zonas.length - 1);
    cSel = 0;
    guardar();
    pintarTodo();
  };
  filaZona.append(
    titZona,
    etiqueta(t('Desde'), cBaja.el),
    etiqueta(t('Hasta'), cAlta.el),
    etiqueta(t('Raíz'), cRaiz.el),
    iGolpe.el,
    boton(`+ ${t('Piano')}`, () => zonaNueva(false), t('Nueva zona de piano')),
    boton(`+ ${t('Batería')}`, () => zonaNueva(true), t('Nueva zona de batería')),
    boton(`+ ${t('Tajadas')}`, () => zonaNueva(true, true), t('Nueva zona de tajadas')),
    boton('×', borrarZona, t('Borrar zona')),
  );
  const ponerZona = (campos) => {
    const z = zona();
    if (!z) return;
    Object.assign(z, campos);
    if (z.alta < z.baja) [z.baja, z.alta] = [z.alta, z.baja];
    ajustarTajadas(z);
    guardar();
    pintarTodo();
  };
  // Una zona de tajadas ocupa una tecla por tajada, desde `baja`; la raíz no se usa.
  const ajustarTajadas = (z) => {
    if (!z || !z.tajadas) return;
    let n = 1;
    for (const c of z.capas) if (Array.isArray(c.cortes)) n = Math.max(n, c.cortes.length);
    z.alta = Math.min(127, z.baja + n - 1);
    z.raiz = z.baja;
    z.golpe = true;
  };
  // Cortes nuevos para la capa elegida: detectados, o en partes iguales.
  const ponerCortes = (cortes) => {
    const z = zona();
    const c = capa();
    if (!z || !c) return;
    c.cortes = cortes.length ? cortes.map((x) => Math.round(x * 10000) / 10000) : [0];
    ajustarTajadas(z);
    guardar();
    pintarTodo();
  };
  const detectar = () => {
    const z = zona();
    const c = capa();
    if (z && c && durDe()) ponerCortes(nodo.detectarGolpes(c.m, z.sens === undefined ? 50 : z.sens));
  };

  // --- la capa elegida
  const filaCapas = el('div', 'display:flex;align-items:center;gap:6px;padding:6px 10px 2px;');
  const botonesCapa = [0, 1, 2].map((k) => {
    const b = boton(`${t('Capa')} ${k + 1}`, () => {
      const z = zona();
      if (!z) return;
      if (!z.capas[k]) {
        while (z.capas.length <= k) z.capas.push({});
        guardar();
      }
      cSel = k;
      pintarTodo();
    });
    return b;
  });
  const nombreAudio = el('span', `flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${v('tinta2')};`);
  const archivo = el('input');
  archivo.type = 'file';
  archivo.accept = 'audio/*';
  archivo.style.display = 'none';
  archivo.addEventListener('change', async () => {
    const f = archivo.files && archivo.files[0];
    archivo.value = '';
    if (!f || !capa()) return;
    const m = await nodo.cargarArchivo(f);
    ponerAudio(m);
  });
  const quitarCapa = () => {
    const z = zona();
    if (!z || z.capas.length <= 1) return;
    z.capas.splice(cSel, 1);
    cSel = Math.max(0, cSel - 1);
    guardar();
    pintarTodo();
  };
  // La fuente de la capa: un audio o un oscilador (paso 5).
  const selFuente = elegidor({
    nombre: t('Fuente'),
    opciones: [t('Audio'), t('Oscilador')],
    alCambiar: (i) => {
      const c = capa();
      if (!c) return;
      if (i === 1) c.osc = c.osc || { forma: 2, ancho: 50 };
      else delete c.osc;
      guardar();
      pintarTodo();
    },
  });
  const botonAbrir = boton(t('Abrir archivo'), () => archivo.click());
  // DENTRO DE PIZARRITA (paso 6): el anfitrión le pone al nodo `pz.elegirAudio()`, que abre su
  // propia ventana con los audios de las pizarritas y devuelve { url, nombre } (o null). Fuera de
  // Pizarrita no está y el botón no aparece.
  const elegirDeAnfitrion = nodo.pz && typeof nodo.pz.elegirAudio === 'function' ? nodo.pz.elegirAudio : null;
  const botonPz = boton(t('Desde Pizarrita'), async () => {
    if (!capa() || !elegirDeAnfitrion) return;
    const r = await elegirDeAnfitrion();
    if (!r || !r.url || !capa()) return;
    const m = await nodo.cargarDireccion(r.url, r.nombre);
    ponerAudio(m);
  });
  if (!elegirDeAnfitrion) botonPz.style.display = 'none';
  filaCapas.append(selFuente.el, nombreAudio, botonPz, botonAbrir, archivo, boton('×', quitarCapa, t('Quitar capa')));
  const filaDir = el('div', 'display:flex;align-items:center;gap:6px;padding:2px 10px 4px;');
  const ayuda = el('div', `padding:6px 10px 0;color:${v('tinta2')};font-size:11px;`, t('Arrastrar las marcas: dónde parte, el loop y el fin'));
  const dir = el('input', `flex:1;min-width:0;font:inherit;font-size:11px;color:${v('tinta')};background:${v('pantalla')};border:1px solid ${v('borde')};padding:1px 4px;`);
  dir.placeholder = t('Dirección web del audio');
  const cargarDir = async () => {
    const url = dir.value.trim();
    if (!url || !capa()) return;
    const m = await nodo.cargarDireccion(url);
    dir.value = '';
    ponerAudio(m);
  };
  dir.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Enter') void cargarDir();
  });
  filaDir.append(dir, boton(t('Cargar'), () => void cargarDir()));
  // Un audio nuevo en la capa: las marcas, a lo largo entero.
  const ponerAudio = (m) => {
    const c = capa();
    if (!c) return;
    const viejo = c.m;
    Object.assign(c, { m, ini: 0, lIni: undefined, lFin: undefined, fin: undefined, cortes: undefined });
    if (viejo && !inst.zonas.some((z) => z.capas.some((x) => x.m === viejo))) nodo.quitarMuestra(viejo);
    guardar();
    pintarTodo();
  };

  // --- la forma de onda con las marcas
  const onda = lienzo(536, 110);
  const marcoOnda = el('div', 'padding:2px 10px 4px;');
  marcoOnda.append(onda.c);
  const MARCAS = ['ini', 'lIni', 'lFin', 'fin'];
  let tomada = null;
  const durDe = () => {
    const c = capa();
    if (c && c.osc) return 0;
    const mu = c && nodo.muestras[c.m];
    return mu && mu.estado === 'lista' ? mu.dur : 0;
  };
  const marcaDe = (c, k, dur) => {
    if (k === 'ini') return c.ini || 0;
    if (k === 'fin') return c.fin === undefined || c.fin === null ? dur : c.fin;
    if (k === 'lIni') return c.lIni === undefined || c.lIni === null ? marcaDe(c, 'ini', dur) : c.lIni;
    return c.lFin === undefined || c.lFin === null ? marcaDe(c, 'fin', dur) : c.lFin;
  };
  const xDe = (s, dur) => (dur > 0 ? (s / dur) * 536 : 0);
  // En una zona de tajadas las marcas son los cortes (`c0`, `c1`…) y el fin.
  const enTajadas = () => !!(zona() && zona().tajadas);
  const cortesDe = (c) => (Array.isArray(c.cortes) ? c.cortes : []);
  const marcasDe = (c, dur) =>
    enTajadas()
      ? [...cortesDe(c).map((s, i) => ({ k: `c${i}`, s })), { k: 'fin', s: marcaDe(c, 'fin', dur) }]
      : MARCAS.filter((k) => c.loop || (k !== 'lIni' && k !== 'lFin')).map((k) => ({ k, s: marcaDe(c, k, dur) }));
  const segDe = (ev, dur) => {
    const r = onda.c.getBoundingClientRect();
    return entre((((ev.clientX - r.left) * 536) / r.width / 536) * dur, 0, dur);
  };
  const marcaCerca = (c, dur, x) => {
    let mejor = null;
    let dist = 7;
    for (const mk of marcasDe(c, dur)) {
      const d = Math.abs(xDe(mk.s, dur) - x);
      if (d < dist) {
        dist = d;
        mejor = mk.k;
      }
    }
    return mejor;
  };
  // La tajada que cubre un segundo (−1 antes del primer corte o después del fin).
  const tajadaEn = (c, s, dur) => {
    const cs = cortesDe(c);
    if (s >= marcaDe(c, 'fin', dur)) return -1;
    let i = -1;
    for (let k = 0; k < cs.length; k++) if (cs[k] <= s) i = k;
    return i;
  };
  onda.c.addEventListener('pointerdown', (ev) => {
    const c = capa();
    const dur = durDe();
    if (!c || !dur) return;
    const s = segDe(ev, dur);
    const mejor = marcaCerca(c, dur, xDe(s, dur));
    if (!mejor) {
      // Fuera de las marcas, en tajadas: oír la tajada que está ahí.
      if (enTajadas()) {
        const i = tajadaEn(c, s, dur);
        if (i >= 0) nodo.tocar(zona().baja + i);
      }
      return;
    }
    tomada = mejor;
    try {
      onda.c.setPointerCapture(ev.pointerId);
    } catch (e) {
      // puntero de prueba
    }
  });
  onda.c.addEventListener('pointermove', (ev) => {
    const c = capa();
    const dur = durDe();
    if (!tomada || !c || !dur) return;
    const s = segDe(ev, dur);
    if (enTajadas()) {
      // Los cortes no se cruzan entre ellos ni pasan el fin.
      const cs = cortesDe(c);
      if (tomada === 'fin') {
        c.fin = Math.round(entre(s, cs.length ? cs[cs.length - 1] + 0.005 : 0, dur) * 10000) / 10000;
      } else {
        const i = Number(tomada.slice(1));
        const lo = i > 0 ? cs[i - 1] + 0.005 : 0;
        const hi = i + 1 < cs.length ? cs[i + 1] - 0.005 : marcaDe(c, 'fin', dur) - 0.005;
        cs[i] = Math.round(entre(s, lo, Math.max(lo, hi)) * 10000) / 10000;
      }
      pintarOnda();
      return;
    }
    // Las marcas no se cruzan: ini ≤ lIni ≤ lFin ≤ fin.
    const orden = MARCAS.indexOf(tomada);
    const lo = orden > 0 ? marcaDe(c, MARCAS[orden - 1], dur) : 0;
    const hi = orden < 3 ? marcaDe(c, MARCAS[orden + 1], dur) : dur;
    c[tomada] = Math.round(entre(s, lo, hi) * 10000) / 10000;
    pintarOnda();
  });
  // Doble clic en tajadas: sobre un corte lo quita; en otro lado agrega uno.
  onda.c.addEventListener('dblclick', (ev) => {
    const c = capa();
    const dur = durDe();
    if (!c || !dur || !enTajadas()) return;
    const s = segDe(ev, dur);
    const k = marcaCerca(c, dur, xDe(s, dur));
    const cs = cortesDe(c).slice();
    if (k && k !== 'fin') {
      if (cs.length <= 1) return;
      cs.splice(Number(k.slice(1)), 1);
    } else if (!k && s < marcaDe(c, 'fin', dur)) {
      cs.push(s);
      cs.sort((x, y) => x - y);
    } else return;
    ponerCortes(cs);
  });
  const soltarMarca = () => {
    if (!tomada) return;
    tomada = null;
    guardar();
  };
  onda.c.addEventListener('pointerup', soltarMarca);
  onda.c.addEventListener('pointercancel', soltarMarca);

  // --- lo de la capa: loop, altura por parte, volumen, paneo y afinación
  const filaCapa = el('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:2px 10px 6px;');
  const ponerCapa = (campos) => {
    const c = capa();
    if (!c) return;
    Object.assign(c, campos);
    guardar();
    pintarOnda();
    pintarEstirar();
  };
  const iLoop = interruptor({ nombre: t('Loop'), porDefecto: false, alCambiar: (si) => ponerCapa({ loop: si }) });
  const altura = (k) =>
    interruptor({
      nombre: [t('Entrada'), t('Loop'), t('Release')][k],
      porDefecto: true,
      alCambiar: (si) => {
        const c = capa();
        if (!c) return;
        const alt = Array.isArray(c.alt) ? c.alt.slice() : [true, true, true];
        alt[k] = si;
        ponerCapa({ alt });
      },
    });
  const iAlt = [altura(0), altura(1), altura(2)];
  const pGan = perilla({ nombre: t('Volumen'), min: -40, max: 12, paso: 0.5, porDefecto: 0, formato: (x) => `${numero(x, 1)} dB`, alCambiar: (x) => ponerCapa({ gan: x }) });
  const pPan = perilla({ nombre: t('Paneo'), min: -1, max: 1, paso: 0.01, porDefecto: 0, formato: (x) => (Math.abs(x) < 0.005 ? 'C' : `${x < 0 ? 'I' : 'D'} ${Math.round(Math.abs(x) * 100)}`), alCambiar: (x) => ponerCapa({ pan: x }) });
  const pAfin = perilla({ nombre: t('Afinación'), min: -24, max: 24, paso: 0.01, porDefecto: 0, formato: (x) => `${numero(x, 2)} st`, alCambiar: (x) => ponerCapa({ afinar: x }) });
  const altCaja = el('span', 'display:inline-flex;align-items:center;gap:16px;');
  altCaja.append(el('span', `color:${v('tinta2')};`, t('Con la altura de la nota:')), ...iAlt.map((x) => x.el));
  const perillasCapa = el('span', 'display:inline-flex;gap:10px;margin-left:auto;');
  perillasCapa.append(pGan.el, pPan.el, pAfin.el);
  const ponerOsc = (campos) => {
    const c = capa();
    if (!c || !c.osc) return;
    c.osc = { ...c.osc, ...campos };
    guardar();
    pintarTodo();
  };
  const selForma = elegidor({ nombre: t('Forma'), opciones: [t('Seno'), t('Triángulo'), t('Sierra'), t('Cuadrada'), t('Dibujada')], alCambiar: (i) => ponerOsc({ forma: i }) });
  const pAncho = perilla({ nombre: t('Ancho'), min: 5, max: 95, paso: 1, porDefecto: 50, formato: (x) => `${Math.round(x)} %`, alCambiar: (x) => ponerOsc({ ancho: Math.round(x) }) });
  const oscCaja = el('span', 'display:inline-flex;align-items:center;gap:10px;');
  const formaCaja = el('span', 'display:inline-flex;align-items:center;gap:4px;');
  formaCaja.append(el('span', `color:${v('tinta2')};`, t('Forma')), selForma.el);
  oscCaja.append(formaCaja, pAncho.el);
  filaCapa.append(iLoop.el, altCaja, oscCaja, perillasCapa);

  // --- LA ONDA DIBUJADA (2026-11-29, JP: «¿se podrían dibujar las formas de onda?», «seleccionables
  // a 16/32/64 armónicos»): un ciclo propio. Se edita de dos maneras que son lo mismo: las barras
  // (cuánto suena cada armónico) y la curva, dibujando con el mouse sobre la onda de arriba.
  const esDibujada = (c = capa()) => !!(c && c.osc && Math.round(Number(c.osc.forma) || 0) === 4);
  const CUANTOS = [16, 32, 64];
  const PARTIR = [
    ['Seno', (k) => (k === 1 ? 1 : 0)],
    ['Sierra', (k) => 1 / k],
    ['Cuadrada', (k) => (k % 2 ? 1 / k : 0)],
    ['Guata', (k) => [1, 0.35, 0.08][k - 1] || 0],
    ['Órgano', (k) => ({ 1: 1, 2: 0.7, 4: 0.5, 8: 0.35 })[k] || 0],
    // (un bulto en el 5.º armónico, como una nariz: lo que hace sonar a caña)
    ['Saxo', (k) => [0.3, 0.25, 0.1, 0.4, 1, 0.3, 0.1, 0.1, 0.1, 0.2, 0.1, 0.1, 0.08, 0.08, 0.06, 0.06][k - 1] || 0],
    // (2026-12-30) las SYNTH90_: ondas de los sintetizadores de los noventa; con 64 armónicos van enteras
    // (JP eligió los nombres, los de las ondas del M1; la del saxo es el ciclo de la zona grave, y la sierra
    // del M1 es exacta: igual a «Sierra»)
    ['SYNTH90_Digital1', (k) => DIGITAL1[k - 1] || 0],
    ['SYNTH90_TenorSax', (k) => SAXO90[0].arm[k - 1] || 0],
    ['SYNTH90_SawWave', (k) => 1 / k],
  ];
  // los armónicos de la capa, limpios (lo que no viene queda en un seno)
  const armDe = (c) => {
    const A = N.armonicosDeOsc(c.osc);
    return { n: A.n, arm: Array.from(A.arm), fas: Array.from(A.fas) };
  };
  const selCuantos = elegidor({
    nombre: t('Armónicos'),
    opciones: CUANTOS.map(String),
    alCambiar: (i) => {
      const c = capa();
      if (!esDibujada(c)) return;
      const A = armDe(c);
      const n = CUANTOS[i];
      ponerOsc({ n, arm: Array.from({ length: n }, (_, k) => A.arm[k] || 0), fas: Array.from({ length: n }, (_, k) => A.fas[k] || 0) });
    },
  });
  const barras = lienzo(536, 84);
  barras.c.style.touchAction = 'none';
  barras.c.style.cursor = 'ns-resize';
  const filaArm = el('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-bottom:4px;');
  // «Partir de»: una lista (JP, 2026-11-29: «más me importa que partir de sea un listado»); al
  // elegir una, pone sus armónicos y la lista vuelve a la raya (lo que se edite después ya es otra onda)
  const RAYA = '\u2014';
  // LAS ONDAS GUARDADAS (2026-11-29, JP: «en la pizarrita, o en un archivo… o subir»): igual que
  // los presets. La lista trae las de fábrica y, debajo, las guardadas en la caja; al lado, el
  // nombre, guardar y borrar (en la caja, si se puede) y bajar y subir un archivo.
  const selPartir = { el: el('select', `${estiloCampo}max-width:150px;`), poner: (x) => (selPartir.el.value = x) };
  selPartir.el.setAttribute('aria-label', t('Partir de:'));
  const nombreOnda = el('input', `${estiloCampo}width:110px;`);
  nombreOnda.placeholder = t('Nombre de la onda');
  nombreOnda.addEventListener('keydown', (ev) => ev.stopPropagation());
  let ondasCaja = [];
  const llenarOndas = async () => {
    ondasCaja = [];
    if (typeof pz.presets === 'function') {
      try {
        const l = await pz.presets();
        for (const x of Array.isArray(l) ? l : []) {
          const d = x && desempaquetarOnda(x.datos);
          if (d) ondasCaja.push({ llave: x.nombre, nombre: d.nombre || String(x.nombre).slice(EN_CAJA_ONDA.length), onda: d.onda });
        }
      } catch {
        ondasCaja = [];
      }
    }
    const opcion = (valor, texto) => {
      const o = el('option', '', texto);
      o.value = valor;
      return o;
    };
    const fab = el('optgroup');
    fab.label = t('De fábrica');
    PARTIR.forEach(([nombre], i) => fab.append(opcion(`f${i}`, t(nombre))));
    const grupos = [opcion('', RAYA), fab];
    if (typeof pz.presets === 'function') {
      const g = el('optgroup');
      g.label = t('En la caja');
      ondasCaja.forEach((x, i) => g.append(opcion(`c${i}`, x.nombre)));
      grupos.push(g);
    }
    selPartir.el.replaceChildren(...grupos);
    selPartir.el.value = '';
  };
  const ponerOnda = (o) => ponerOsc({ n: o.n, arm: o.arm.slice(), fas: o.fas.slice() });
  // --- LA FILA DE ONDAS (2026-11-29, JP: recorrer varias ondas con una perilla, como en el Massive):
  // hasta ocho ondas dibujadas en la capa; «Posición» (parámetro de la capa) pasa de una a otra
  // mientras suena la nota. `osc.fila` las guarda; la que se está editando (`osc.cual`) es además
  // la de siempre (`n`, `arm`, `fas`), así que las barras, la curva, «Partir de» y guardar siguen
  // trabajando sobre una sola onda: la que está elegida acá.
  const MAX_ONDAS = 8;
  const filaDe = (c) => (c && c.osc && Array.isArray(c.osc.fila) && c.osc.fila.length >= 2 ? c.osc.fila.slice(0, MAX_ONDAS) : null);
  const cualDe = (c) => {
    const f = filaDe(c);
    return f ? entre(Math.round(Number(c.osc.cual) || 0), 0, f.length - 1) : 0;
  };
  const verOnda = (i) => {
    const c = capa();
    const f = filaDe(c);
    if (!f || !esDibujada(c) || i === cualDe(c) || !f[i]) return;
    f[cualDe(c)] = armDe(c);
    c.osc = { ...c.osc, ...armDe({ osc: f[i] }), fila: f, cual: i };
    nombreOnda.value = '';
    guardar();
    pintarTodo();
  };
  // (la nueva nace como copia de la que se está viendo, justo después de ella)
  const masOnda = boton(
    '+',
    () => {
      const c = capa();
      if (!esDibujada(c)) return;
      const cual = cualDe(c);
      const f = filaDe(c) || [armDe(c)];
      if (f.length >= MAX_ONDAS) return;
      f[cual] = armDe(c);
      f.splice(cual + 1, 0, armDe(c));
      c.osc = { ...c.osc, fila: f, cual: cual + 1 };
      guardar();
      pintarTodo();
    },
    t('Agregar una onda'),
  );
  const menosOnda = boton(
    '\u2212',
    () => {
      const c = capa();
      const f = filaDe(c);
      if (!f || !esDibujada(c)) return;
      const cual = cualDe(c);
      f.splice(cual, 1);
      const q = Math.min(cual, f.length - 1);
      const osc = { ...c.osc, ...armDe({ osc: f[q] }) };
      if (f.length >= 2) {
        osc.fila = f;
        osc.cual = q;
      } else {
        delete osc.fila;
        delete osc.cual;
      }
      c.osc = osc;
      nombreOnda.value = '';
      guardar();
      pintarTodo();
    },
    t('Quitar esta onda'),
  );
  const botonesOndas = el('span', 'display:inline-flex;gap:2px;');
  const filaOndas = el('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-bottom:4px;');
  filaOndas.append(el('span', `color:${v('tinta2')};`, t('Ondas:')), botonesOndas, masOnda, menosOnda);
  const pintarOndas = () => {
    const c = capa();
    const f = filaDe(c);
    const cual = cualDe(c);
    const n = f ? f.length : 1;
    botonesOndas.replaceChildren(
      ...Array.from({ length: n }, (_, i) => {
        const b = boton(String(i + 1), () => verOnda(i));
        b.style.minWidth = '20px';
        if (i === cual) b.style.background = v('acento');
        return b;
      }),
    );
    masOnda.disabled = n >= MAX_ONDAS;
    menosOnda.disabled = n < 2;
    masOnda.style.opacity = n >= MAX_ONDAS ? '0.4' : '';
    menosOnda.style.opacity = n < 2 ? '0.4' : '';
  };
  selPartir.el.addEventListener('change', () => {
    const val = selPartir.el.value;
    selPartir.el.value = '';
    const c = capa();
    if (!val || !esDibujada(c)) return;
    if (val.startsWith('f')) {
      const f = PARTIR[Number(val.slice(1))][1];
      const n = armDe(c).n;
      ponerOsc({ n, arm: Array.from({ length: n }, (_, k) => Math.round(f(k + 1) * 1000) / 1000), fas: Array.from({ length: n }, () => 0) });
      nombreOnda.value = '';
    } else {
      const x = ondasCaja[Number(val.slice(1))];
      if (!x) return;
      ponerOnda(x.onda);
      nombreOnda.value = x.nombre;
    }
  });
  const nombreDeOnda = () => {
    const nombre = nombreOnda.value.trim();
    if (!nombre) {
      nombreOnda.focus();
      avisar(t('Falta el nombre de la onda'));
    }
    return nombre;
  };
  const guardarOnda = boton(t('Guardar'), async () => {
    const c = capa();
    const nombre = nombreDeOnda();
    if (!nombre || !esDibujada(c)) return;
    const r = await pz.guardarPreset({ nombre: EN_CAJA_ONDA + nombre, datos: empaquetarOnda(nombre, armDe(c)) });
    if (r === false) return avisar(t('No se pudo guardar en la caja'));
    await llenarOndas();
    avisar(t('Guardado en la caja'));
  });
  // (se borra la onda guardada que tiene el nombre escrito: la lista vuelve a la raya al elegir)
  const borrarOnda = boton(t('Borrar'), async () => {
    const nombre = nombreOnda.value.trim();
    const x = ondasCaja.find((y) => y.nombre === nombre);
    if (!x || typeof pz.borrarPreset !== 'function') return;
    await pz.borrarPreset(x.llave);
    await llenarOndas();
    nombreOnda.value = '';
  });
  const bajarOnda = boton(t('Bajar'), () => {
    const c = capa();
    if (!esDibujada(c)) return;
    const nombre = nombreOnda.value.trim() || t('Onda');
    const blob = new Blob([JSON.stringify(empaquetarOnda(nombre, armDe(c)), null, 1)], { type: 'application/json' });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${nombre.replace(/[\\/:*?"<>|]+/g, '_')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  const subidaOnda = el('input');
  subidaOnda.type = 'file';
  subidaOnda.accept = '.json,application/json';
  subidaOnda.style.display = 'none';
  subidaOnda.addEventListener('change', async () => {
    const f = subidaOnda.files && subidaOnda.files[0];
    subidaOnda.value = '';
    if (!f || !esDibujada()) return;
    let d = null;
    try {
      d = desempaquetarOnda(JSON.parse(await f.text()));
    } catch {
      d = null;
    }
    if (!d) return avisar(t('Ese archivo no es una onda de Wirwir'));
    ponerOnda(d.onda);
    nombreOnda.value = d.nombre;
  });
  const subirOnda = boton(t('Subir'), () => subidaOnda.click());
  guardarOnda.title = t('Guardar en la caja');
  bajarOnda.title = t('Bajar archivo');
  subirOnda.title = t('Subir archivo');
  filaArm.append(el('span', `color:${v('tinta2')};`, t('Armónicos')), selCuantos.el, el('span', `color:${v('tinta2')};margin-left:8px;`, t('Partir de:')), selPartir.el);
  filaOndas.append(el('span', 'flex:1;'), nombreOnda, ...(enLaCaja ? [guardarOnda, borrarOnda] : []), bajarOnda, subirOnda, subidaOnda);
  void llenarOndas();
  const marcoArm = el('div', 'padding:0 10px 6px;display:none;');
  marcoArm.append(filaOndas, filaArm, barras.c, el('div', `color:${v('tinta2')};font-size:11px;margin-top:3px;`, t('Arrastrar las barras: cuánto suena cada armónico · dibujar sobre la onda: su forma')));
  // (mientras se arrastra, el instrumento se manda de a poco: no en cada movimiento)
  let relojDib = 0;
  const guardarDeAPoco = () => {
    if (relojDib) return;
    relojDib = setTimeout(() => {
      relojDib = 0;
      guardar();
    }, 80);
  };
  const guardarYa = () => {
    clearTimeout(relojDib);
    relojDib = 0;
    guardar();
    pintarTodo();
  };
  const barraEn = (ev) => {
    const c = capa();
    if (!esDibujada(c)) return;
    const A = armDe(c);
    const r = barras.c.getBoundingClientRect();
    const k = entre(Math.floor(((ev.clientX - r.left) / r.width) * A.n), 0, A.n - 1);
    let x = entre(1 - ((ev.clientY - r.top) / r.height) * (84 / 70), 0, 1);
    if (x < 0.02) x = 0;
    A.arm[k] = Math.round(x * 1000) / 1000;
    c.osc = { ...c.osc, n: A.n, arm: A.arm, fas: A.fas };
    guardarDeAPoco();
    pintarOnda();
    pintarBarras();
  };
  let enBarras = false;
  barras.c.addEventListener('pointerdown', (ev) => {
    if (!esDibujada()) return;
    enBarras = true;
    barras.c.setPointerCapture(ev.pointerId);
    barraEn(ev);
  });
  barras.c.addEventListener('pointermove', (ev) => {
    if (enBarras) barraEn(ev);
  });
  for (const que of ['pointerup', 'pointercancel'])
    barras.c.addEventListener(que, () => {
      if (!enBarras) return;
      enBarras = false;
      guardarYa();
    });
  // dibujar la curva: lo dibujado (un ciclo de 256 puntos) se pasa a armónicos al soltar y, de a
  // poco, mientras se dibuja; la onda muestra dos ciclos, así que se puede dibujar en cualquiera
  const PUNTOS = 256;
  let trazo = null;
  let puntoAnt = null;
  const puntoDe = (ev) => {
    const r = onda.c.getBoundingClientRect();
    const x = ((ev.clientX - r.left) * 536) / r.width;
    const y = ((ev.clientY - r.top) * 110) / r.height;
    return { i: (((Math.floor((x / 268) * PUNTOS) % PUNTOS) + PUNTOS) % PUNTOS), v: entre((55 - y) / 40, -1.2, 1.2) };
  };
  const trazar = (ev) => {
    const p = puntoDe(ev);
    const a = puntoAnt || p;
    // (de un punto al otro por el camino corto, para que no queden huecos al mover rápido)
    let d = p.i - a.i;
    if (d > PUNTOS / 2) d -= PUNTOS;
    if (d < -PUNTOS / 2) d += PUNTOS;
    const pasos = Math.max(1, Math.abs(d));
    for (let q = 0; q <= pasos; q++) trazo[(((a.i + Math.round((d * q) / pasos)) % PUNTOS) + PUNTOS) % PUNTOS] = a.v + ((p.v - a.v) * q) / pasos;
    puntoAnt = p;
    const c = capa();
    const n = armDe(c).n;
    c.osc = { ...c.osc, n, ...N.armonicosDeCiclo(trazo, n) };
    guardarDeAPoco();
    pintarOnda();
    pintarBarras();
  };
  onda.c.addEventListener('pointerdown', (ev) => {
    if (!esDibujada()) return;
    trazo = Float32Array.from(N.cicloDibujado(capa().osc, PUNTOS));
    puntoAnt = null;
    onda.c.setPointerCapture(ev.pointerId);
    trazar(ev);
  });
  onda.c.addEventListener('pointermove', (ev) => {
    if (trazo) trazar(ev);
  });
  for (const que of ['pointerup', 'pointercancel'])
    onda.c.addEventListener(que, () => {
      if (!trazo) return;
      trazo = null;
      guardarYa();
    });
  const pintarBarras = () => {
    const c = capa();
    if (!esDibujada(c)) return;
    const g = barras.g;
    const A = armDe(c);
    g.fillStyle = C.pantalla;
    g.fillRect(0, 0, 536, 84);
    g.strokeStyle = C.borde;
    g.strokeRect(0.5, 0.5, 535, 83);
    const ancho = 536 / A.n;
    const hueco = A.n === 64 ? 1 : 2;
    g.font = '9px system-ui, sans-serif';
    g.textAlign = 'center';
    const cada = A.n === 16 ? 1 : A.n === 32 ? 4 : 8;
    for (let k = 0; k < A.n; k++) {
      g.fillStyle = C.acento;
      g.globalAlpha = 0.15;
      g.fillRect(k * ancho + hueco, 2, ancho - 2 * hueco, 68);
      g.globalAlpha = 1;
      g.fillRect(k * ancho + hueco, 70 - A.arm[k] * 68, ancho - 2 * hueco, A.arm[k] * 68);
      if (k === 0 || (k + 1) % cada === 0) {
        g.fillStyle = C.tinta2;
        g.fillText(String(k + 1), k * ancho + ancho / 2, 80);
      }
    }
  };

  // --- estirar al tempo: cada parte a un largo en milisegundos o en tiempos (negras). Sin loop,
  // la nota entera es una sola parte (la 0); en tajadas, todo lo cortado junto.
  const filaEstirar = el('div', `display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:0 10px 8px;border-bottom:1px solid ${v('borde')};`);
  const titEstirar = el('span', `color:${v('tinta2')};`);
  // los segundos de una parte de la capa elegida, tal como está ahora
  const largoParte = (c, k) => {
    const dur = durDe();
    if (!c || !dur) return 0;
    if (enTajadas()) {
      const cs = cortesDe(c);
      return marcaDe(c, 'fin', dur) - (cs.length ? cs[0] : 0);
    }
    if (!c.loop) return marcaDe(c, 'fin', dur) - marcaDe(c, 'ini', dur);
    const m = ['ini', 'lIni', 'lFin', 'fin'].map((x) => marcaDe(c, x, dur));
    return m[k + 1] - m[k];
  };
  const ponerEst = (k, e) => {
    const c = capa();
    if (!c) return;
    const est = Array.isArray(c.est) ? c.est.slice(0, 3) : [];
    while (est.length < 3) est.push(null);
    est[k] = e;
    c.est = est;
    guardar();
  };
  const estiradores = [0, 1, 2].map((k) => {
    const caja2 = el('span', 'display:inline-flex;align-items:center;gap:4px;');
    const rotulo = el('span', `color:${v('tinta2')};`, [t('Entrada'), t('Loop'), t('Release')][k]);
    const cMs = casilla({ nombre: t('Milisegundos'), min: 1, max: 20000, paso: 1, porDefecto: 500, formato: (x) => `${Math.round(x)} ms`, alCambiar: (x) => ponerEst(k, { u: 'ms', v: Math.round(x) }) });
    const cT = casilla({ nombre: t('Tiempos'), min: 0.25, max: 64, paso: 0.25, porDefecto: 1, formato: (x) => `${numero(x, 2)} ♩`, alCambiar: (x) => ponerEst(k, { u: 't', v: Math.round(x * 4) / 4 }) });
    const sel = elegidor({
      nombre: t('Estirar al tempo'),
      opciones: [t('Sin estirar'), t('Milisegundos'), t('Tiempos')],
      alCambiar: (i) => {
        const s = largoParte(capa(), k);
        if (i === 0) ponerEst(k, null);
        else if (i === 1) ponerEst(k, { u: 'ms', v: Math.max(1, Math.round(s * 1000)) });
        else ponerEst(k, { u: 't', v: Math.max(0.25, Math.round(((s * nodo.bpm) / 60) * 4) / 4) });
        pintarEstirar();
      },
    });
    caja2.append(rotulo, sel.el, cMs.el, cT.el);
    return { el: caja2, rotulo, sel, cMs, cT };
  });
  filaEstirar.append(titEstirar, ...estiradores.map((x) => x.el));
  const pintarEstirar = () => {
    const c = capa();
    titEstirar.textContent = `${t('Estirar al tempo')} (${numero(nodo.bpm, 0)} bpm):`;
    filaEstirar.style.display = c && c.osc ? 'none' : 'flex';
    filaEstirar.style.opacity = c && durDe() ? '' : '0.4';
    const partes = !c || enTajadas() || !c.loop ? 1 : 3;
    estiradores.forEach((x, k) => {
      x.el.style.display = k < partes ? 'inline-flex' : 'none';
      x.rotulo.style.display = partes > 1 ? '' : 'none';
      const e = c && Array.isArray(c.est) ? c.est[k] : null;
      const i = e && Number(e.v) > 0 ? (e.u === 't' ? 2 : 1) : 0;
      x.sel.poner(i);
      x.cMs.el.style.display = i === 1 ? '' : 'none';
      x.cT.el.style.display = i === 2 ? '' : 'none';
      if (i === 1) x.cMs.poner(Number(e.v));
      if (i === 2) x.cT.poner(Number(e.v));
    });
  };

  // --- en tajadas: detectar los golpes o partir en partes iguales
  const filaTajadas = el('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:2px 10px 6px;');
  const pSens = perilla({
    nombre: t('Sensibilidad'),
    min: 0,
    max: 100,
    paso: 1,
    porDefecto: 50,
    formato: (x) => `${Math.round(x)} %`,
    alCambiar: (x) => {
      const z = zona();
      if (z) z.sens = Math.round(x);
    },
  });
  let partes = 16;
  const cPartes = casilla({ nombre: t('Partes'), min: 1, max: 64, paso: 1, porDefecto: 16, formato: (x) => String(Math.round(x)), alCambiar: (x) => (partes = Math.round(x)) });
  filaTajadas.append(
    boton(t('Detectar'), detectar, t('Detectar los golpes')),
    pSens.el,
    el('span', `color:${v('tinta2')};margin-left:8px;`, t('Partes')),
    cPartes.el,
    boton(t('Partes iguales'), () => {
      const c = capa();
      const dur = durDe();
      if (c && dur) ponerCortes(parejos(marcaDe(c, 'fin', dur), partes));
    }),
    el('span', `margin-left:auto;color:${v('tinta2')};font-size:11px;`, t('Clic: oír la tajada · doble clic: agregar o quitar un corte')),
  );

  // --- lo general: los parámetros del plugin
  // Moldear la capa elegida (volumen, filtro y altura con sus envolventes dibujadas): moldear.js.
  const moldeado = crearMoldeado(nodo, N, () => coloresDe(caja));
  moldeado.iniciar();

  // En pestañas: lo general (volumen, afinación y los tiempos que se suman a todas las
  // envolventes), el color (distorsión, ruido, desafinado, sub) y los dos vaivenes. Una lista
  // ocupa dos lugares.
  const GRUPOS = [
    ['general', 'General'],
    ['color', 'Color'],
    ['v1', 'Vaivén 1'],
    ['v2', 'Vaivén 2'],
  ];
  // (las rutas de la matriz, una hoja cada una)
  GRUPOS.push(['macros', 'Macros']);
  GRUPOS.push(['pasos', 'Pasos']);
  GRUPOS.push(['fx', 'FX']);
  GRUPOS.push(['fx1', 'FX 1']);
  GRUPOS.push(['fx2', 'FX 2']);
  const textoDe = (p, x) => `${numero(x, p.dec !== undefined ? p.dec : 0)}${p.unidad ? ` ${p.unidad}` : ''}`;
  const mandar = (id, x) => void nodo.setParameterValues({ [id]: { id, value: x, normalized: false } });
  const generales = {};
  const hojas = {};
  for (const [g, titulo] of GRUPOS) {
    const ps = N.PARAMS.filter((p) => p.grupo === g);
    const lugares = Math.max(6, ps.reduce((n, p) => n + (p.tipo === 'choice' ? 2 : 1), 0));
    const hoja = el('div', `display:grid;grid-template-columns:repeat(${lugares},minmax(0,1fr));gap:4px;align-items:start;`);
    for (const p of ps) {
      const nombre = t(p.corto || p.nombre);
      if (p.tipo === 'choice') {
        const c = elegidor({ nombre, opciones: p.opciones.map((x) => t(x)), alCambiar: (i) => mandar(p.id, i) });
        c.poner(p.defecto);
        const celda = el('div', 'display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;grid-column:span 2;');
        celda.append(el('div', `color:${v('tinta2')};font-size:11px;white-space:nowrap;`, nombre), c.el);
        generales[p.id] = { ...c, poner: (x) => c.poner(Math.round(x)) };
        hoja.append(celda);
      } else {
        const c = perilla({
          nombre,
          min: p.min,
          max: p.max,
          paso: p.paso || 1,
          log: !!p.log,
          porDefecto: p.defecto,
          formato: (x) => textoDe(p, x),
          alCambiar: (x) => mandar(p.id, x),
        });
        generales[p.id] = c;
        hoja.append(c.el);
      }
    }
    hojas[g] = hoja;
  }


  // --- LOS DOS EFECTOS (2026-12-30): cada uno muestra solo las perillas que su tipo usa; al elegir otro
  // tipo, esas perillas parten en valores que suenan (`PARTIDA_FX`).
  const perillasFx = { 1: {}, 2: {} };
  for (const n of [1, 2]) {
    for (const c of ['l', 'r', 'p', 'v', 'f', 'b', 'm']) perillasFx[n][c] = generales[`fx${n}${c}`];
    const lista = generales[`fx${n}t`];
    let tipoVisto = -1;
    const mostrarFx = (tipo) => {
      if (tipo === tipoVisto) return;
      tipoVisto = tipo;
      const usa = N.USA_FX[tipo] || [];
      for (const [c, k] of Object.entries(perillasFx[n])) k.el.style.display = usa.includes(c) ? 'flex' : 'none';
    };
    lista.el.addEventListener('change', () => {
      const tipo = Number(lista.el.value);
      for (const [c, x] of Object.entries(N.PARTIDA_FX[tipo] || {})) {
        mandar(`fx${n}${c}`, x);
        perillasFx[n][c].poner(x);
      }
      mostrarFx(tipo);
    });
    generales[`fx${n}t`] = {
      ...lista,
      poner: (x) => {
        lista.poner(x);
        mostrarFx(Math.round(x));
      },
    };
    mostrarFx(0);
  }

  // --- LAS MACROS (2026-11-30): cuatro perillas con nombre, que se usan como fuente en la matriz. El
  // nombre va en el instrumento (`inst.macros`); en las listas de fuentes de las rutas se ve al lado
  // de «Macro 1»… y la perilla lo lleva arriba.
  const nombresMacro = () => Array.from({ length: N.MACROS }, (_, k) => (Array.isArray(inst.macros) && typeof inst.macros[k] === 'string' ? inst.macros[k] : ''));
  const filaNombresMacro = el('div', `display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;margin-bottom:2px;`);
  const camposMacro = Array.from({ length: N.MACROS }, (_, k) => {
    const c = el('input', `${estiloCampo}width:100%;box-sizing:border-box;text-align:center;`);
    c.placeholder = t(`Macro ${k + 1}`);
    c.maxLength = 24;
    c.addEventListener('keydown', (ev) => ev.stopPropagation());
    c.addEventListener('input', () => {
      const l = nombresMacro();
      l[k] = c.value.trim();
      inst.macros = l;
      guardar();
      pintarMacros();
    });
    filaNombresMacro.append(c);
    return c;
  });
  for (let k = 1; k <= N.MACROS; k++) if (generales[`mac${k}`] && generales[`mac${k}`].el.firstChild) generales[`mac${k}`].el.firstChild.style.display = 'none';
  const pintarMacros = () => {
    const l = nombresMacro();
    camposMacro.forEach((c, k) => {
      if (document.activeElement !== c) c.value = t(l[k]);
    });
    // en las listas de fuentes de las rutas: «Macro 1 · Brillo»
    const primera = N.FUENTES_M.indexOf('Macro 1');
    for (let r = 1; r <= N.RUTAS; r++) {
      const g = generales[`m${r}f`];
      const s = g && g.el && g.el.tagName === 'SELECT' ? g.el : null;
      if (!s) continue;
      for (let k = 0; k < N.MACROS; k++) {
        const op = s.options[primera + k];
        if (op) op.textContent = l[k] ? `${t(`Macro ${k + 1}`)} · ${t(l[k])}` : t(`Macro ${k + 1}`);
      }
    }
  };

  // --- LA MATRIZ EN CELDAS (2026-12-01, JP: «fuente, destino y capa una abajo de la otra con la
  // cantidad al lado, y que sean tres rutas por línea»): cada ruta es una celda con su nombre arriba.
  const tablaMatriz = el('div', 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 12px;align-items:start;');
  for (let r = 1; r <= N.RUTAS; r++) {
    const celda = el('div', `min-width:0;border:1px solid ${v('borde')};border-radius:3px;padding:4px 6px 2px;`);
    celda.append(el('div', `color:${v('tinta2')};font-size:11px;margin-bottom:3px;`, `${t('Ruta')} ${r}`));
    const cuerpoRuta = el('div', 'display:flex;align-items:center;gap:6px;');
    const pila = el('div', 'flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;');
    for (const x of ['f', 'd', 'k']) {
      const p = N.PARAMS.find((q) => q.id === `m${r}${x}`);
      const c = elegidor({ nombre: `${t('Ruta')} ${r}: ${t(p.corto)}`, opciones: p.opciones.map((o) => t(o)), alCambiar: (i) => mandar(p.id, i) });
      c.poner(p.defecto);
      c.el.style.width = '100%';
      c.el.title = t(p.corto);
      generales[p.id] = { ...c, poner: (y) => c.poner(Math.round(y)) };
      pila.append(c.el);
    }
    const pc = N.PARAMS.find((q) => q.id === `m${r}c`);
    const k = perilla({ nombre: t(pc.corto), min: pc.min, max: pc.max, paso: pc.paso || 1, porDefecto: pc.defecto, formato: (y) => textoDe(pc, y), alCambiar: (y) => mandar(pc.id, y) });
    k.el.style.flex = 'none';
    k.el.style.width = '56px';
    generales[pc.id] = k;
    cuerpoRuta.append(pila, k.el);
    celda.append(cuerpoRuta);
    tablaMatriz.append(celda);
  }

  // --- EL OSCILADOR DE LA CAPA, AL FINAL DE FUENTE (2026-12-01, JP: «el osc vuelve a fuente, pero todo
  // junto ordenando: capa / modulación / unísono pueden vivir en la misma línea»)
  // (se arma al abrir Fuente: `titulo` se declara más abajo)
  const armarCapaFuente = () => {
    const lineaCapa = el('div', 'display:grid;grid-template-columns:3fr 3fr 3fr;gap:6px;align-items:stretch;');
    for (const [nombre, cortos] of [['', ['niv', 'afi', 'ret']], ['', ['xmo', 'xmi']], ['', ['uvo', 'uaf', 'uan']]]) lineaCapa.append(conjunto(nombre ? t(nombre) : '', moldeado.crearGrupo(cortos, true)));
    return marco(conjunto(t('Capa'), conjunto(t('Onda'), moldeado.crearGrupo(['opo', 'ope', 'obe', 'ofo', 'osy', 'ose'], true)), lineaCapa));
  };

  // --- LOS PASOS (2026-11-30, el «Stepper» del Massive): dieciséis barras que se arrastran (los
  // parámetros `pa1`…`pa16`); van al tempo y en la matriz son la fuente «Pasos». Las que quedan fuera
  // del «Largo» se ven tenues.
  const NPASOS = 16;
  const valPasos = Array.from({ length: NPASOS }, () => 0);
  let largoPasos = 16;
  let enPasos = false;
  const lienzoPasos = lienzo(536, 70);
  lienzoPasos.c.style.touchAction = 'none';
  lienzoPasos.c.style.cursor = 'ns-resize';
  const pintarPasos = () => {
    const g = lienzoPasos.g;
    const C2 = coloresDe(caja);
    g.fillStyle = C2.pantalla;
    g.fillRect(0, 0, 536, 70);
    g.strokeStyle = C2.borde;
    g.strokeRect(0.5, 0.5, 535, 69);
    const ancho = 536 / NPASOS;
    g.font = '9px system-ui, sans-serif';
    g.textAlign = 'center';
    for (let k = 0; k < NPASOS; k++) {
      g.globalAlpha = k < largoPasos ? 1 : 0.3;
      g.fillStyle = C2.acento;
      g.globalAlpha *= 0.15;
      g.fillRect(k * ancho + 2, 4, ancho - 4, 52);
      g.globalAlpha = k < largoPasos ? 1 : 0.3;
      g.fillRect(k * ancho + 2, 56 - (valPasos[k] / 100) * 52, ancho - 4, (valPasos[k] / 100) * 52);
      g.fillStyle = C2.tinta2;
      g.fillText(String(k + 1), k * ancho + ancho / 2, 67);
    }
    g.globalAlpha = 1;
  };
  const pasoEn = (ev) => {
    const r = lienzoPasos.c.getBoundingClientRect();
    const k = entre(Math.floor(((ev.clientX - r.left) / r.width) * NPASOS), 0, NPASOS - 1);
    const y = ((ev.clientY - r.top) / r.height) * 70;
    const x = Math.round(entre((56 - y) / 52, 0, 1) * 100);
    valPasos[k] = x;
    mandar(`pa${k + 1}`, x);
    pintarPasos();
  };
  lienzoPasos.c.addEventListener('pointerdown', (ev) => {
    enPasos = true;
    lienzoPasos.c.setPointerCapture(ev.pointerId);
    pasoEn(ev);
  });
  lienzoPasos.c.addEventListener('pointermove', (ev) => {
    if (enPasos) pasoEn(ev);
  });
  for (const que of ['pointerup', 'pointercancel']) lienzoPasos.c.addEventListener(que, () => (enPasos = false));
  // lo que dice el plugin (cada medio segundo) llega por aquí
  for (let k = 0; k < NPASOS; k++)
    generales[`pa${k + 1}`] = {
      poner: (x) => {
        const y = Number(x) || 0;
        if (y !== valPasos[k]) {
          valPasos[k] = y;
          pintarPasos();
        }
      },
      agarrada: () => enPasos,
    };
  if (generales.pal) {
    const gPal = generales.pal;
    generales.pal = {
      ...gPal,
      poner: (x) => {
        gPal.poner(x);
        if (Math.round(x) !== largoPasos) {
          largoPasos = Math.round(x);
          pintarPasos();
        }
      },
    };
  }
  const marcoPasos = el('div', 'margin-top:4px;');
  marcoPasos.append(lienzoPasos.c, el('div', `color:${v('tinta2')};font-size:11px;margin-top:3px;`, t('Arrastrar las barras: el valor de cada paso · van al tempo y se usan como fuente «Pasos» en la matriz')));
  pintarPasos();

  // --- las carpetas
  const titulo = (texto) => el('div', `color:${v('tinta2')};font-size:11px;margin:8px 0 2px;`, texto);
  const marco = (...hijos) => {
    const m = el('div', 'padding:4px 10px 10px;');
    m.append(...hijos);
    return m;
  };
  // un conjunto: recuadro con su nombre arriba (2026-12-01, JP: «que sean un conjunto»)
  const conjunto = (nombre, ...hijos) => {
    const c = el('div', `border:1px solid ${v('borde')};border-radius:3px;padding:2px 8px 6px;min-width:0;margin-top:6px;`);
    if (nombre) c.append(el('div', `color:${v('tinta2')};font-size:11px;margin-bottom:2px;`, nombre));
    c.append(...hijos);
    return c;
  };
  // la pieza de un parámetro general (la perilla, o la lista con su nombre) para armarla aparte
  const pieza = (id, sinNombre) => {
    const e = generales[id].el;
    if (e.tagName !== 'SELECT') return e;
    if (sinNombre) {
      e.style.width = '100%';
      e.title = e.getAttribute('aria-label') || '';
      return e;
    }
    e.parentElement.style.gridColumn = '';
    return e.parentElement;
  };
  const fila = (ids, lugares) => {
    const g = el('div', `display:grid;grid-template-columns:repeat(${lugares || ids.length},minmax(0,1fr));gap:4px;align-items:start;`);
    g.append(...ids.map((id) => pieza(id)));
    return g;
  };
  // como una ruta de la matriz: dos listas una sobre la otra y las perillas al lado
  const celdaListas = (nombre, listas, perillas) => {
    const cuerpoC = el('div', 'display:flex;align-items:center;gap:6px;');
    const pila = el('div', 'flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;');
    pila.append(...listas.map((id) => pieza(id, true)));
    cuerpoC.append(pila, ...perillas.map((id) => {
      const e = pieza(id);
      e.style.flex = 'none';
      e.style.width = '64px';
      return e;
    }));
    return conjunto(nombre, cuerpoC);
  };
  const ayudaTec = el('div', `padding:6px 10px 0;color:${v('tinta2')};font-size:11px;`, t('Clic en el teclado: elegir la zona'));
  const CARPETAS = [
    [
      'facil',
      'Fácil',
      () => {
        filaZona.style.borderBottom = 'none';
        filaZona.style.padding = '4px 0 2px';
        marcoTec.style.padding = '4px 0';
        ayudaTec.style.padding = '0';
        ayudaTec.style.flex = '1';
        // los botones de zona nueva y de borrar, arriba a la derecha (abajo no cabían en una línea)
        const arribaZona = el('div', 'display:flex;align-items:center;gap:4px;');
        arribaZona.append(ayudaTec, ...[...filaZona.children].slice(-4));
        return [marco(conjunto('', arribaZona, marcoTec, filaZona), conjunto('', hojas.general), conjunto(t('Filtro'), moldeado.crearCurva(), moldeado.crearGrupo(['ft', 'fc', 'fr', 'fi'])))];
      },
    ],
    ['fuente', 'Fuente', () => [ayuda, filaCapas, filaDir, marcoOnda, marcoArm, filaTajadas, ((filaCapa.style.padding = '2px 0'), marco(conjunto(t('Esta zona'), filaCapa))), filaEstirar, armarCapaFuente()]],
    ['filtro', 'Filtro', () => (moldeado.ponerHoja('fil'), [moldeado.el])],
    ['volumen', 'Volumen', () => (moldeado.ponerHoja('vol'), [moldeado.el])],
    ['altura', 'Altura', () => (moldeado.ponerHoja('alt'), [moldeado.el])],
    [
      'control',
      'Control',
      () => {
        const tres = el('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 8px;align-items:start;');
        // los pasos con sus barras dentro, a todo el ancho
        const cPasos = celdaListas(t('Pasos'), ['pav'], ['pal', 'pas']);
        cPasos.style.gridColumn = '1 / -1';
        cPasos.firstElementChild.nextElementSibling.style.maxWidth = '50%';
        lienzoPasos.c.style.width = '100%';
        lienzoPasos.c.style.marginTop = '4px';
        cPasos.append(lienzoPasos.c);
        tres.append(celdaListas(t('Vaivén 1'), ['l1f', 'l1d'], ['l1v', 'l1p']), celdaListas(t('Vaivén 2'), ['l2f', 'l2d'], ['l2v', 'l2p']), cPasos);
        return [marco(tres)];
      },
    ],
    [
      'matriz',
      'Matriz',
      () => [
        marco(
          titulo(t('Macros')),
          filaNombresMacro,
          hojas.macros,
          titulo(t('Matriz')),
          tablaMatriz,
        ),
      ],
    ],
    [
      'efectos',
      'Efectos',
      () => {
        const arriba = el('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 8px;align-items:start;');
        arriba.append(conjunto('', fila(['dist', 'dmez'], 3)), conjunto('', fila(['ruido', 'ruidoColor'], 3)));
        const sub = el('div', 'display:grid;grid-template-columns:3fr 1fr;gap:0 8px;align-items:start;');
        sub.append(conjunto('', fila(['sub', 'subOct', 'subForma'], 5)), conjunto('', fila(['desaf'])));
        const dos = el('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 6px;align-items:stretch;');
        for (const [nombre, cortos] of [['', ['mhm', 'mhi', 'mhz']], ['', ['mrm', 'mrf', 'mrz']], ['', ['mcm', 'mct', 'mcy']]]) dos.append(conjunto(nombre ? t(nombre) : '', moldeado.crearGrupo(cortos, true)));
        return [marco(arriba, sub, conjunto(t('Capa'), dos))];
      },
    ],
    [
      'fx',
      'FX',
      () => {
        const uno = (n) => {
          const g = el('div', 'display:grid;grid-template-columns:2fr repeat(5,minmax(0,1fr));gap:4px;align-items:start;min-height:78px;');
          g.append(...['t', 'l', 'r', 'p', 'v', 'f', 'b', 'm'].map((c) => pieza(`fx${n}${c}`)));
          return conjunto(t(`FX ${n}`), g);
        };
        return [marco(conjunto('', fila(['fxr'], 3)), uno(1), uno(2))];
      },
    ],
  ];
  // (las de Fácil se arman una sola vez: crearGrupo anota sus controles)
  const contenidos = {};
  const paginas = el('div', 'height:450px;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;');
  let carpeta = 'fuente';
  const botonesCarpeta = {};
  cabecera.append(el('span', `color:${v('tinta2')};margin-right:2px;`, t('Capa')), ...botonesCapa, el('span', 'width:8px;'));
  for (const [k, nombre, armar] of CARPETAS) {
    const b = boton(t(nombre), () => ponerCarpeta(k));
    b.style.padding = '1px 4px';
    botonesCarpeta[k] = { b, armar };
    cabecera.append(b);
  }
  for (const b of botonesCapa) b.textContent = b.textContent.replace(/^.* (\d)$/, '$1');
  for (const b of botonesCapa) b.style.padding = '1px 5px';
  const ponerCarpeta = (k) => {
    carpeta = k;
    const c = botonesCarpeta[k];
    if (!contenidos[k] || ['filtro', 'volumen', 'altura'].includes(k)) contenidos[k] = c.armar();
    paginas.replaceChildren(...contenidos[k]);
    paginas.scrollTop = 0;
    for (const [kk, x] of Object.entries(botonesCarpeta)) {
      x.b.style.fontWeight = kk === carpeta ? 'bold' : '';
      x.b.style.background = kk === carpeta ? v('acento') : v('pantalla');
    }
  };
  ponerCarpeta('fuente');
  caja.append(filaPresets, cabecera, paginas);

  // --- dibujar
  let C = coloresDe(caja);
  const pintarTeclado = () => {
    const g = tec.g;
    g.fillStyle = C.pantalla;
    g.fillRect(0, 0, 536, 52);
    // las zonas, arriba
    inst.zonas.forEach((z, i) => {
      const x0 = xNota(Math.max(NOTA_BAJA, z.baja));
      const x1 = xNota(Math.min(NOTA_ALTA, z.alta) + 1);
      if (x1 <= x0) return;
      g.fillStyle = C.acento;
      g.globalAlpha = i === zSel ? 0.9 : 0.4;
      g.fillRect(x0 + 0.5, 1, x1 - x0 - 1, 14);
      g.globalAlpha = 1;
      if (z.raiz >= NOTA_BAJA && z.raiz <= NOTA_ALTA) {
        g.fillStyle = C.tinta;
        g.fillRect(xNota(z.raiz) + anchoTecla / 2 - 1, 3, 2, 10);
      }
    });
    // las teclas
    for (let n = NOTA_BAJA; n <= NOTA_ALTA; n++) {
      g.fillStyle = negra(n) ? C.tinta2 : C.fondo;
      g.fillRect(xNota(n) + 0.5, 18, anchoTecla - 1, negra(n) ? 22 : 33);
    }
    g.fillStyle = C.tinta2;
    g.font = '9px system-ui, sans-serif';
    g.textAlign = 'left';
    for (let n = 36; n <= NOTA_ALTA; n += 12) {
      // el último (C8) cae en la última tecla: alineado a la derecha, para que no se corte
      const ultimo = xNota(n) + 24 > 536;
      g.textAlign = ultimo ? 'right' : 'left';
      g.fillText(nombreNota(n), ultimo ? 535 : xNota(n) + 1, 50);
    }
  };
  const pintarOnda = () => {
    const g = onda.g;
    g.fillStyle = C.pantalla;
    g.fillRect(0, 0, 536, 110);
    g.strokeStyle = C.borde;
    g.strokeRect(0.5, 0.5, 535, 109);
    const c = capa();
    const mu = c && nodo.muestras[c.m];
    g.fillStyle = C.tinta2;
    g.font = '11px system-ui, sans-serif';
    g.textAlign = 'center';
    if (!zona()) {
      g.fillText(t('Sin zonas: crear una de piano o de batería'), 268, 58);
      return;
    }
    if (c && c.osc) {
      // dos vueltas de la forma
      const forma = Math.round(Number(c.osc.forma) || 0);
      const w = (Number(c.osc.ancho) || 50) / 100;
      // (la dibujada: el ciclo que dan sus armónicos; mientras se dibuja, lo dibujado tal cual)
      const ciclo = forma === 4 ? trazo || N.cicloDibujado(c.osc, 268) : null;
      const y = (ph) => (ciclo ? ciclo[Math.min(ciclo.length - 1, Math.floor(ph * ciclo.length))] : forma === 0 ? Math.sin(2 * Math.PI * ph) : forma === 1 ? 1 - 4 * Math.abs(ph - 0.5) : forma === 2 ? 2 * ph - 1 : ph < w ? 1 : -1);
      g.strokeStyle = C.tinta;
      g.lineWidth = 1.5;
      g.beginPath();
      for (let x = 0; x <= 536; x++) {
        const ph = ((x / 268) % 1 + 1) % 1;
        const yy = 55 - y(ph) * 40;
        if (x === 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
      // en vivo: la onda que está sonando, mezclada entre dos de la fila
      const vv = vivo && vivo[cSel];
      const fl = forma === 4 && !trazo ? filaDe(c) : null;
      if (fl && vv && vv.po >= 0) {
        const Wf = fl.length - 1;
        const pp = vv.po * Wf;
        const i0 = Math.min(Wf - 1, Math.floor(pp));
        const m = pp - i0;
        const cicloDe = (i) => N.cicloDibujado(i === cualDe(c) ? c.osc : { forma: 4, ...fl[i] }, 268);
        const a0 = cicloDe(i0);
        const a1 = cicloDe(i0 + 1);
        g.strokeStyle = C.acento;
        g.beginPath();
        for (let x = 0; x <= 536; x++) {
          const k = Math.min(267, Math.floor((((x / 268) % 1) + 1) % 1 * 268));
          const yy = 55 - (a0[k] + (a1[k] - a0[k]) * m) * 40;
          if (x === 0) g.moveTo(x, yy);
          else g.lineTo(x, yy);
        }
        g.stroke();
      }
      g.lineWidth = 1;
      return;
    }
    if (!mu) {
      g.fillText(t('Sin audio: abrir un archivo o pegar una dirección'), 268, 58);
      return;
    }
    if (mu.estado !== 'lista') {
      g.fillText(mu.estado === 'error' ? t('no se pudo abrir') : t('bajando…'), 268, 58);
      return;
    }
    const dur = mu.dur;
    const P = mu.picos.length / 2;
    const pintarForma = () => {
      g.fillStyle = C.tinta;
      for (let x = 0; x < 536; x++) {
        const k = Math.min(P - 1, Math.floor((x / 536) * P));
        const lo = mu.picos[2 * k];
        const hi = mu.picos[2 * k + 1];
        g.fillRect(x, 55 - hi * 50, 1, Math.max(1, (hi - lo) * 50));
      }
    };
    if (enTajadas()) {
      // Las tajadas, una sí y una no sombreadas, con la tecla que las toca.
      const cs = cortesDe(c);
      const xf = xDe(marcaDe(c, 'fin', dur), dur);
      const baja = zona().baja;
      cs.forEach((s, i) => {
        const a = xDe(s, dur);
        const b = i + 1 < cs.length ? xDe(cs[i + 1], dur) : xf;
        if (i % 2 === 0) {
          g.fillStyle = C.acento;
          g.globalAlpha = 0.13;
          g.fillRect(a, 1, Math.max(0, b - a), 108);
          g.globalAlpha = 1;
        }
      });
      pintarForma();
      g.fillStyle = C.pantalla;
      g.globalAlpha = 0.6;
      g.fillRect(0, 1, cs.length ? xDe(cs[0], dur) : 0, 108);
      g.fillRect(xf, 1, 536 - xf, 108);
      g.globalAlpha = 1;
      g.font = '9px system-ui, sans-serif';
      cs.forEach((s, i) => {
        const x = Math.round(xDe(s, dur)) + 0.5;
        g.strokeStyle = C.acento;
        g.lineWidth = tomada === `c${i}` ? 2 : 1;
        g.beginPath();
        g.moveTo(x, 1);
        g.lineTo(x, 109);
        g.stroke();
        g.lineWidth = 1;
        g.fillStyle = C.acento;
        g.textAlign = 'left';
        if (cs.length <= 32 || i % 2 === 0) g.fillText(nombreNota(baja + i), Math.min(x + 2, 520), 10);
      });
      const x = Math.round(xf) + 0.5;
      g.strokeStyle = C.tinta;
      g.lineWidth = tomada === 'fin' ? 2 : 1;
      g.beginPath();
      g.moveTo(x, 1);
      g.lineTo(x, 109);
      g.stroke();
      g.lineWidth = 1;
      return;
    }
    // el loop, sombreado
    if (c.loop) {
      const a = xDe(marcaDe(c, 'lIni', dur), dur);
      const b = xDe(marcaDe(c, 'lFin', dur), dur);
      g.fillStyle = C.acento;
      g.globalAlpha = 0.15;
      g.fillRect(a, 1, b - a, 108);
      g.globalAlpha = 1;
    }
    // la onda
    pintarForma();
    // fuera de ini…fin, más tenue
    g.fillStyle = C.pantalla;
    g.globalAlpha = 0.6;
    g.fillRect(0, 1, xDe(marcaDe(c, 'ini', dur), dur), 108);
    const xf = xDe(marcaDe(c, 'fin', dur), dur);
    g.fillRect(xf, 1, 536 - xf, 108);
    g.globalAlpha = 1;
    // las marcas
    const rotulos = { ini: '▸', lIni: '[', lFin: ']', fin: '◂' };
    for (const k of MARCAS) {
      if ((k === 'lIni' || k === 'lFin') && !c.loop) continue;
      const x = Math.round(xDe(marcaDe(c, k, dur), dur)) + 0.5;
      g.strokeStyle = k === 'ini' || k === 'fin' ? C.tinta : C.acento;
      g.lineWidth = tomada === k ? 2 : 1;
      g.beginPath();
      g.moveTo(x, 1);
      g.lineTo(x, 109);
      g.stroke();
      g.lineWidth = 1;
      g.fillStyle = g.strokeStyle;
      g.textAlign = 'center';
      g.fillText(rotulos[k], entre(x, 6, 530), 12);
    }
  };
  // Un audio recién abierto en una zona de tajadas: se detectan los golpes solos.
  const asegurarCortes = () => {
    const z = zona();
    const c = capa();
    if (!z || !z.tajadas || !c || !c.m || Array.isArray(c.cortes) || !durDe()) return false;
    c.cortes = nodo.detectarGolpes(c.m, z.sens === undefined ? 50 : z.sens).map((x) => Math.round(x * 10000) / 10000);
    if (!c.cortes.length) c.cortes = [0];
    ajustarTajadas(z);
    return true;
  };
  const pintarTodo = () => {
    if (asegurarCortes()) {
      guardar();
      return pintarTodo();
    }
    const z = zona();
    const taj = !!(z && z.tajadas);
    titZona.textContent = z ? `${t('Zona')} ${zSel + 1}/${inst.zonas.length}${taj ? ` · ${t('Tajadas')}` : ''}` : t('Zonas');
    for (const x of [cBaja, cAlta, cRaiz, iGolpe]) x.el.style.opacity = z ? '' : '0.4';
    // En tajadas, el largo, la raíz y el golpe los pone Wirwir; el loop y la altura no se usan.
    for (const x of [cAlta, cRaiz, iGolpe, iLoop, { el: altCaja }]) {
      x.el.style.opacity = taj || !z ? '0.4' : '';
      x.el.style.pointerEvents = taj ? 'none' : '';
    }
    filaTajadas.style.display = taj ? 'flex' : 'none';
    if (taj) pSens.poner(z.sens === undefined ? 50 : z.sens);
    if (z) {
      cBaja.poner(z.baja);
      cAlta.poner(z.alta);
      cRaiz.poner(z.raiz);
      iGolpe.poner(!!z.golpe);
    }
    botonesCapa.forEach((b, k) => {
      b.style.fontWeight = k === cSel ? 'bold' : '';
      b.style.background = z && z.capas[k] ? (k === cSel ? v('acento') : v('pantalla')) : 'transparent';
    });
    const c = capa();
    const mu = c && nodo.muestras[c.m];
    const esOsc = !!(c && c.osc);
    nombreAudio.textContent = esOsc ? '' : mu ? `${mu.nombre}${mu.url ? '' : ` (${t('no queda guardado')})`}` : '';
    selFuente.poner(esOsc ? 1 : 0);
    selFuente.el.style.display = c ? '' : 'none';
    botonAbrir.style.display = esOsc ? 'none' : '';
    if (elegirDeAnfitrion) botonPz.style.display = esOsc ? 'none' : '';
    filaDir.style.display = esOsc ? 'none' : 'flex';
    ayuda.style.display = esOsc ? 'none' : '';
    oscCaja.style.display = esOsc ? 'inline-flex' : 'none';
    // (vuelven a 'inline-flex', no a '': así conservan su separación)
    for (const x of [iLoop.el, altCaja]) x.style.display = esOsc ? 'none' : 'inline-flex';
    if (esOsc) {
      selForma.poner(Math.round(Number(c.osc.forma) || 0));
      pAncho.poner(Number(c.osc.ancho) || 50);
      pAncho.el.style.opacity = Math.round(Number(c.osc.forma) || 0) === 3 ? '' : '0.4';
    }
    marcoArm.style.display = esDibujada(c) ? '' : 'none';
    onda.c.style.cursor = esDibujada(c) ? 'crosshair' : '';
    if (esDibujada(c)) {
      selCuantos.poner(CUANTOS.indexOf(armDe(c).n));
      pintarOndas();
      pintarBarras();
    }
    if (c) {
      iLoop.poner(!!c.loop);
      const alt = Array.isArray(c.alt) ? c.alt : [true, true, true];
      iAlt.forEach((x, k) => x.poner(alt[k] !== false));
      pGan.poner(Number(c.gan) || 0);
      pPan.poner(Number(c.pan) || 0);
      pAfin.poner(Number(c.afinar) || 0);
    }
    pintarTeclado();
    pintarOnda();
    pintarEstirar();
    moldeado.ponerCapa(cSel + 1);
    pintarMacros();
  };
  pintarTodo();

  // Lo que suena en vivo (2026-11-30): la curva del filtro y, con una fila de ondas, la onda mezclada
  // que está sonando se mueven con la nota.
  const quitarVivo =
    typeof nodo.alVivo === 'function'
      ? nodo.alVivo((x) => {
          vivo = x || null;
          moldeado.ponerVivo(vivo);
          if (carpeta === 'fuente' && esDibujada()) pintarOnda();
        })
      : () => {};

  // Lo que cambia por otro lado: el instrumento (otra ventana, un estado nuevo) y los parámetros.
  const quitar = nodo.alCambiar(() => {
    if (!tomada) {
      inst = copia(nodo.inst);
      if (zSel >= inst.zonas.length) zSel = inst.zonas.length - 1;
      if (zSel < 0 && inst.zonas.length) zSel = 0;
      const z = zona();
      if (z && cSel >= z.capas.length) cSel = 0;
    }
    pintarTodo();
  });
  let vigente = true;
  const reloj = setInterval(() => {
    if (!vigente) return;
    // los colores del tema: si cambiaron (o recién se supieron), se vuelve a dibujar
    const antes = JSON.stringify(C);
    C = coloresDe(caja);
    if (JSON.stringify(C) !== antes) {
      pintarTeclado();
      pintarOnda();
      moldeado.pintar();
    }
    void nodo.getParameterValues(false).then((vals) => {
      if (!vals || !vigente) return;
      for (const p of N.PARAMS) {
        const c = generales[p.id];
        if (c && vals[p.id] && !c.agarrada()) c.poner(Number(vals[p.id].value));
      }
      moldeado.ponerValores(vals);
    });
    if (!caja.isConnected && visto) soltar();
    if (caja.isConnected) visto = true;
  }, 500);
  let visto = false;
  const soltar = () => {
    if (!vigente) return;
    vigente = false;
    clearInterval(reloj);
    quitar();
    quitarVivo();
  };
  caja._pzSoltar = soltar;
  return caja;
}
