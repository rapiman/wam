// EL CORAZÓN DE WIRWIR (2026-11-24, JP: «me gustan las 3», piano con zonas, batería con una nota
// por sonido y tajadas; capas; «dónde parte la nota, loop y release, con o sin cambio de altura»).
//
// Solo cuentas: ni nodos del navegador ni nada de afuera. Así corre en el hilo de audio (va como
// texto con `mandarConFunciones`), se prueba con Node (`prueba.mjs`) y algún día se puede pasar a
// un plugin nativo (JP: «quizá armar todo para hacer un VST»).
//
// EL INSTRUMENTO (lo que el hilo principal manda con `ponerInstrumento`):
//   { zonas: [ZONA…] }
//   ZONA  = { baja, alta, raiz, golpe, tajadas, capas: [CAPA…] }   notas MIDI; hasta 3 capas
//           `golpe`: la nota dispara el sonido entero y soltarla no hace nada (batería, tajadas)
//   CAPA  = { m, ini, lIni, lFin, fin, loop, alt: [a, l, r], gan, pan, afinar, cortes }
//           `m`: qué muestra; `ini…fin` en SEGUNDOS de la muestra: dónde parte la nota (ini), el
//           tramo que se repite mientras se sostiene (lIni…lFin, si `loop`) y hasta dónde suena
//           al soltar (fin). Las tres partes: la de entrada (ini…lIni), la del loop y la del
//           release (lFin…fin). `alt[k]`: si esa parte sigue la altura de la nota (si no, suena a
//           la altura de la muestra). `gan` en dB, `pan` −1…1, `afinar` en semitonos.
// Las muestras llegan aparte (`ponerMuestra`), como canales Float32Array con su frecuencia.
//
// TAJADAS (paso 2): una ZONA con `tajadas: true` reparte un audio en las teclas. Cada CAPA lleva
// `cortes` (dónde empieza cada tajada, en segundos, en orden): la nota `baja + i` toca la tajada i,
// desde `cortes[i]` hasta el corte que sigue (la última, hasta `fin`). Suena entera como un golpe,
// a la altura de la muestra (solo la afinación la mueve), con un fundido de 2 ms en cada borde
// para que no haga clic.
//
// FILTRO, COLOR Y VAIVENES (paso 3; JP: «distorsión, efectos sencillos, noise para agregarle
// cuerpo, detune», «osc modulación al pitch, al volumen, al efecto o al filtro», y un sub):
//   - Cada voz pasa por su FILTRO (variable de estado, 12 dB/oct: pasa bajos, altos o banda), con
//     su envolvente propia (sube en «ataque del filtro», cae a cero en «caída del filtro») que
//     mueve el corte hasta ±8 octavas.
//   - Antes del filtro, cada voz suma RUIDO blanco y un SUB (seno o cuadrada una o dos octavas bajo
//     la nota). El DESAFINADO lee cada capa con dos cabezas, una por oreja, separadas en centésimas.
//   - La DISTORSIÓN (tanh) va al final, sobre todo lo que suena, con su mezcla.
//   - Dos VAIVENES (osciladores lentos: seno, triángulo, cuadrada, sierra o azar) que van a la
//     altura, al volumen, al corte del filtro, a la distorsión o al paneo.
//
// OSCILADORES (paso 5), LA ONDA DIBUJADA, EL SYNC, LA FILA DE ONDAS Y EL UNÍSONO (pasos 9 a 12): una CAPA puede ser, en vez de
// un audio, un oscilador: `osc: { forma, ancho }` o, dibujada, `osc: { forma: 4, n, arm, fas }`.
// Sus cuentas y su explicación están en `oscilador.js`; acá queda lo que es de la nota: la altura,
// cuánto vale el sync en cada momento y el paso por las envolventes, el filtro y lo demás.
//
// EL LARGO QUE NO CAMBIA CON LA ALTURA (2026-11-25, JP: «mantener el pitch y el largo»): una capa
// puede traer `var: { [nota]: { m, ini, lIni, lFin, fin } }`, una muestra estirada por el nodo para
// cada nota, de modo que al tocarla a la altura de esa nota dure lo pedido. Una nota sin su versión
// (todavía calculándose) suena como siempre.
//
// CADA CAPA MOLDEA SU SONIDO, COMO LOS OSCILADORES DEL KORG M1 (2026-11-25, JP: «copiarle los VDA,
// VDF, envelope… y revisar su manera de moldear el sonido», «todo, que quede bien complejo»).
// La capa 1, 2 o 3 de cada zona es como el oscilador 1, 2 o 3: lo que es del audio (la muestra,
// las marcas, su volumen y paneo) va en la zona; lo que moldea el sonido va en parámetros de la
// capa (`c1…`, `c2…`, `c3…`), iguales para todas las zonas, y todos se automatizan:
//   - VOLUMEN (el VDA): envolvente de seis tramos — ataque hasta el nivel de ataque, decaimiento
//     hasta el punto de quiebre, pendiente hasta el sostenido, soltado hasta cero —, sensibilidad a
//     la intensidad, y cuánto la intensidad y la tecla alargan o acortan cada tiempo (+, x, −).
//   - FILTRO (el VDF): tipo, corte, resonancia, y su envolvente de ocho tramos (nivel inicial,
//     ataque, nivel de ataque, decaimiento, quiebre, pendiente, sostenido, soltado y nivel final;
//     los niveles van de −100 a 100 % de la «intensidad», en octavas). La intensidad de la nota
//     cambia la intensidad y los tiempos; la tecla mueve el corte y los tiempos.
//   - ALTURA (la Pitch EG): nivel inicial, ataque, nivel de ataque, decaimiento hasta la altura
//     justa, soltado hasta el nivel final; por la intensidad, más o menos honda y más o menos lenta.
//   - Nivel, afinación y retardo de entrada de la capa.
// Lo general: volumen y afinación, y un ataque, decaimiento y soltado que se suman a los de todas
// las envolventes (como los del M1), el color y los dos vaivenes.
//
// MODIFICADORES por capa, para cualquier fuente (2026-11-25, a la manera de los del Yamaha VL70-m):
// realce de armónicos (el sonido modula en fase un seno a una razón de la nota), resonador (un
// retardo realimentado afinado a la nota) y cuerpo (tres resonancias de madera, campana o caja).
//
// (El soplo —el modelado físico de bisel, labios y caña— estuvo acá del 2026-11-25 al 29; ahora es
// un proyecto aparte, rapiman/Neyen. Una capa guardada con `mod` no suena: se salta sin error.)
//
// `oscilador`: la función `osciladorWirwir` de `oscilador.js`, y `filtroZ`, la `filtroZWirwir` de
// `filtroz.js`. Llegan como argumentos (y no con un import) porque van como texto al hilo de audio
// y cada una tiene que bastarse sola.
//
// MÁS DEL MASSIVE (2026-11-30, JP: «avanza en el Massive»): ruido rosa y café además del blanco; mono,
// ligado y portamento; los PASOS (dieciséis valores al tempo, fuente «Pasos» de la matriz); el anillo y
// la FM de una capa por la anterior (lo que suena en la anterior con su envolvente, sin su nivel: con
// el nivel abajo, modula sin oírse); y el doblado de la fase del oscilador.
//
// DOS FILTROS Y FORMANTE (2026-11-30, del Massive): cada capa tiene un filtro 2 de estado variable, en
// serie o en paralelo con el 1, y el oscilador un «Formante» (el ciclo más rápido y el resto en silencio,
// con una ventana suave: se corre el formante sin cambiar la nota).
//
// EL FILTRO MORPH (2026-11-30, a la manera de los Z-plane del E-mu UltraProteus): el quinto tipo de
// filtro de la capa. Siete secciones que pasan de un filtro a otro con «Morph» y «Transformación»,
// en el cubo elegido; el «Corte» corre todo el dibujo (2000 Hz lo deja como está) y lo mueven, como
// siempre, la envolvente del filtro, el vaivén y la matriz. Detalle en `filtroz.js`.

export function nucleoWirwir(oscilador, filtroZ, efectos) {
  const TIPOS_FILTRO = ['Apagado', 'Pasa bajos', 'Pasa altos', 'Pasa banda', 'Morph'];
  // el filtro Morph (2026-11-30): siete secciones y sus cubos, en `filtroz.js`
  const Z = filtroZ();
  // los dos efectos del final (2026-12-30), en `efectos.js`; sin ellos, Wirwir anda igual
  const FX = efectos ? efectos() : null;
  const FORMAS = ['Seno', 'Triángulo', 'Cuadrada', 'Sierra', 'Azar'];
  const DESTINOS = ['Altura', 'Volumen', 'Filtro', 'Distorsión', 'Paneo', 'Sync', 'Onda'];
  // LA MATRIZ DE MODULACIÓN (2026-11-30, JP: «8», «matriz», con rueda y aftertouch): ocho rutas,
  // cada una lleva una fuente a un destino, en una capa o en las tres, con una cantidad de −100 a
  // 100 %. Las fuentes de una nota (envolventes, intensidad, tecla, azar, aftertouch de la nota) se
  // leen por voz y por capa; los vaivenes, la rueda y el aftertouch del canal son de todo el
  // instrumento. La velocidad de los vaivenes, que es de todo el instrumento, solo la mueven estos
  // últimos. Los vaivenes siguen teniendo su destino propio: la matriz se suma.
  const FUENTES_M = ['Ninguna', 'Vaivén 1', 'Vaivén 2', 'Envolvente de volumen', 'Envolvente de filtro', 'Envolvente de altura', 'Intensidad', 'Tecla', 'Azar por nota', 'Rueda de modulación', 'Aftertouch', 'Macro 1', 'Macro 2', 'Macro 3', 'Macro 4', 'Pasos'];
  // LAS MACROS (2026-11-30, JP: «cuatro, para no saturar tanto de cosas», «ponle nombre»): cuatro
  // perillas que no mueven nada solas; en la matriz son fuentes (de 0 a 1), de todo el instrumento.
  // Su nombre va en el instrumento (`inst.macros`), no en los parámetros.
  const MACROS = 4;
  const DESTINOS_M = ['Altura', 'Volumen', 'Paneo', 'Corte', 'Resonancia', 'Sync', 'Posición de la onda', 'Apertura del unísono', 'Ancho de pulso', 'Velocidad del vaivén 1', 'Velocidad del vaivén 2', 'Morph del filtro', 'Transformación del filtro', 'Modulación entre capas', 'Doblado de la fase', 'Corte del filtro 2', 'Formante'];
  const CAPAS_M = ['Todas', '1', '2', '3'];
  const RUTAS = 8;
  const POLARIDAD = ['+', 'x', '−'];
  const CUERPOS = ['Madera', 'Campana', 'Caja'];
  const TRAMOS = [
    ['A', 'Ataque'],
    ['D', 'Decaimiento'],
    ['S', 'Pendiente'],
    ['R', 'Soltado'],
  ];
  // `grupo` y `sub`: dónde los pone la carátula; `corto`: su nombre ahí; `angosto`: una lista que
  // cabe en un lugar.
  const vaiven = (k) => [
    { id: `l${k}f`, nombre: `Forma del vaivén ${k}`, corto: 'Forma', grupo: `v${k}`, tipo: 'choice', opciones: FORMAS, defecto: 0, min: 0, max: FORMAS.length - 1 },
    { id: `l${k}v`, nombre: `Velocidad del vaivén ${k}`, corto: 'Velocidad', grupo: `v${k}`, min: 0.05, max: 30, defecto: 2, unidad: 'Hz', paso: 0.01, dec: 2, log: true },
    { id: `l${k}p`, nombre: `Profundidad del vaivén ${k}`, corto: 'Profundidad', grupo: `v${k}`, min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
    { id: `l${k}d`, nombre: `Destino del vaivén ${k}`, corto: 'Destino', grupo: `v${k}`, tipo: 'choice', opciones: DESTINOS, defecto: k === 1 ? 0 : 2, min: 0, max: DESTINOS.length - 1 },
    // (2026-12-30, JP: «que vaya matando el vibrato») con altura o volumen de destino, el vaivén va por
    // nota: entra de a poco en «Entrada» ms desde que se toca y se apaga en «Al soltar» ms al soltar.
    // Y con «Se apaga en» (JP: «un vibrato que no sea infinito, que se vaya apagando si es largo»), pasada
    // la entrada se va apagando solo, aunque la tecla siga, en esos ms. En 0 las tres, como antes (todo
    // el instrumento a la vez, también sobre la cola).
    { id: `l${k}e`, nombre: `Entrada del vaivén ${k}`, corto: 'Entrada', grupo: `v${k}`, min: 0, max: 3000, defecto: 0, unidad: 'ms', paso: 1 },
    { id: `l${k}s`, nombre: `Al soltar del vaivén ${k}`, corto: 'Al soltar', grupo: `v${k}`, min: 0, max: 3000, defecto: 0, unidad: 'ms', paso: 1 },
    // (JP: «lo mismo con el vibrato, sostenido o cuánto dura») «Dura»: cuánto se queda entero, pasada la
    // entrada, antes de empezar a apagarse; con «Se apaga en» en 0, sostenido mientras dure la nota.
    { id: `l${k}h`, nombre: `Dura (vaivén ${k})`, corto: 'Dura', grupo: `v${k}`, min: 0, max: 20000, defecto: 0, unidad: 'ms', paso: 10 },
    { id: `l${k}t`, nombre: `Se apaga en (vaivén ${k})`, corto: 'Se apaga en', grupo: `v${k}`, min: 0, max: 20000, defecto: 0, unidad: 'ms', paso: 10 },
  ];
  const ruta = (r) => [
    { id: `m${r}f`, nombre: `Ruta ${r}: fuente`, corto: 'Fuente', grupo: `m${r}`, tipo: 'choice', opciones: FUENTES_M, defecto: 0, min: 0, max: FUENTES_M.length - 1 },
    { id: `m${r}d`, nombre: `Ruta ${r}: destino`, corto: 'Destino', grupo: `m${r}`, tipo: 'choice', opciones: DESTINOS_M, defecto: 0, min: 0, max: DESTINOS_M.length - 1 },
    { id: `m${r}k`, nombre: `Ruta ${r}: capa`, corto: 'Capa', grupo: `m${r}`, tipo: 'choice', opciones: CAPAS_M, defecto: 0, min: 0, max: CAPAS_M.length - 1 },
    { id: `m${r}c`, nombre: `Ruta ${r}: cantidad`, corto: 'Cantidad', grupo: `m${r}`, min: -100, max: 100, defecto: 0, unidad: '%', paso: 1 },
  ];
  const macro = (k) => ({ id: `mac${k}`, nombre: `Macro ${k}`, grupo: 'macros', min: 0, max: 100, defecto: 0, unidad: '%', paso: 0.1, dec: 1 });
  const tiempo = (defecto) => ({ min: 0.5, max: 10000, defecto, unidad: 'ms', paso: 0.1, dec: 1, log: true });
  const nivel = (defecto, bipolar) => ({ min: bipolar ? -100 : 0, max: 100, defecto, unidad: '%', paso: 1 });
  const polaridades = (k, pre, sub, que) =>
    TRAMOS.map(([L, nom]) => ({
      id: `c${k}${pre}${L}`,
      nombre: `${que}: ${nom}`,
      corto: L,
      sub,
      tipo: 'choice',
      opciones: POLARIDAD,
      defecto: 0,
      min: 0,
      max: 2,
      angosto: true,
    }));
  const capa = (k) => {
    const P = (lista, grupo) => lista.map((p) => ({ ...p, id: p.id.startsWith(`c${k}`) ? p.id : `c${k}${p.id}`, nombre: `Capa ${k}: ${p.nombre}`, grupo: `c${k}${grupo}` }));
    return [
      ...P(
        [
          { id: 'niv', nombre: 'Nivel', sub: 'capa', min: -40, max: 12, defecto: 0, unidad: 'dB', paso: 0.1, dec: 1 },
          { id: 'afi', nombre: 'Afinación', sub: 'capa', min: -24, max: 24, defecto: 0, unidad: 'st', paso: 0.01, dec: 2 },
          { id: 'ret', nombre: 'Retardo de entrada', corto: 'Retardo', sub: 'capa', min: 0, max: 2000, defecto: 0, unidad: 'ms', paso: 1 },
          { id: 'osy', nombre: 'Sync', sub: 'capa', min: 1, max: 16, defecto: 1, paso: 0.01, dec: 2 },
          { id: 'ose', nombre: 'Sync por la envolvente de altura', corto: 'Sync por altura', sub: 'capa', min: -15, max: 15, defecto: 0, paso: 0.01, dec: 2 },
          { id: 'opo', nombre: 'Posición de la onda', corto: 'Posición', sub: 'capa', min: 0, max: 100, defecto: 0, unidad: '%', paso: 0.1, dec: 1 },
          { id: 'uvo', nombre: 'Voces del unísono', corto: 'Unísono', sub: 'capa', min: 1, max: 8, defecto: 1, paso: 1 },
          { id: 'uaf', nombre: 'Apertura de afinación del unísono', corto: 'Apertura', sub: 'capa', min: 0, max: 100, defecto: 20, unidad: 'ct', paso: 0.1, dec: 1 },
          { id: 'uan', nombre: 'Apertura estéreo del unísono', corto: 'Estéreo', sub: 'capa', min: 0, max: 100, defecto: 50, unidad: '%', paso: 1 },
          { id: 'ope', nombre: 'Posición de la onda por la envolvente de altura', corto: 'Posición por altura', sub: 'capa', min: -100, max: 100, defecto: 0, unidad: '%', paso: 0.1, dec: 1 },
          // (2026-11-30, del Massive) doblar la fase del oscilador, y el anillo o la FM por la capa anterior
          { id: 'ofo', nombre: 'Formante', sub: 'capa', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
          { id: 'obe', nombre: 'Doblado de la fase', corto: 'Doblado', sub: 'capa', min: -100, max: 100, defecto: 0, unidad: '%', paso: 1 },
          { id: 'xmo', nombre: 'Modulación por la capa anterior', corto: 'Modulación', sub: 'capa', tipo: 'choice', opciones: ['Ninguna', 'Anillo', 'FM'], defecto: 0, min: 0, max: 2 },
          { id: 'xmi', nombre: 'Cantidad de modulación por la capa anterior', corto: 'Cantidad', sub: 'capa', min: 0, max: 100, defecto: 50, unidad: '%', paso: 1 },
          { id: 'vat', nombre: 'Ataque del volumen', corto: 'Ataque', sub: 'env', ...tiempo(2) },
          { id: 'val', nombre: 'Nivel de ataque del volumen', corto: 'Cima', sub: 'env', ...nivel(100) },
          { id: 'vdt', nombre: 'Decaimiento del volumen', corto: 'Decaimiento', sub: 'env', ...tiempo(300) },
          { id: 'vbp', nombre: 'Quiebre del volumen', corto: 'Quiebre', sub: 'env', ...nivel(100) },
          { id: 'vst', nombre: 'Pendiente del volumen', corto: 'Pendiente', sub: 'env', ...tiempo(300) },
          { id: 'vsl', nombre: 'Sostenido del volumen', corto: 'Sostenido', sub: 'env', ...nivel(100) },
          { id: 'vrt', nombre: 'Soltado del volumen', corto: 'Soltado', sub: 'env', ...tiempo(200) },
          { id: 'vvs', nombre: 'Sensibilidad del volumen', corto: 'Sensibilidad', sub: 'vel', min: 0, max: 100, defecto: 70, unidad: '%', paso: 1 },
          { id: 'vvt', nombre: 'Tiempos del volumen por intensidad', corto: 'Tiempo', sub: 'vel', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
          ...polaridades(k, 'vvp', 'vel', 'Intensidad en los tiempos del volumen'),
          { id: 'vkt', nombre: 'Tiempos del volumen por tecla', corto: 'Tiempo', sub: 'tec', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
          ...polaridades(k, 'vkp', 'tec', 'Tecla en los tiempos del volumen'),
        ],
        'vol',
      ),
      ...P(
        [
          { id: 'ft', nombre: 'Tipo de filtro', corto: 'Tipo', sub: 'capa', tipo: 'choice', opciones: TIPOS_FILTRO, defecto: 0, min: 0, max: TIPOS_FILTRO.length - 1 },
          { id: 'fc', nombre: 'Corte', sub: 'capa', min: 20, max: 20000, defecto: 2000, unidad: 'Hz', paso: 1, log: true },
          { id: 'fr', nombre: 'Resonancia', sub: 'capa', min: 0, max: 100, defecto: 10, unidad: '%', paso: 1 },
          { id: 'fi', nombre: 'Intensidad del filtro', corto: 'Intensidad', sub: 'capa', min: -8, max: 8, defecto: 0, unidad: 'oct', paso: 0.05, dec: 2 },
          { id: 'zcu', nombre: 'Cubo del filtro', corto: 'Cubo', sub: 'zp', tipo: 'choice', opciones: Z.NOMBRES, defecto: 0, min: 0, max: Z.NOMBRES.length - 1 },
          { id: 'zmo', nombre: 'Morph del filtro', corto: 'Morph', sub: 'zp', min: 0, max: 100, defecto: 0, unidad: '%', paso: 0.1, dec: 1 },
          // (2026-11-30, del Massive) el filtro 2: de estado variable, en serie (después del 1) o en
          // paralelo (los dos sobre lo mismo); «Mezcla»: cuánto se oye de él (en paralelo, 50 % es mitad
          // y mitad). Lo mueve la envolvente del filtro con su propia intensidad.
          { id: 'f2t', nombre: 'Tipo del filtro 2', corto: 'Tipo', sub: 'f2', tipo: 'choice', opciones: TIPOS_FILTRO.slice(0, 4), defecto: 0, min: 0, max: 3 },
          { id: 'f2m', nombre: 'Conexión del filtro 2', corto: 'Conexión', sub: 'f2', tipo: 'choice', opciones: ['Serie', 'Paralelo'], defecto: 0, min: 0, max: 1 },
          { id: 'f2c', nombre: 'Corte del filtro 2', corto: 'Corte', sub: 'f2', min: 20, max: 20000, defecto: 5000, unidad: 'Hz', paso: 1, log: true },
          { id: 'f2r', nombre: 'Resonancia del filtro 2', corto: 'Resonancia', sub: 'f2', min: 0, max: 100, defecto: 10, unidad: '%', paso: 1 },
          { id: 'f2i', nombre: 'Intensidad del filtro 2', corto: 'Intensidad', sub: 'f2', min: -8, max: 8, defecto: 0, unidad: 'oct', paso: 0.05, dec: 2 },
          { id: 'f2b', nombre: 'Mezcla del filtro 2', corto: 'Mezcla', sub: 'f2', min: 0, max: 100, defecto: 100, unidad: '%', paso: 1 },
          { id: 'ztr', nombre: 'Transformación del filtro', corto: 'Transformación', sub: 'zp', min: 0, max: 100, defecto: 0, unidad: '%', paso: 0.1, dec: 1 },
          { id: 'fl0', nombre: 'Nivel inicial del filtro', corto: 'Inicio', sub: 'env', ...nivel(0, true) },
          { id: 'fat', nombre: 'Ataque del filtro', corto: 'Ataque', sub: 'env', ...tiempo(2) },
          { id: 'fal', nombre: 'Nivel de ataque del filtro', corto: 'Cima', sub: 'env', ...nivel(100, true) },
          { id: 'fdt', nombre: 'Decaimiento del filtro', corto: 'Decaimiento', sub: 'env', ...tiempo(300) },
          { id: 'fbp', nombre: 'Quiebre del filtro', corto: 'Quiebre', sub: 'env', ...nivel(50, true) },
          { id: 'fst', nombre: 'Pendiente del filtro', corto: 'Pendiente', sub: 'env', ...tiempo(600) },
          { id: 'fsl', nombre: 'Sostenido del filtro', corto: 'Sostenido', sub: 'env', ...nivel(0, true) },
          { id: 'frt', nombre: 'Soltado del filtro', corto: 'Soltado', sub: 'env', ...tiempo(200) },
          { id: 'frl', nombre: 'Nivel final del filtro', corto: 'Final', sub: 'env', ...nivel(0, true) },
          { id: 'fvi', nombre: 'Intensidad del filtro por intensidad', corto: 'Intensidad', sub: 'vel', min: -100, max: 100, defecto: 0, unidad: '%', paso: 1 },
          { id: 'fvt', nombre: 'Tiempos del filtro por intensidad', corto: 'Tiempo', sub: 'vel', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
          ...polaridades(k, 'fvp', 'vel', 'Intensidad en los tiempos del filtro'),
          { id: 'fkc', nombre: 'Corte por tecla', corto: 'Corte', sub: 'tec', min: -200, max: 200, defecto: 0, unidad: '%', paso: 1 },
          { id: 'fkt', nombre: 'Tiempos del filtro por tecla', corto: 'Tiempo', sub: 'tec', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
          ...polaridades(k, 'fkp', 'tec', 'Tecla en los tiempos del filtro'),
        ],
        'fil',
      ),
      ...P(
        [
          { id: 'pi', nombre: 'Intensidad de la altura', corto: 'Intensidad', sub: 'capa', min: 0, max: 24, defecto: 12, unidad: 'st', paso: 0.01, dec: 2 },
          { id: 'pl0', nombre: 'Nivel inicial de la altura', corto: 'Inicio', sub: 'env', ...nivel(0, true) },
          { id: 'pat', nombre: 'Ataque de la altura', corto: 'Ataque', sub: 'env', ...tiempo(2) },
          { id: 'pal', nombre: 'Nivel de ataque de la altura', corto: 'Cima', sub: 'env', ...nivel(0, true) },
          { id: 'pdt', nombre: 'Decaimiento de la altura', corto: 'Decaimiento', sub: 'env', ...tiempo(100) },
          { id: 'prt', nombre: 'Soltado de la altura', corto: 'Soltado', sub: 'env', ...tiempo(200) },
          { id: 'prl', nombre: 'Nivel final de la altura', corto: 'Final', sub: 'env', ...nivel(0, true) },
          { id: 'pvi', nombre: 'Intensidad de la altura por intensidad', corto: 'Intensidad', sub: 'vel', min: -100, max: 100, defecto: 0, unidad: '%', paso: 1 },
          { id: 'pvt', nombre: 'Tiempos de la altura por intensidad', corto: 'Tiempo', sub: 'vel', min: -100, max: 100, defecto: 0, unidad: '%', paso: 1 },
        ],
        'alt',
      ),
      ...P(
        [
          { id: 'mhm', nombre: 'Realce de armónicos', corto: 'Armónicos', sub: 'mdf1', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
          { id: 'mhi', nombre: 'Índice del realce', corto: 'Índice', sub: 'mdf1', min: 0, max: 100, defecto: 30, unidad: '%', paso: 1 },
          { id: 'mhz', nombre: 'Razón del realce', corto: 'Razón', sub: 'mdf1', min: 0.5, max: 8, defecto: 2, paso: 0.01, dec: 2 },
          { id: 'mrm', nombre: 'Resonador', sub: 'mdf2', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
          { id: 'mrf', nombre: 'Realimentación del resonador', corto: 'Feedback', sub: 'mdf2', min: 0, max: 99, defecto: 70, unidad: '%', paso: 1 },
          { id: 'mrz', nombre: 'Razón del resonador', corto: 'Razón', sub: 'mdf2', min: 0.25, max: 4, defecto: 1, paso: 0.01, dec: 2 },
          { id: 'mcm', nombre: 'Cuerpo', sub: 'mdf3', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
          { id: 'mct', nombre: 'Tamaño del cuerpo', corto: 'Tamaño', sub: 'mdf3', min: 0.5, max: 2, defecto: 1, paso: 0.01, dec: 2 },
          { id: 'mcy', nombre: 'Tipo de cuerpo', corto: 'Tipo', sub: 'mdf3', tipo: 'choice', opciones: CUERPOS, defecto: 0, min: 0, max: CUERPOS.length - 1 },
        ],
        'mdf',
      ),
    ];
  };
  const PARAMS = [
    { id: 'vol', nombre: 'Volumen', grupo: 'general', min: -60, max: 6, defecto: 0, unidad: 'dB', paso: 0.1, dec: 1 },
    { id: 'afinar', nombre: 'Afinación', grupo: 'general', min: -24, max: 24, defecto: 0, unidad: 'st', paso: 0.01, dec: 2 },
    { id: 'gat', nombre: 'Ataque general', corto: 'Ataque', grupo: 'general', min: -50, max: 50, defecto: 0, paso: 1 },
    { id: 'gdt', nombre: 'Decaimiento general', corto: 'Decaimiento', grupo: 'general', min: -50, max: 50, defecto: 0, paso: 1 },
    { id: 'grt', nombre: 'Soltado general', corto: 'Soltado', grupo: 'general', min: -50, max: 50, defecto: 0, paso: 1 },
    // (2026-11-30, del Massive) mono, ligado y portamento
    { id: 'mono', nombre: 'Modo de voces', corto: 'Modo', grupo: 'general', tipo: 'choice', opciones: ['Polifónico', 'Mono', 'Ligado'], defecto: 0, min: 0, max: 2 },
    { id: 'porta', nombre: 'Portamento', grupo: 'general', min: 0, max: 2000, defecto: 0, unidad: 'ms', paso: 1 },
    // (2026-12-30, JP: «que sea un parámetro, quizá necesitamos diferentes ligados») en «Ligado», qué hace
    // una nota ligada que cae en la muestra de otra zona: vuelve a atacar (como antes), se funde con la
    // de antes partiendo en su loop (en «Fundido del ligado» ms), o sigue con la muestra que sonaba.
    { id: 'liga', nombre: 'Ligado entre muestras', corto: 'Entre muestras', grupo: 'general', tipo: 'choice', opciones: ['Vuelve a atacar', 'Funde', 'Sigue la muestra'], defecto: 0, min: 0, max: 2 },
    { id: 'ligaT', nombre: 'Fundido del ligado', corto: 'Fundido', grupo: 'general', min: 5, max: 500, defecto: 40, unidad: 'ms', paso: 1 },
    { id: 'dist', nombre: 'Distorsión', grupo: 'color', min: 0, max: 36, defecto: 0, unidad: 'dB', paso: 0.5, dec: 1 },
    { id: 'dmez', nombre: 'Mezcla de la distorsión', corto: 'Mezcla', grupo: 'color', min: 0, max: 100, defecto: 100, unidad: '%', paso: 1 },
    { id: 'ruido', nombre: 'Ruido', grupo: 'color', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
    { id: 'ruidoColor', nombre: 'Color del ruido', corto: 'Color', grupo: 'color', tipo: 'choice', opciones: ['Blanco', 'Rosa', 'Café'], defecto: 0, min: 0, max: 2 },
    { id: 'desaf', nombre: 'Desafinado', grupo: 'color', min: 0, max: 100, defecto: 0, unidad: 'ct', paso: 1 },
    { id: 'sub', nombre: 'Sub', grupo: 'color', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
    { id: 'subOct', nombre: 'Octava del sub', corto: 'Octava', grupo: 'color', tipo: 'choice', opciones: ['−1', '−2'], defecto: 0, min: 0, max: 1 },
    { id: 'subForma', nombre: 'Forma del sub', corto: 'Forma', grupo: 'color', tipo: 'choice', opciones: ['Seno', 'Cuadrada'], defecto: 0, min: 0, max: 1 },
    ...vaiven(1),
    ...vaiven(2),
    ...Array.from({ length: MACROS }, (_, i) => macro(i + 1)),
    // (2026-11-30, el «Stepper» del Massive) los pasos: dieciséis valores al tempo, fuente de la matriz
    { id: 'pav', nombre: 'Velocidad de los pasos', corto: 'Velocidad', grupo: 'pasos', tipo: 'choice', opciones: ['1/4', '1/8', '1/16', '1/32', '1/8 tresillo', '1/16 tresillo'], defecto: 2, min: 0, max: 5 },
    { id: 'pal', nombre: 'Largo de los pasos', corto: 'Largo', grupo: 'pasos', min: 1, max: 16, defecto: 16, paso: 1 },
    { id: 'pas', nombre: 'Suavizado de los pasos', corto: 'Suavizado', grupo: 'pasos', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 },
    ...Array.from({ length: 16 }, (_, i) => ({ id: `pa${i + 1}`, nombre: `Paso ${i + 1}`, grupo: 'pasosv', min: 0, max: 100, defecto: 0, unidad: '%', paso: 1 })),
    ...Array.from({ length: RUTAS }, (_, i) => ruta(i + 1)).flat(),
    ...capa(1),
    ...capa(2),
    ...capa(3),
    ...(FX ? FX.PARAMS : []),
  ];
  const VOCES = 32;
  const CRUCE_S = 0.004; // el loop se junta con un fundido de 4 ms, para que no haga clic
  const AHOGO_S = 0.006; // una voz robada o ahogada se apaga en 6 ms
  const BORDE_S = 0.002; // los bordes de una tajada se funden en 2 ms
  const SALTO_S = 0.03; // al soltar, el loop pasa al release con un fundido de 30 ms
  const UNI = 8; // las voces del unísono, como mucho (JP: «8 está bien»)
  const CADA = 16; // cada cuántas muestras se recalculan el filtro y la altura de una capa
  const dB = (x) => Math.pow(10, x / 20);
  const val = (p, id, def) => (p[id] === undefined ? def : p[id]);
  // Cuánto multiplica un tiempo: «+» alarga con más intensidad (o más aguda), «−» acorta, «x» nada.
  const POL = [1, 0, -1];
  const porTiempo = (pol, cant, x) => Math.pow(2, POL[Math.round(pol)] * cant * x * 3);


  // --- el oscilador de una capa (formas clásicas, onda dibujada y sync): está en `oscilador.js`
  const { armonicosDeOsc, tablasDibujadas, tablasDeFila, tablaPara, cicloDibujado, armonicosDeCiclo, cruda, onda, oscilar } = oscilador();

  function crear(fm) {
    const fx = FX ? FX.crear(fm) : null;
    const muestras = new Map(); // m → { c: Float32Array[], fm }
    let zonas = [];
    const voces = [];
    let orden = 0;
    // los vaivenes: su fase y, en «azar», el valor que sostienen
    const lfo = [
      { fase: 0, azar: 0 },
      { fase: 0, azar: 0 },
    ];
    let semilla = 22222;
    const azar = () => {
      semilla = (semilla * 1664525 + 1013904223) >>> 0;
      return semilla / 2147483648 - 1;
    };
    // lo que dicen los vaivenes en cada muestra del bloque
    let mVol = new Float32Array(128);
    // (los vaivenes por nota: lo que baja el volumen cada uno, la altura de cada uno, si van por nota)
    let mVk = [new Float32Array(128), new Float32Array(128)];
    const altK = [0, 0];
    const pnK = [false, false];
    const volK = [false, false];
    const eK = [0, 0];
    const sK = [0, 0];
    const tK = [0, 0];
    const hK = [0, 0];
    const fV = (v, k) => {
      if (!pnK[k]) return 1;
      let f = eK[k] > 0 ? Math.min(1, v.edad / eK[k]) : 1;
      if (tK[k] > 0) f *= Math.max(0, 1 - Math.max(0, v.edad - eK[k] - hK[k]) / tK[k]);
      if (sK[k] > 0 && v.edadSuelta >= 0) f *= Math.max(0, 1 - (v.edad - v.edadSuelta) / sK[k]);
      return f;
    };
    let mFil = new Float32Array(128);
    let mDis = new Float32Array(128);
    let mPan = new Float32Array(128);
    let mSyn = new Float32Array(128);
    let mOnd = new Float32Array(128);
    // la matriz: lo que dice cada vaivén en cada muestra (si una ruta lo usa), la rueda, el
    // aftertouch del canal y el azar de cada nota (con su propia semilla, para no correr la del
    // ruido y la del vaivén al azar)
    let mV1 = new Float32Array(128);
    let mV2 = new Float32Array(128);
    let rueda = 0;
    let presionCanal = 0;
    // la rueda de pitch (de −1 a 1) y su rango en semitonos; el rango llega por el RPN 0
    let doblez = 0;
    let rangoDoblez = 2;
    const rpn = [127, 127];
    let semillaN = 33333;
    const azarN = () => {
      semillaN = (semillaN * 1664525 + 1013904223) >>> 0;
      return semillaN / 2147483648 - 1;
    };
    const IDS_M = Array.from({ length: RUTAS }, (_, i) => ['f', 'd', 'k', 'c'].map((x) => `m${i + 1}${x}`));
    const IDS_MAC = Array.from({ length: MACROS }, (_, i) => `mac${i + 1}`);
    // los pasos: el tempo (lo avisa el anfitrión; sin él, 120), en qué paso va, su valor suavizado y
    // lo que dice cada muestra del bloque
    let tempoBpm = 120;
    let pasoFase = 0;
    let pasoVal = 0;
    let mPa = new Float32Array(128);
    const pasos = new Float64Array(16);
    const IDS_PA = Array.from({ length: 16 }, (_, i) => `pa${i + 1}`);
    const DUR_PASOS = [1, 0.5, 0.25, 0.125, 1 / 3, 1 / 6]; // en negras
    const frac = (x) => x - Math.floor(x);
    // EL UNÍSONO de una capa (osciladores y, desde el 2026-11-30, audio): cuántas voces, la razón de
    // afinación y el paso por cada oreja de cada una, repartidas parejas de un lado al otro (la del
    // medio, si la hay, queda al centro y afinada). Devuelve la razón de la más aguda, o 0 si es una.
    const unisono = (cap, g, rUni) => {
      const uN = Math.max(1, Math.min(UNI, Math.round(g.uvo)));
      cap.uN = uN;
      if (uN <= 1) return 0;
      const ab = Math.max(0, g.uaf + rUni) / 2400;
      const es = Math.max(0, Math.min(100, g.uan)) / 100;
      // (lo mismo que la vez anterior: no se recalcula; eran 24 potencias y senos por bloque)
      if (cap.uKN === uN && cap.uKA === ab && cap.uKE === es) return cap.uKR;
      cap.uKN = uN;
      cap.uKA = ab;
      cap.uKE = es;
      for (let u = 0; u < uN; u++) {
        const o = (2 * u) / (uN - 1) - 1;
        cap.uRa[u] = Math.pow(2, o * ab);
        const a = ((o * es + 1) * Math.PI) / 4;
        cap.uGL[u] = Math.cos(a) * Math.SQRT2;
        cap.uGR[u] = Math.sin(a) * Math.SQRT2;
      }
      cap.uS = 1 / Math.sqrt(uN);
      cap.uKR = Math.pow(2, ab);
      return cap.uKR;
    };
    // un filtro de estado variable (12 dB/oct), una oreja: memoria `s` desde `o`; tipo 1 pasa bajos,
    // 2 pasa altos, 3 pasa banda (el mismo del filtro 1)
    const svf = (s, o, x, gg, kk, tipo) => {
      const a1 = 1 / (1 + gg * (gg + kk));
      const a2 = gg * a1;
      const a3 = gg * a2;
      const v3 = x - s[o + 1];
      const v1 = a1 * s[o] + a2 * v3;
      const v2 = s[o + 1] + a2 * s[o] + a3 * v3;
      s[o] = 2 * v1 - s[o];
      s[o + 1] = 2 * v2 - s[o + 1];
      return tipo === 1 ? v2 : tipo === 2 ? x - kk * v1 - v2 : v1;
    };
    // el ruido rosa (filtro de Paul Kellet) y el café, por voz
    const colorear = (v, w, color) => {
      if (color === 1) {
        const b = v.rosa || (v.rosa = new Float64Array(3));
        b[0] = 0.99765 * b[0] + w * 0.099046;
        b[1] = 0.963 * b[1] + w * 0.2965164;
        b[2] = 0.57 * b[2] + w * 1.0526913;
        return (b[0] + b[1] + b[2] + w * 0.1848) * 0.25;
      }
      v.cafe = ((v.cafe || 0) + 0.02 * w) / 1.02;
      return v.cafe * 3.5;
    };
    // mono y ligado: las notas apretadas (la última suena), la voz que suena y los parámetros de la
    // última nota (para volver a la de antes al soltar)
    let pila = [];
    let vozMono = null;
    let ultimoP = null;
    // lo que suena, para la carátula (solo se anota si alguien lo pide)
    let vivoPedido = false;
    const mac = new Float64Array(MACROS);

    // `tajada`: el número de tajada que toca (en una zona de tajadas), o −1. `nota`: con una
    // versión propia de esa nota (`var[nota]`, la que estira el nodo para que el largo no cambie
    // con la altura), esa.
    const prepararCapa = (c0, tajada = -1, nota = -1) => {
      const c = tajada < 0 && c0.var && c0.var[nota] ? { ...c0, ...c0.var[nota] } : c0;
      if (c.osc && typeof c.osc === 'object') {
        const pan = Math.max(-1, Math.min(1, Number(c.pan) || 0));
        const ang = ((pan + 1) * Math.PI) / 4;
        const dibujadas = Math.round(Number(c.osc.forma) || 0) === 4 ? tablasDeFila(c.osc) : null;
        return {
          osc: true,
          forma: Math.max(0, Math.min(4, Math.round(Number(c.osc.forma) || 0))),
          // (la onda dibujada: sus tablas, y la que le toca a la nota —se elige con la altura—;
          // con una fila de ondas, las tablas de cada una, y las dos entre las que va la posición)
          tablas: dibujadas ? dibujadas[0] : null,
          fila: dibujadas && dibujadas.length > 1 ? dibujadas : null,
          tab: null,
          tab2: null,
          mz: 0,
          ancho: Math.max(0.05, Math.min(0.95, (Number(c.osc.ancho) || 50) / 100)),
          // (el ancho elegido; el de cada momento lo puede mover la matriz)
          ancho0: Math.max(0.05, Math.min(0.95, (Number(c.osc.ancho) || 50) / 100)),
          gL: 0.5 * dB(Number(c.gan) || 0) * Math.cos(ang),
          gR: 0.5 * dB(Number(c.gan) || 0) * Math.sin(ang),
          afinar: Number(c.afinar) || 0,
        };
      }
      const mu = muestras.get(c.m);
      if (!mu || !mu.c.length || !mu.c[0].length) return null;
      const largo = mu.c[0].length;
      const s = (x) => Math.max(0, Math.min(largo - 1, Math.round((Number(x) || 0) * mu.fm)));
      const pan = Math.max(-1, Math.min(1, Number(c.pan) || 0));
      const ang = ((pan + 1) * Math.PI) / 4;
      const comun = {
        mu,
        gL: dB(Number(c.gan) || 0) * Math.cos(ang),
        gR: dB(Number(c.gan) || 0) * Math.sin(ang),
        afinar: Number(c.afinar) || 0,
      };
      if (tajada >= 0) {
        const cortes = Array.isArray(c.cortes) ? c.cortes : [];
        if (tajada >= cortes.length) return null;
        const ini = s(cortes[tajada]);
        const finTodo = c.fin === undefined || c.fin === null ? largo - 1 : s(c.fin);
        const fin = tajada + 1 < cortes.length ? Math.min(finTodo, s(cortes[tajada + 1])) : finTodo;
        if (fin - ini < 2) return null;
        return {
          ...comun,
          ini,
          lIni: fin,
          lFin: fin,
          fin,
          loop: false,
          alt: [false, false, false],
          cruce: 1,
          borde: Math.max(1, Math.min(Math.floor((fin - ini) / 2), Math.round(BORDE_S * mu.fm))),
        };
      }
      const fin = c.fin === undefined || c.fin === null ? largo - 1 : s(c.fin);
      const ini = Math.min(s(c.ini), fin);
      let lIni = c.lIni === undefined || c.lIni === null ? ini : Math.max(ini, s(c.lIni));
      let lFin = c.lFin === undefined || c.lFin === null ? fin : Math.min(fin, s(c.lFin));
      if (lFin < lIni) lFin = lIni;
      const loop = !!c.loop && lFin - lIni > 2;
      if (!loop) {
        lIni = Math.min(lIni, fin);
        lFin = Math.min(lFin, fin);
      }
      const alt = Array.isArray(c.alt) ? [c.alt[0] !== false, c.alt[1] !== false, c.alt[2] !== false] : [true, true, true];
      return {
        ...comun,
        ini,
        lIni,
        lFin,
        fin,
        loop,
        alt,
        cruce: Math.max(1, Math.min(Math.floor((lFin - lIni) / 2), Math.round(CRUCE_S * mu.fm))),
        borde: 0,
      };
    };

    // Lo que valía un canal en una posición con decimales (entre dos muestras, en línea recta).
    const leer = (canal, pos) => {
      const i = pos | 0;
      const f = pos - i;
      const a = canal[i];
      const b = i + 1 < canal.length ? canal[i + 1] : a;
      return a + (b - a) * f;
    };
    // Lo que da una cabeza de lectura: con el fundido del loop cerca de su final, y los bordes
    // fundidos de una tajada.
    const cabeza = (c, canal, pos, enLoop) => {
      if (!enLoop && !c.borde) return leer(canal, pos);
      let x = leer(canal, pos);
      if (enLoop && pos >= c.lIni && pos < c.lFin && pos > c.lFin - c.cruce) {
        const a = (pos - (c.lFin - c.cruce)) / c.cruce;
        x = x * (1 - a) + leer(canal, pos - (c.lFin - c.lIni)) * a;
      }
      if (c.borde) {
        const d = Math.min(pos - c.ini, c.fin - pos);
        if (d < c.borde) x *= Math.max(0, d) / c.borde;
      }
      return x;
    };
    const parteDe = (c, pos) => (pos < c.lIni ? 0 : pos < c.lFin ? 1 : 2);
    // Al soltar la tecla, una capa de audio con loop y release salta al release (lFin…fin) sin esperar
    // a que termine la vuelta del loop: las cabezas nuevas parten en lFin y las de antes siguen en el
    // loop mientras se funden (SALTO_S, igual potencia). Sin release (fin = lFin), como antes.
    const saltarAlRelease = (cap) => {
      const c = cap.c;
      if (c.osc || !c.loop) return;
      const n = Math.max(1, Math.round(SALTO_S * fm));
      if (c.fin - c.lFin < Math.round(SALTO_S * c.mu.fm)) return;
      let algo = false;
      cap.sL = -1;
      cap.sR = -1;
      if (cap.viva && cap.pos < c.lFin) { cap.sL = cap.pos; cap.pos = c.lFin; algo = true; }
      if (cap.viva2 && cap.pos2 < c.lFin) { cap.sR = cap.pos2; cap.pos2 = c.lFin; algo = true; }
      if (!cap.sU) cap.sU = new Float64Array(UNI);
      for (let u = 0; u < UNI; u++) {
        cap.sU[u] = -1;
        if (cap.uV[u] && cap.uP[u] < c.lFin) { cap.sU[u] = cap.uP[u]; cap.uP[u] = c.lFin; algo = true; }
      }
      if (algo) cap.sK = cap.sN = n;
    };

    // --- líneas de retardo (las usa el resonador de los modificadores de la capa)
    const MAXL = 8192;
    const lineaS = () => ({ b: new Float32Array(MAXL), i: 0 });
    const leerS = (l, d) => {
      let q = l.i - Math.max(1, Math.min(MAXL - 2, d));
      if (q < 0) q += MAXL;
      const i0 = q | 0;
      const f = q - i0;
      return l.b[i0] * (1 - f) + l.b[(i0 + 1) & (MAXL - 1)] * f;
    };
    const ponerS = (l, x) => {
      l.b[l.i] = x;
      l.i = (l.i + 1) & (MAXL - 1);
    };
    // --- los modificadores de la capa
    const CUERPO_F = [
      [280, 1100, 2700],
      [500, 1500, 3500],
      [180, 650, 2200],
    ];
    const nuevoMod = () => ({ fase: 0, ef: 0, rL: lineaS(), rR: lineaS(), bq: new Float64Array(24), co: new Float64Array(15), clave: '' });
    const coefCuerpo = (m, tipo, tam) => {
      const clave = `${tipo}|${tam}`;
      if (m.clave === clave) return;
      m.clave = clave;
      const F = CUERPO_F[Math.max(0, Math.min(2, tipo))];
      for (let k = 0; k < 3; k++) {
        const f = Math.min(0.45 * fm, F[k] / tam);
        const w = (2 * Math.PI * f) / fm;
        const al = Math.sin(w) / (2 * 4);
        const a0 = 1 + al;
        m.co[5 * k] = al / a0;
        m.co[5 * k + 1] = 0;
        m.co[5 * k + 2] = -al / a0;
        m.co[5 * k + 3] = (-2 * Math.cos(w)) / a0;
        m.co[5 * k + 4] = (1 - al) / a0;
      }
    };
    const cuerpo = (m, x, canal) => {
      let s = 0;
      for (let k = 0; k < 3; k++) {
        const e = canal * 12 + k * 4;
        const c = 5 * k;
        const y = m.co[c] * x + m.co[c + 1] * m.bq[e] + m.co[c + 2] * m.bq[e + 1] - m.co[c + 3] * m.bq[e + 2] - m.co[c + 4] * m.bq[e + 3];
        m.bq[e + 1] = m.bq[e];
        m.bq[e] = x;
        m.bq[e + 3] = m.bq[e + 2];
        m.bq[e + 2] = y;
        s += y;
      }
      return s * 2;
    };

    const zonaDe = (nota) => {
      for (const z of zonas) if (nota >= z.baja && nota <= z.alta) return z;
      return null;
    };

    // UNA ENVOLVENTE DE TRAMOS: niveles L = [inicio, ataque, quiebre, sostenido, final] y tiempos
    // T = [ataque, decaimiento, pendiente, soltado] en muestras. Fases: 0 ataque, 1 decaimiento,
    // 2 pendiente, 3 sostenido, 4 soltado (desde donde esté hasta el nivel final), 5 terminada.
    const envolvente = () => ({ fase: 0, t: 0, nivel: null, desde: 0 });
    // Avanzar `m` muestras de una vez (las envolventes van cada CADA muestras; el volumen se
    // reparte en línea recta entre medio).
    const paso = (e, D, m) => {
      if (e.nivel === null) e.nivel = D.L[0];
      while (m > 0) {
        if (e.fase === 5) return e.nivel;
        if (e.fase === 3) return (e.nivel = D.L[3]);
        const T = Math.max(1, D.T[e.fase === 4 ? 3 : e.fase]);
        const a = e.fase === 4 ? e.desde : D.L[e.fase];
        const b = e.fase === 4 ? D.L[4] : D.L[e.fase + 1];
        const resta = T - e.t;
        if (m < resta) {
          e.t += m;
          e.nivel = a + ((b - a) * e.t) / T;
          return e.nivel;
        }
        m -= resta;
        e.nivel = b;
        e.t = 0;
        e.fase = e.fase === 4 ? 5 : e.fase + 1;
      }
      return e.nivel;
    };
    const soltar = (e) => {
      if (e.fase >= 4) return;
      e.desde = e.nivel === null ? 0 : e.nivel;
      e.fase = 4;
      e.t = 0;
    };

    function notaOnPoli(nota, vel, p) {
      const z = zonaDe(nota);
      if (!z) return;
      const tajadas = !!z.tajadas;
      const golpe = !!z.golpe || tajadas;
      // En batería, la misma nota ahoga a la que sonaba (como un tambor que se vuelve a golpear).
      if (golpe) for (const v of voces) if (v.nota === nota && !v.ahogo) v.ahogo = AHOGO_S * fm;
      const capas = [];
      (z.capas || []).slice(0, 3).forEach((c, k) => {
        const pc = prepararCapa(c, tajadas ? nota - z.baja : -1, nota);
        if (!pc) return;
        capas.push({
          c: pc,
          k: k + 1,
          pos: pc.osc ? 0 : pc.ini,
          pos2: pc.osc ? 0 : pc.ini,
          viva: true,
          viva2: true,
          muerta: false,
          espera: Math.round((Math.max(0, val(p, `c${k + 1}ret`, 0)) / 1000) * fm),
          eV: envolvente(),
          eF: envolvente(),
          eP: envolvente(),
          f: [0, 0, 0, 0],
          fG: 0,
          fK: 1,
          cuenta: 0,
          r: [0, 0, 0],
          m: null,
          lv: 0,
          dlv: 0,
          fin: false,
          // el unísono (solo osciladores): cuántas voces, la fase de cada una (repartidas, para que
          // no partan todas juntas), su razón de afinación y su paso por cada oreja
          uN: 1,
          uF: Float64Array.from({ length: UNI }, (_, u) => (u * 0.6180339887) % 1),
          uRa: new Float64Array(UNI),
          uGL: new Float32Array(UNI),
          uGR: new Float32Array(UNI),
          uS: 1,
          // (en una capa de audio) dónde va cada cabeza del unísono y si sigue sonando
          uP: Float64Array.from({ length: UNI }, () => (pc.osc ? 0 : pc.ini)),
          uV: new Uint8Array(UNI).fill(1),
          // el paneo que le da la matriz a la capa
          mpOn: false,
          mpL: 1,
          mpR: 1,
          // el doblado de la fase (1: nada) y la modulación por la capa anterior (modo y cantidad)
          beE: 1,
          xm: 0,
          xK: 0,
          // el formante (1: nada) y el filtro 2 (su memoria y su corte)
          foF: 1,
          f2s: [0, 0, 0, 0],
          g2G: 0,
        });
      });
      if (!capas.length) return;
      // Sin lugar: se roba la más vieja.
      if (voces.length >= VOCES) {
        let vieja = voces[0];
        for (const v of voces) if (v.orden < vieja.orden) vieja = v;
        vieja.ahogo = vieja.ahogo || AHOGO_S * fm;
        if (voces.length >= VOCES + 8) voces.splice(voces.indexOf(vieja), 1);
      }
      const ve = Math.max(0, Math.min(127, vel));
      voces.push({
        nota,
        raiz: tajadas ? nota : Number(z.raiz) || 60,
        golpe,
        capas,
        vel: ve,
        velX: (ve - 64) / 63,
        tecX: Math.max(-2.5, Math.min(2.5, (nota - 60) / 24)),
        soltada: false,
        soltadaHecha: false,
        edad: 0,
        edadSuelta: -1,
        ahogo: 0,
        ahogoN: 1,
        entra: 0,
        entraN: 1,
        orden: orden++,
        subFase: 0,
        // para la matriz: la tecla de −1 a 1 (Do 4 al centro, cinco octavas a cada lado), el azar de la
        // nota y su aftertouch
        tecM: Math.max(-1, Math.min(1, (nota - 60) / 60)),
        azar: azarN(),
        presion: 0,
        // el portamento: cuántos semitonos le faltan para llegar a la nota, y en cuánto se acerca
        gl: 0,
        glT: 1,
      });
      return voces[voces.length - 1];
    }

    // MONO Y LIGADO (2026-11-30, del Massive): en «Mono» suena una nota a la vez y cada nota nueva
    // vuelve a partir las envolventes; en «Ligado», si la anterior sigue apretada, la voz que suena se
    // va a la nota nueva sin volver a partir. Con «Portamento», la altura se desliza desde la nota de
    // antes. Al soltar, vuelve a la última nota que siga apretada.
    function notaOn(nota, vel, p) {
      // (los pasos parten de nuevo cuando empieza una nota y no sonaba ninguna)
      if (voces.every((v) => v.soltada || v.ahogo)) pasoFase = 0;
      const modo = Math.round(val(p, 'mono', 0));
      if (modo <= 0) {
        pila = [];
        vozMono = null;
        notaOnPoli(nota, vel, p);
        return;
      }
      ultimoP = p;
      pila = pila.filter((x) => x.nota !== nota);
      pila.push({ nota, vel });
      const porta = Math.max(0, val(p, 'porta', 0));
      const glT = Math.max(1, ((porta / 1000) * fm) / 3);
      const vm = vozMono && voces.includes(vozMono) && !vozMono.ahogo ? vozMono : null;
      const lig = Math.round(val(p, 'liga', 0));
      if (modo === 2 && vm && !vm.soltada && !vm.golpe && (lig === 2 || zonaDe(nota) === zonaDe(vm.nota))) {
        vm.gl = porta > 0 ? vm.gl + vm.nota - nota : 0;
        vm.glT = glT;
        vm.nota = nota;
        vm.tecM = Math.max(-1, Math.min(1, (nota - 60) / 60));
        return;
      }
      const desdeNota = vm ? vm.nota + vm.gl : null;
      // (2026-12-30, JP: «al tocar una flauta y cambiar de nota no se cruzan así») ligada a una nota de
      // otra zona, con «Funde»: la voz nueva no vuelve a atacar; parte en el loop de su muestra, entra en
      // «Fundido del ligado»
      // mientras la de antes se apaga en lo mismo, y sigue con el vibrato donde iba.
      const ligar = modo === 2 && vm && !vm.soltada && !vm.golpe && lig === 1;
      const ligaS = Math.max(0.005, val(p, 'ligaT', 40) / 1000);
      if (vm) vm.ahogo = vm.ahogo || (ligar ? ligaS : AHOGO_S) * fm;
      const nueva = notaOnPoli(nota, vel, p);
      if (!nueva) return;
      if (ligar) {
        nueva.entra = ligaS * fm;
        nueva.entraN = 0;
        nueva.edad = vm.edad;
        for (const cap of nueva.capas) {
          const c = cap.c;
          if (c.osc || !c.loop) continue;
          cap.pos = cap.pos2 = c.lIni;
          cap.uP.fill(c.lIni);
        }
      }
      nueva.gl = desdeNota !== null && porta > 0 ? desdeNota - nota : 0;
      nueva.glT = glT;
      vozMono = nueva;
    }

    function notaOff(nota) {
      if (pila.length || vozMono) {
        const antes = pila.length;
        pila = pila.filter((x) => x.nota !== nota);
        if (vozMono && voces.includes(vozMono) && vozMono.nota === nota && !vozMono.soltada) {
          if (pila.length && ultimoP) {
            const x = pila[pila.length - 1];
            notaOn(x.nota, x.vel, ultimoP);
            return;
          }
          if (!vozMono.golpe) vozMono.soltada = true;
          return;
        }
        if (antes !== pila.length) return;
      }
      for (const v of voces) if (v.nota === nota && !v.golpe && !v.soltada) v.soltada = true;
    }

    function callar() {
      for (const v of voces) v.ahogo = v.ahogo || AHOGO_S * fm;
      if (fx) fx.callar();
    }

    // Un vaivén en su fase (0…1): de −1 a 1.
    const forma = (k, ph, l) => {
      if (k === 0) return Math.sin(2 * Math.PI * ph);
      if (k === 1) return 1 - 4 * Math.abs(ph - 0.5);
      if (k === 2) return ph < 0.5 ? 1 : -1;
      if (k === 3) return 2 * ph - 1;
      return l.azar;
    };

    // Lo de cada capa (1, 2, 3) que dicen los parámetros, leído una vez por bloque. Los nombres
    // (`c1vat`…) se arman una sola vez: armarlos en cada bloque costaba más que el sonido.
    const CLAVES = ['osy', 'ose', 'opo', 'ope', 'uvo', 'uaf', 'uan', 'zcu', 'zmo', 'ztr', 'obe', 'xmo', 'xmi', 'ofo', 'f2t', 'f2m', 'f2c', 'f2r', 'f2i', 'f2b', 'mhm', 'mhi', 'mhz', 'mrm', 'mrf', 'mrz', 'mcm', 'mct', 'mcy', 'niv', 'afi', 'vat', 'val', 'vdt', 'vbp', 'vst', 'vsl', 'vrt', 'vvs', 'vvt', 'vkt', 'ft', 'fc', 'fr', 'fi', 'fl0', 'fat', 'fal', 'fdt', 'fbp', 'fst', 'fsl', 'frt', 'frl', 'fvi', 'fvt', 'fkc', 'fkt', 'pi', 'pl0', 'pat', 'pal', 'pdt', 'prt', 'prl', 'pvi', 'pvt'];
    for (const pre of ['vvp', 'vkp', 'fvp', 'fkp']) for (const L of 'ADSR') CLAVES.push(pre + L);
    const DEFECTO = {};
    for (const q of PARAMS) if (q.id.startsWith('c1')) DEFECTO[q.id.slice(2)] = q.defecto;
    const IDS = [1, 2, 3].map((k) => CLAVES.map((c) => [c, `c${k}${c}`]));
    // (los tres objetos se reusan en cada bloque: crearlos cada vez le daba trabajo a la basura)
    const LEIDAS = [{}, {}, {}];
    // Si quien llama numera sus cambios (`p._v`, el procesador lo hace), lo de una capa no se vuelve a
    // leer mientras no cambie nada.
    const VERSION = [NaN, NaN, NaN];
    const leerCapa = (p, k) => {
      const o = LEIDAS[k - 1];
      if (p._v !== undefined && VERSION[k - 1] === p._v && o.firma !== undefined) return o;
      VERSION[k - 1] = p._v;
      for (const [c, id] of IDS[k - 1]) o[c] = p[id] === undefined ? DEFECTO[c] : p[id];
      o.firma = firmaDe(o);
      o.ganBase = dB(o.niv);
      o.ftipo = Math.round(o.ft);
      o.fK = 1 / (0.5 * Math.pow(40, Math.max(0, Math.min(100, o.fr)) / 100));
      o.f2tipo = Math.round(o.f2t);
      o.f2K = 1 / (0.5 * Math.pow(40, Math.max(0, Math.min(100, o.f2r)) / 100));
      return o;
    };

    // Las tres envolventes de una capa de una voz, con lo que les hacen la intensidad y la tecla y
    // los tiempos generales. Se arman una vez por bloque, sobre el mismo objeto (`cap.d`). Lo que la
    // intensidad y la tecla les hacen a los tiempos (16 potencias) solo se recalcula si cambian sus
    // ajustes (`firma`).
    const ms = (x) => Math.max(1, (x / 1000) * fm);
    const firmaDe = (g) => {
      let f = g.vvt + g.vkt * 101 + g.fvt * 10201 + g.fkt * 1030301 + g.pvt * 104060401;
      let b = 1;
      for (const pre of ['vvp', 'vkp', 'fvp', 'fkp']) for (const L of 'ADSR') {
        f += Math.round(g[pre + L]) * b * 1e-6;
        b *= 3;
      }
      return f;
    };
    const describir = (v, cap, g, g3) => {
      let d = cap.d;
      if (!d) {
        d = cap.d = {
          vol: { T: [1, 1, 1, 1], L: [0, 0, 0, 0, 0] },
          fil: { T: [1, 1, 1, 1], L: [0, 0, 0, 0, 0], int: 0 },
          alt: { T: [1, 1, 1, 1], L: [0, 0, 0, 0, 0], int: 0 },
          tv: [1, 1, 1, 1],
          tf: [1, 1, 1, 1],
          pt: 1,
          firma: NaN,
          hayMod: false,
          f2t: 0,
          f2b: 0,
          f2ser: true,
        };
      }
      if (d.firma !== g.firma) {
        d.firma = g.firma;
        for (let w = 0; w < 4; w++) {
          const L = 'ADSR'[w];
          d.tv[w] = porTiempo(g['vvp' + L], g.vvt / 100, v.velX) * porTiempo(g['vkp' + L], g.vkt / 100, v.tecX);
          d.tf[w] = porTiempo(g['fvp' + L], g.fvt / 100, v.velX) * porTiempo(g['fkp' + L], g.fkt / 100, v.tecX);
        }
        d.pt = Math.pow(2, (g.pvt / 100) * v.velX * 3);
      }
      const [fa, fd, fr] = g3;
      const V = d.vol;
      V.T[0] = ms(g.vat) * fa * d.tv[0];
      V.T[1] = ms(g.vdt) * fd * d.tv[1];
      V.T[2] = ms(g.vst) * fd * d.tv[2];
      V.T[3] = ms(g.vrt) * fr * d.tv[3];
      V.L[1] = g.val / 100;
      V.L[2] = g.vbp / 100;
      // un golpe con oscilador cae a cero (si no, sonaría para siempre)
      V.L[3] = v.golpe && cap.c.osc ? 0 : g.vsl / 100;
      d.g = g;
      // (lo que se mira en cada muestra, a mano en `d`: leerlo de `g`, que tiene un centenar de
      // nombres, era lo más lento del ciclo)
      d.hayMod = g.mhm > 0 || g.mrm > 0 || g.mcm > 0;
      d.f2t = g.f2tipo;
      d.f2b = Math.max(0, Math.min(1, g.f2b / 100));
      d.f2ser = g.f2m < 0.5;
      const F = d.fil;
      F.T[0] = ms(g.fat) * fa * d.tf[0];
      F.T[1] = ms(g.fdt) * fd * d.tf[1];
      F.T[2] = ms(g.fst) * fd * d.tf[2];
      F.T[3] = ms(g.frt) * fr * d.tf[3];
      F.L[0] = g.fl0 / 100;
      F.L[1] = g.fal / 100;
      F.L[2] = g.fbp / 100;
      F.L[3] = g.fsl / 100;
      F.L[4] = g.frl / 100;
      F.int = g.fi * (1 + (g.fvi / 100) * v.velX);
      const A = d.alt;
      A.T[0] = ms(g.pat) * fa * d.pt;
      A.T[1] = ms(g.pdt) * fd * d.pt;
      A.T[2] = 1;
      A.T[3] = ms(g.prt) * fr * d.pt;
      A.L[0] = g.pl0 / 100;
      A.L[1] = g.pal / 100;
      A.L[4] = g.prl / 100;
      A.int = g.pi * (1 + (g.pvi / 100) * v.velX);
      const sens = Math.max(0, Math.min(1, g.vvs / 100));
      d.gan = g.ganBase * (1 - sens + (sens * v.vel) / 127);
      d.afi = g.afi;
      d.ftipo = g.ftipo;
      d.corte = g.fkc ? g.fc * Math.pow(2, ((g.fkc / 100) * (v.nota - 60)) / 12) : g.fc;
      d.fK = g.fK;
      return d;
    };

    // Llenar `sL`, `sR` entre `desde` y `hasta`. Quien llama los deja en cero: Wirwir suma sus
    // voces y después les pasa la distorsión ahí mismo.
    const S = [null, null, null, null];
    const DS = [];
    function procesar(sL, sR, desde, hasta, p) {
      const n = hasta - desde;
      if (n <= 0) return;
      if (mVol.length < n) {
        mVol = new Float32Array(n);
        mVk = [new Float32Array(n), new Float32Array(n)];
        mFil = new Float32Array(n);
        mDis = new Float32Array(n);
        mPan = new Float32Array(n);
        mSyn = new Float32Array(n);
        mOnd = new Float32Array(n);
        mV1 = new Float32Array(n);
        mV2 = new Float32Array(n);
        mPa = new Float32Array(n);
      }
      const vol = dB(val(p, 'vol', 0));
      const afinar = val(p, 'afinar', 0);
      const doblezSt = doblez * rangoDoblez;
      const g3 = [Math.pow(2, val(p, 'gat', 0) / 12.5), Math.pow(2, val(p, 'gdt', 0) / 12.5), Math.pow(2, val(p, 'grt', 0) / 12.5)];
      const ruido = Math.pow(Math.max(0, val(p, 'ruido', 0)) / 100, 2) * 0.5;
      const desaf = Math.max(0, val(p, 'desaf', 0));
      const sub = (Math.max(0, val(p, 'sub', 0)) / 100) * 0.6;
      const subOct = Math.round(val(p, 'subOct', 0)) === 1 ? 2 : 1;
      const subCuadrada = Math.round(val(p, 'subForma', 0)) === 1;

      // --- la matriz: las rutas que suenan (con fuente y cantidad), leídas una vez por bloque
      const rutas = [];
      const lfoUsado = [false, false];
      let pasosUsado = false;
      for (const [iF, iD, iK, iC] of IDS_M) {
        const f = Math.round(val(p, iF, 0));
        const cant = val(p, iC, 0) / 100;
        const de = Math.round(val(p, iD, 0));
        if (f <= 0 || f >= FUENTES_M.length || !cant || de < 0 || de >= DESTINOS_M.length) continue;
        rutas.push({ f, d: de, k: Math.round(val(p, iK, 0)), c: cant });
        if (f === 1) lfoUsado[0] = true;
        if (f === 2) lfoUsado[1] = true;
        if (f === 15) pasosUsado = true;
      }
      const hayRutas = rutas.length > 0;
      if (hayRutas) for (let k = 0; k < MACROS; k++) mac[k] = Math.max(0, Math.min(100, val(p, IDS_MAC[k], 0))) / 100;
      // la velocidad de los vaivenes: la mueven el otro vaivén, la rueda y el aftertouch del canal,
      // con lo que valen al comenzar el bloque (hasta tres octavas más rápido o más lento)
      const porRitmo = [1, 1];
      for (const ru of rutas) {
        if (ru.d !== 9 && ru.d !== 10) continue;
        const x = ru.f === 1 || ru.f === 2 ? forma(Math.round(val(p, `l${ru.f}f`, 0)), lfo[ru.f - 1].fase, lfo[ru.f - 1]) : ru.f === 9 ? rueda : ru.f === 10 ? presionCanal : ru.f === 15 ? pasoVal : ru.f >= 11 ? mac[ru.f - 11] : null;
        if (x !== null) porRitmo[ru.d - 9] *= Math.pow(2, ru.c * x * 3);
      }

      // --- los vaivenes: la altura vale para todo el bloque; lo demás, muestra por muestra
      let altSt = 0;
      mVol.fill(1, 0, n);
      mFil.fill(0, 0, n);
      mDis.fill(0, 0, n);
      mPan.fill(0, 0, n);
      mSyn.fill(0, 0, n);
      mOnd.fill(0, 0, n);
      let hayPan = false;
      for (let k = 0; k < 2; k++) {
        const pre = `l${k + 1}`;
        pnK[k] = false;
        volK[k] = false;
        altK[k] = 0;
        const prof = Math.max(0, Math.min(100, val(p, `${pre}p`, 0))) / 100;
        const l = lfo[k];
        const ritmo = (Math.max(0, val(p, `${pre}v`, 2)) * porRitmo[k]) / fm;
        if (prof <= 0 && !lfoUsado[k]) {
          l.fase = (l.fase + ritmo * n) % 1;
          continue;
        }
        const fo = Math.round(val(p, `${pre}f`, 0));
        const de = Math.round(val(p, `${pre}d`, 0));
        eK[k] = (Math.max(0, val(p, `${pre}e`, 0)) / 1000) * fm;
        sK[k] = (Math.max(0, val(p, `${pre}s`, 0)) / 1000) * fm;
        tK[k] = (Math.max(0, val(p, `${pre}t`, 0)) / 1000) * fm;
        hK[k] = (Math.max(0, val(p, `${pre}h`, 0)) / 1000) * fm;
        const pn = (de === 0 || de === 1) && (eK[k] > 0 || sK[k] > 0 || tK[k] > 0);
        pnK[k] = pn;
        volK[k] = pn && de === 1;
        if (de === 0) {
          const a = forma(fo, l.fase, l) * 12 * prof * prof;
          if (pn) altK[k] = a;
          else altSt += a;
        }
        if (de === 4 && prof > 0) hayPan = true;
        const mV = lfoUsado[k] ? (k === 0 ? mV1 : mV2) : null;
        for (let i = 0; i < n; i++) {
          const x = forma(fo, l.fase, l);
          if (mV) mV[i] = x;
          if (de === 1) {
            if (pn) mVk[k][i] = (prof * (1 - x)) / 2;
            else mVol[i] *= 1 - (prof * (1 - x)) / 2;
          }
          else if (de === 2) mFil[i] += x * prof * 4;
          else if (de === 3) mDis[i] += x * prof * 24;
          else if (de === 4) mPan[i] += x * prof;
          else if (de === 5) mSyn[i] += x * prof * 8;
          else if (de === 6) mOnd[i] += x * prof;
          l.fase += ritmo;
          if (l.fase >= 1) {
            l.fase -= 1;
            l.azar = azar();
          }
        }
      }

      // --- los pasos: dieciséis valores al tempo (con suavizado), si una ruta los usa
      if (pasosUsado) {
        const dur = DUR_PASOS[Math.max(0, Math.min(DUR_PASOS.length - 1, Math.round(val(p, 'pav', 2))))];
        const largo = Math.max(1, Math.min(16, Math.round(val(p, 'pal', 16))));
        const porMuestra = tempoBpm / 60 / dur / fm;
        const suav = Math.max(0, Math.min(100, val(p, 'pas', 0))) / 100;
        const coef = suav > 0 ? Math.exp(-1 / ((suav * fm * 60 * dur) / tempoBpm / 2)) : 0;
        for (let k = 0; k < 16; k++) pasos[k] = Math.max(0, Math.min(100, val(p, IDS_PA[k], 0))) / 100;
        if (pasoFase >= largo) pasoFase = pasoFase % largo;
        for (let i = 0; i < n; i++) {
          const meta = pasos[Math.floor(pasoFase)];
          pasoVal = coef ? meta + (pasoVal - meta) * coef : meta;
          mPa[i] = pasoVal;
          pasoFase += porMuestra;
          if (pasoFase >= largo) pasoFase -= largo;
        }
      }

      S[1] = leerCapa(p, 1);
      S[2] = leerCapa(p, 2);
      S[3] = leerCapa(p, 3);
      const ruidoColor = Math.round(val(p, 'ruidoColor', 0));
      const dA = Math.pow(2, -desaf / 2400);
      const dB2 = Math.pow(2, desaf / 2400);
      for (let kv = voces.length - 1; kv >= 0; kv--) {
        const v = voces[kv];
        if (v.soltada && !v.golpe && !v.soltadaHecha) {
          v.soltadaHecha = true;
          v.edadSuelta = v.edad;
          for (const cap of v.capas) {
            soltar(cap.eV);
            soltar(cap.eF);
            soltar(cap.eP);
            saltarAlRelease(cap);
          }
        }
        const f0 = fV(v, 0);
        const f1 = fV(v, 1);
        const altVoz = altK[0] * f0 + altK[1] * f1;
        v.edad += n;
        const ds = DS;
        for (let q = 0; q < v.capas.length; q++) ds[q] = describir(v, v.capas[q], S[v.capas[q].k], g3);
        if (v.gl) {
          v.gl *= Math.exp(-n / v.glT);
          if (Math.abs(v.gl) < 0.001) v.gl = 0;
        }
        const subPaso = (440 * Math.pow(2, (v.nota - 69 - 12 * subOct + afinar + altSt + altVoz) / 12)) / fm;
        // (el ruido y el sub entran por la primera capa viva: pasan por su filtro y su envolvente)
        const primera = v.capas.findIndex((x) => !x.muerta);
        let terminada = false;
        for (let j = 0; j < n; j++) {
          const i = desde + j;
          let ah = 1;
          if (v.ahogo) {
            v.ahogoN -= 1 / Math.max(1, v.ahogo);
            if (v.ahogoN <= 0) {
              terminada = true;
              break;
            }
            ah = v.ahogoN;
          }
          if (v.entra) {
            v.entraN += 1 / v.entra;
            if (v.entraN >= 1) {
              v.entraN = 1;
              v.entra = 0;
            }
            ah *= v.entraN;
          }
          let oL = 0;
          let oR = 0;
          let vivas = 0;
          // lo que sonó en la capa anterior, para el anillo y la FM de la que sigue
          let anL = 0;
          let anR = 0;
          for (let q = 0; q < v.capas.length; q++) {
            const cap = v.capas[q];
            const mL = anL;
            const mR = anR;
            anL = 0;
            anR = 0;
            if (cap.muerta) continue;
            vivas++;
            if (cap.espera > 0) {
              cap.espera--;
              continue;
            }
            const d = ds[q];
            const c = cap.c;
            if (cap.cuenta-- <= 0) {
              cap.cuenta = CADA - 1;
              // las envolventes, de a CADA muestras; el volumen llega a lo nuevo en línea recta
              const meta = paso(cap.eV, d.vol, CADA);
              const lf = paso(cap.eF, d.fil, CADA);
              const lp = paso(cap.eP, d.alt, CADA);
              // la matriz: lo que le suman a esta capa las rutas que le tocan
              let rAlt = 0;
              let rGan = 1;
              let rPan = 0;
              let rCor = 0;
              let rRes = 0;
              let rSyn = 0;
              let rPos = 0;
              let rUni = 0;
              let rAnc = 0;
              let rMo = 0;
              let rTr = 0;
              let rXm = 0;
              let rBe = 0;
              let rC2 = 0;
              let rFo = 0;
              if (hayRutas) {
                for (let w = 0; w < rutas.length; w++) {
                  const ru = rutas[w];
                  if (ru.d === 9 || ru.d === 10 || (ru.k && ru.k !== cap.k)) continue;
                  const f = ru.f;
                  const x = f === 1 ? mV1[j] : f === 2 ? mV2[j] : f === 3 ? meta : f === 4 ? lf : f === 5 ? lp : f === 6 ? v.vel / 127 : f === 7 ? v.tecM : f === 8 ? v.azar : f === 9 ? rueda : f === 10 ? Math.max(presionCanal, v.presion) : f === 15 ? mPa[j] : mac[f - 11];
                  const a = ru.c * x;
                  if (ru.d === 0) rAlt += a * 12;
                  else if (ru.d === 1) rGan += a;
                  else if (ru.d === 2) rPan += a;
                  else if (ru.d === 3) rCor += a * 6;
                  else if (ru.d === 4) rRes += a * 100;
                  else if (ru.d === 5) rSyn += a * 8;
                  else if (ru.d === 6) rPos += a;
                  else if (ru.d === 7) rUni += a * 100;
                  else if (ru.d === 8) rAnc += a * 0.45;
                  else if (ru.d === 11) rMo += a;
                  else if (ru.d === 12) rTr += a;
                  else if (ru.d === 13) rXm += a;
                  else if (ru.d === 14) rBe += a;
                  else if (ru.d === 15) rC2 += a * 6;
                  else rFo += a;
                }
              }
              if (rPan !== 0) {
                const a = ((Math.max(-1, Math.min(1, rPan)) + 1) * Math.PI) / 4;
                cap.mpL = Math.cos(a) * Math.SQRT2;
                cap.mpR = Math.sin(a) * Math.SQRT2;
                cap.mpOn = true;
              } else cap.mpOn = false;
              cap.dlv = ((hayRutas ? meta * Math.max(0, rGan) : meta) - cap.lv) / CADA;
              cap.xm = Math.round(d.g.xmo);
              cap.xK = Math.max(0, Math.min(1, d.g.xmi / 100 + rXm));
              // la envolvente de volumen llegó al final (o a un sostenido en cero): la capa calla
              // cuando el volumen termina de llegar
              if (cap.eV.fase === 5 || (cap.eV.fase === 3 && d.vol.L[3] <= 0)) cap.fin = true;
              else if (cap.fin) cap.fin = false;
              // la altura: la de la nota, la afinación, el vaivén y la envolvente de altura
              const st = afinar + altSt + altVoz + d.afi + d.alt.int * lp + rAlt + v.gl + doblezSt;
              if (c.osc) {
                // (la misma altura que el bloque anterior: no se vuelve a sacar la potencia)
                const sa = v.nota - 69 + c.afinar + st;
                if (cap.fKey !== sa) {
                  cap.fKey = sa;
                  cap.fVal = (440 * Math.pow(2, sa / 12)) / fm;
                }
                const f = cap.fVal;
                cap.r[0] = cap.r[1] = cap.r[2] = f;
                if (rAnc !== 0 || c.ancho !== c.ancho0) c.ancho = Math.max(0.05, Math.min(0.95, c.ancho0 + rAnc));
                const be = Math.max(-1, Math.min(1, d.g.obe / 100 + rBe));
                cap.beE = be ? Math.pow(4, -be) : 1;
                // el formante: el ciclo se toca hasta 8 veces más rápido y el resto queda en silencio
                const fo = Math.max(0, Math.min(1, d.g.ofo / 100 + rFo));
                cap.foF = fo ? Math.pow(2, fo * 3) : 1;
                cap.fN = f * fm;
                // el sync: cuántas veces más rápido va por dentro (con su vaivén y la envolvente de altura)
                const sy = Math.max(1, Math.min(16, d.g.osy + d.g.ose * lp + mSyn[j] + rSyn));
                cap.sy = sy > 1.0005 ? sy : 1;
                // el unísono (ver `unisono`): lo más agudo que suena, para elegir la tabla
                const ua = unisono(cap, d.g, rUni);
                const alto = ua > 0 ? ua : dB2;
                if (c.fila) {
                  // la fila de ondas: entre cuáles dos va la posición (su perilla, la envolvente
                  // de altura y el vaivén) y cuánto hay de la segunda
                  const W = c.fila.length - 1;
                  const po = Math.max(0, Math.min(1, d.g.opo / 100 + (d.g.ope / 100) * lp + mOnd[j] + rPos)) * W;
                  const i0 = Math.min(W - 1, Math.floor(po));
                  c.tab = tablaPara(c.fila[i0], f * alto * cap.sy * cap.foF);
                  c.tab2 = tablaPara(c.fila[i0 + 1], f * alto * cap.sy * cap.foF);
                  c.mz = po - i0;
                  cap.vPo = W > 0 ? po / W : 0;
                } else if (c.tablas) c.tab = tablaPara(c.tablas, f * alto * cap.sy * cap.foF);
                cap.syJ = cap.sy > 1 ? cruda(c, 0) - cruda(c, cap.sy - Math.floor(cap.sy)) : 0;
                // sin doblado, formante ni sync, el oscilador es la forma tal cual (se llama directo)
                cap.simple = (cap.beE === 1 || !cap.beE) && !(cap.foF > 1) && !(cap.sy > 1);
              } else {
                const base = c.mu.fm / fm;
                const conNota = Math.pow(2, (v.nota - v.raiz + c.afinar + st) / 12);
                const sinNota = Math.pow(2, (c.afinar + st) / 12);
                for (let w = 0; w < 3; w++) cap.r[w] = base * (c.alt[w] ? conNota : sinNota);
                cap.fN = 440 * Math.pow(2, (v.nota - 69 + c.afinar + st) / 12);
                unisono(cap, d.g, rUni);
              }
              if (d.g.f2tipo > 0) {
                const f2 = Math.min(0.45 * fm, Math.max(20, d.g.f2c * Math.pow(2, d.g.f2i * lf + rC2)));
                cap.g2G = Math.tan((Math.PI * f2) / fm);
              }
              if (d.ftipo === 4) {
                // el filtro Morph: el cubo, dónde va en él y cuánto se corre (el corte, con todo lo
                // que lo mueve, contra los 2000 Hz en que el cubo está como se dibujó)
                const sh = (d.corte * Math.pow(2, d.fil.int * lf + mFil[j] + rCor)) / Z.REF;
                const qm = Math.pow(2, (Math.max(0, Math.min(100, d.g.fr + rRes)) - 10) / 45);
                const mo = Math.max(0, Math.min(1, d.g.zmo / 100 + rMo));
                const tr = Math.max(0, Math.min(1, d.g.ztr / 100 + rTr));
                Z.coefs(cap.z || (cap.z = Z.nuevo()), Math.round(d.g.zcu), mo, tr, sh, qm, fm);
              } else if (d.ftipo > 0) {
                const f = Math.min(0.45 * fm, Math.max(20, d.corte * Math.pow(2, d.fil.int * lf + mFil[j] + rCor)));
                cap.fG = Math.tan((Math.PI * f) / fm);
                cap.fK = rRes !== 0 ? 1 / (0.5 * Math.pow(40, Math.max(0, Math.min(100, d.g.fr + rRes)) / 100)) : d.fK;
              }
              // en vivo: cómo está el filtro de esta capa ahora, con todo lo que lo mueve
              if (vivoPedido) {
                cap.vFc = d.corte * Math.pow(2, d.fil.int * lf + mFil[j] + rCor);
                cap.vFr = d.g.fr + rRes;
                cap.vMo = Math.max(0, Math.min(1, d.g.zmo / 100 + rMo));
                cap.vTr = Math.max(0, Math.min(1, d.g.ztr / 100 + rTr));
                cap.vF2 = d.g.f2c * Math.pow(2, d.g.f2i * lf + rC2);
              }
            }
            let xL = 0;
            let xR = 0;
            // la FM por la capa anterior corre la fase del oscilador
            const fmF = cap.xm === 2 && cap.xK ? cap.xK * (mL + mR) * 1.5 : 0;
            if (c.osc && cap.uN > 1) {
              // el unísono: varias voces del mismo oscilador, cada una con su afinación y su lado
              const directo = cap.simple && !fmF;
              for (let u = 0; u < cap.uN; u++) {
                const pu = cap.r[0] * cap.uRa[u];
                const x = (directo ? onda(c, cap.uF[u], pu) : oscilar(cap, fmF ? frac(cap.uF[u] + fmF) : cap.uF[u], pu)) * cap.uS;
                xL += x * cap.uGL[u];
                xR += x * cap.uGR[u];
                cap.uF[u] += pu;
                if (cap.uF[u] >= 1) cap.uF[u] -= 1;
              }
              xL *= c.gL;
              xR *= c.gR;
            } else if (c.osc) {
              const pa = cap.r[0] * dA;
              const pb = cap.r[0] * dB2;
              if (cap.simple && !fmF) {
                xL = onda(c, cap.pos, pa) * c.gL;
                xR = onda(c, cap.pos2, pb) * c.gR;
              } else {
                xL = oscilar(cap, fmF ? frac(cap.pos + fmF) : cap.pos, pa) * c.gL;
                xR = oscilar(cap, fmF ? frac(cap.pos2 + fmF) : cap.pos2, pb) * c.gR;
              }
              cap.pos += pa;
              if (cap.pos >= 1) cap.pos -= 1;
              cap.pos2 += pb;
              if (cap.pos2 >= 1) cap.pos2 -= 1;
            } else if (cap.uN > 1) {
              // el unísono en una capa de audio: varias cabezas, cada una con su afinación y su lado
              // (cada una lee las dos orejas juntas)
              const enLoop = c.loop && !v.golpe && !v.soltada;
              const L = c.mu.c[0];
              const R = c.mu.c[1] || L;
              let cabezas = 0;
              const sa = cap.sK > 0 ? cap.sK / cap.sN : 0;
              const sgo = Math.sin(1.5707963267948966 * sa);
              const sgn = Math.cos(1.5707963267948966 * sa);
              for (let u = 0; u < cap.uN; u++) {
                if (!cap.uV[u]) continue;
                let ps = cap.uP[u];
                let x = (R === L ? cabeza(c, L, ps, enLoop) : 0.5 * (cabeza(c, L, ps, enLoop) + cabeza(c, R, ps, enLoop))) * cap.uS;
                if (sa && cap.sU[u] >= 0) {
                  let po = cap.sU[u];
                  const xo = (R === L ? cabeza(c, L, po, true) : 0.5 * (cabeza(c, L, po, true) + cabeza(c, R, po, true))) * cap.uS;
                  x = x * sgn + xo * sgo;
                  po += cap.r[parteDe(c, po)] * cap.uRa[u];
                  if (po >= c.lFin) po -= c.lFin - c.lIni;
                  cap.sU[u] = po;
                }
                xL += x * cap.uGL[u];
                xR += x * cap.uGR[u];
                ps += cap.r[parteDe(c, ps)] * cap.uRa[u];
                if (enLoop && ps >= c.lFin) ps -= c.lFin - c.lIni;
                if (ps >= c.fin) cap.uV[u] = 0;
                cap.uP[u] = ps;
                cabezas++;
              }
              if (sa) cap.sK--;
              xL *= c.gL;
              xR *= c.gR;
              if (!cabezas) cap.muerta = true;
            } else {
              const enLoop = c.loop && !v.golpe && !v.soltada;
              const L = c.mu.c[0];
              const R = c.mu.c[1] || L;
              if (cap.viva) {
                xL = cabeza(c, L, cap.pos, enLoop) * c.gL;
                cap.pos += cap.r[parteDe(c, cap.pos)] * dA;
                if (enLoop && cap.pos >= c.lFin) cap.pos -= c.lFin - c.lIni;
                if (cap.pos >= c.fin) cap.viva = false;
              }
              if (cap.viva2) {
                xR = cabeza(c, R, cap.pos2, enLoop) * c.gR;
                cap.pos2 += cap.r[parteDe(c, cap.pos2)] * dB2;
                if (enLoop && cap.pos2 >= c.lFin) cap.pos2 -= c.lFin - c.lIni;
                if (cap.pos2 >= c.fin) cap.viva2 = false;
              }
              if (cap.sK > 0) {
                const sa = cap.sK / cap.sN;
                const sgo = Math.sin(1.5707963267948966 * sa);
                const sgn = Math.cos(1.5707963267948966 * sa);
                if (cap.sL >= 0) {
                  xL = xL * sgn + cabeza(c, L, cap.sL, true) * c.gL * sgo;
                  cap.sL += cap.r[parteDe(c, cap.sL)] * dA;
                  if (cap.sL >= c.lFin) cap.sL -= c.lFin - c.lIni;
                }
                if (cap.sR >= 0) {
                  xR = xR * sgn + cabeza(c, R, cap.sR, true) * c.gR * sgo;
                  cap.sR += cap.r[parteDe(c, cap.sR)] * dB2;
                  if (cap.sR >= c.lFin) cap.sR -= c.lFin - c.lIni;
                }
                cap.sK--;
              }
              if (!cap.viva && !cap.viva2) cap.muerta = true;
            }
            // el anillo: la capa por la anterior
            if (cap.xm === 1 && cap.xK) {
              const k = cap.xK;
              xL *= 1 - k + k * mL * 2;
              xR *= 1 - k + k * mR * 2;
            }
            if (q === primera) {
              if (ruido > 0) {
                let r = azar();
                if (ruidoColor) r = colorear(v, r, ruidoColor);
                r *= ruido;
                xL += r;
                xR += r;
              }
              if (sub > 0) {
                const s = (subCuadrada ? (v.subFase < 0.5 ? 0.7 : -0.7) : Math.sin(2 * Math.PI * v.subFase)) * sub;
                xL += s;
                xR += s;
                v.subFase += subPaso;
                if (v.subFase >= 1) v.subFase -= 1;
              }
            }
            // los modificadores de la capa
            if (d.hayMod) {
              const g = d.g;
              const m = cap.m || (cap.m = nuevoMod());
              const fN = cap.fN || 440;
              if (g.mhm > 0) {
                const x = 0.5 * (xL + xR);
                m.ef = 0.995 * m.ef + 0.005 * Math.abs(x);
                m.fase += (fN * g.mhz) / fm;
                if (m.fase >= 1) m.fase -= Math.floor(m.fase);
                const y = Math.sin(2 * Math.PI * m.fase + (g.mhi / 100) * 4 * x) * m.ef * 2;
                const k = g.mhm / 100;
                xL = xL * (1 - k) + y * k;
                xR = xR * (1 - k) + y * k;
              }
              if (g.mrm > 0) {
                const dl = fm / Math.max(20, fN * g.mrz);
                const fb = g.mrf / 100;
                const yL = xL + fb * leerS(m.rL, dl);
                const yR = xR + fb * leerS(m.rR, dl);
                ponerS(m.rL, yL);
                ponerS(m.rR, yR);
                const k = g.mrm / 100;
                xL = xL * (1 - k) + yL * k * (1 - fb);
                xR = xR * (1 - k) + yR * k * (1 - fb);
              }
              if (g.mcm > 0) {
                coefCuerpo(m, Math.round(g.mcy), g.mct);
                const k = g.mcm / 100;
                xL = xL * (1 - k) + cuerpo(m, xL, 0) * k;
                xR = xR * (1 - k) + cuerpo(m, xR, 1) * k;
              }
            }
            // el filtro de la capa (y, si lo hay, el 2: en paralelo toma lo de antes del 1)
            const x0L = xL;
            const x0R = xR;
            if (d.ftipo === 4) {
              const z = cap.z;
              Z.pasar2(z, xL, xR);
              xL = z.oL;
              xR = z.oR;
            } else if (d.ftipo > 0) {
              const gg = cap.fG;
              const kk = cap.fK;
              const a1 = 1 / (1 + gg * (gg + kk));
              const a2 = gg * a1;
              const a3 = gg * a2;
              const s = cap.f;
              for (let o = 0; o < 2; o++) {
                const x = o === 0 ? xL : xR;
                const v3 = x - s[2 * o + 1];
                const v1 = a1 * s[2 * o] + a2 * v3;
                const v2 = s[2 * o + 1] + a2 * s[2 * o] + a3 * v3;
                s[2 * o] = 2 * v1 - s[2 * o];
                s[2 * o + 1] = 2 * v2 - s[2 * o + 1];
                const y = d.ftipo === 1 ? v2 : d.ftipo === 2 ? x - kk * v1 - v2 : v1;
                if (o === 0) xL = y;
                else xR = y;
              }
            }
            if (d.f2t > 0) {
              const ser = d.f2ser;
              const b = d.f2b;
              const yL = svf(cap.f2s, 0, ser ? xL : x0L, cap.g2G, d.g.f2K, d.f2t);
              const yR = svf(cap.f2s, 2, ser ? xR : x0R, cap.g2G, d.g.f2K, d.f2t);
              xL = xL * (1 - b) + yL * b;
              xR = xR * (1 - b) + yR * b;
            }
            if (cap.mpOn) {
              xL *= cap.mpL;
              xR *= cap.mpR;
            }
            cap.lv += cap.dlv;
            const gc = cap.lv * d.gan;
            oL += xL * gc;
            oR += xR * gc;
            anL = xL * cap.lv;
            anR = xR * cap.lv;
            if (cap.fin && cap.cuenta === 0) cap.muerta = true;
          }
          if (!vivas) {
            terminada = true;
            break;
          }
          let gL = vol * mVol[j] * ah * (volK[0] ? 1 - f0 * mVk[0][j] : 1) * (volK[1] ? 1 - f1 * mVk[1][j] : 1);
          let gR = gL;
          if (hayPan) {
            const a = ((Math.max(-1, Math.min(1, mPan[j])) + 1) * Math.PI) / 4;
            gL *= Math.cos(a) * Math.SQRT2;
            gR *= Math.sin(a) * Math.SQRT2;
          }
          sL[i] += oL * gL;
          sR[i] += oR * gR;
        }
        if (terminada || v.capas.every((x) => x.muerta)) voces.splice(kv, 1);
      }

      // --- la distorsión, sobre todo lo que suena
      const dist = val(p, 'dist', 0);
      const mez = Math.max(0, Math.min(100, val(p, 'dmez', 100))) / 100;
      if (mez > 0 && (dist > 0 || mDis.some((x, j) => j < n && x !== 0))) {
        for (let j = 0; j < n; j++) {
          const dd = dist + mDis[j];
          if (dd <= 0) continue;
          const g = dB(dd);
          const comp = 1 / Math.sqrt(g);
          const i = desde + j;
          sL[i] = sL[i] * (1 - mez) + Math.tanh(g * sL[i]) * comp * mez;
          sR[i] = sR[i] * (1 - mez) + Math.tanh(g * sR[i]) * comp * mez;
        }
      }

      // --- FX 1 y FX 2, al final de todo (siguen con las voces calladas: las colas)
      if (fx) fx.procesar(sL, sR, desde, hasta, p);
    }

    return {
      ponerMuestra(m, canales, fmMuestra) {
        muestras.set(m, { c: canales, fm: fmMuestra || fm });
      },
      quitarMuestra(m) {
        muestras.delete(m);
      },
      ponerInstrumento(def) {
        zonas = Array.isArray(def && def.zonas) ? def.zonas.filter((z) => z && Array.isArray(z.capas)) : [];
      },
      notaOn,
      notaOff,
      callar,
      procesar,
      cuantasVoces: () => voces.length,
      // EN VIVO (2026-11-30): de la voz más nueva, por capa, el filtro como está ahora (corte,
      // resonancia, morph, transformación y corte del 2) y en qué lugar de la fila de ondas va (−1: sin
      // fila). Solo se anota mientras alguien lo pida.
      pedirVivo(si) {
        vivoPedido = !!si;
      },
      vivo() {
        let v = null;
        for (const x of voces) if (!x.ahogo && (!v || x.orden > v.orden)) v = x;
        if (!v) return null;
        const out = [null, null, null];
        for (const cap of v.capas) if (cap.vFc !== undefined && !cap.muerta) out[cap.k - 1] = { fc: cap.vFc, fr: cap.vFr, mo: cap.vMo, tr: cap.vTr, f2: cap.vF2, po: cap.vPo === undefined ? -1 : cap.vPo };
        return out;
      },
      // el tempo del anfitrión, para los pasos
      tempo(bpm) {
        if (Number(bpm) > 0) tempoBpm = Math.max(20, Math.min(400, Number(bpm)));
      },
      // la rueda de modulación (CC 1), para la matriz
      control(cc, valor) {
        const x = Number(valor) || 0;
        if (cc === 1) rueda = Math.max(0, Math.min(1, x / 127));
        // el RPN 0 (sensibilidad de la rueda de pitch): CC 101 y 100 en 0, y el CC 6 dice los semitonos
        else if (cc === 101) rpn[0] = x;
        else if (cc === 100) rpn[1] = x;
        else if (cc === 6 && rpn[0] === 0 && rpn[1] === 0) rangoDoblez = Math.max(0, Math.min(48, x));
      },
      // la rueda de pitch: de −1 a 1 (el procesador la saca de los 14 bits del MIDI)
      doblar(x) {
        doblez = Math.max(-1, Math.min(1, Number(x) || 0));
      },
      // el aftertouch: sin nota, el del canal; con nota, el de las voces de esa nota
      presion(valor, nota) {
        const x = Math.max(0, Math.min(1, (Number(valor) || 0) / 127));
        if (nota === undefined || nota === null) presionCanal = x;
        else for (const v of voces) if (v.nota === nota) v.presion = x;
      },
    };
  }

  return {
    ...(FX ? { TIPOS_FX: FX.TIPOS_FX, USA_FX: FX.USA_FX, PARTIDA_FX: FX.PARTIDA_FX } : {}),
    PARAMS, TIPOS_FILTRO, CUBOS: Z.NOMBRES, respuestaZ: Z.respuesta, complejoZ: Z.complejo, FORMAS, DESTINOS, FUENTES_M, DESTINOS_M, RUTAS, MACROS, POLARIDAD, crear, cicloDibujado, armonicosDeCiclo, armonicosDeOsc,
  };
}
