# Wirwir — cambios

Lo que entró al repositorio (rapiman/wam), por fecha, del más nuevo al más viejo. El detalle de cada
decisión está en `DISENO.md`; lo que viene, en `ROADMAP.md`. Versión del descriptor: 0.1.0.

## Sin publicar en Pizarrita (2026-12-30)

- **FX 1 y FX 2**: dos efectos al final de todo el instrumento, como en el Korg M1, en serie o en
  paralelo y guardados con el preset: Salón, Cuarto, Eco, Eco cruzado, Chorus, Flanger, Phaser y
  Trémolo. Carpeta «FX». Apagados, el sonido queda idéntico.
  «Habladora» lleva chorus y salón; «Mono ancho», una sola sierra con chorus.
- «Saxo digital» pasa de tres a once ondas, medidas tecla por tecla en la grabación de JP.
- Ondas **SYNTH90_Digital1**, **SYNTH90_TenorSax** y **SYNTH90_SawWave** en «Partir de», y los presets
  **Habladora** (usa la primera), **Saxo digital** y
  **Mono ancho**: sonidos de sintetizador de los noventa hechos solo con osciladores, ajustados a
  grabaciones de JP. Sale el preset «Digital brillante» (era esa onda con cuatro armónicos).
- Al soltar, una capa con loop y release pasa al release enseguida (fundido de 30 ms), sin esperar el
  final de la vuelta del loop.
- **Órgano de tubos** (VCSL, Simon Dalzell / Ivy Audio): el primero sostenido, con loop de unos 8 s y
  la cola real de la sala al soltar.
- **Flauta traversa** (VSCO 2 CE, CC0): la primera de los vientos, tomas sin vibrato y el vibrato en
  los vaivenes, medido en las tomas con vibrato.
- Vaivén por nota: «Entrada», «Al soltar», «Dura» y «Se apaga en» (con altura o volumen de destino); la flauta
  ya no ondula la cola.
- **Clarinete** (VSCO 2 CE), sin vibrato.
- **Oboe** (VSCO 2 CE), con vibrato por nota.
- Los vientos, una nota a la vez (Ligado, 40 ms de portamento) y con el nivel de cada muestra igualado
  (6 dB de pendiente del grave al agudo).
- **Trompeta**, **Trombón**, **Corno** (VSCO 2 CE), **Saxo tenor** y **Flauta dulce** (VCSL).
- **Tuba**, **Píccolo** (VSCO 2 CE) y **Saxello** (VCSL).
- La trompeta, el corno (abiertos y con sordina) y el trombón antiguo se probaron y salieron (JP: «suenan
  muy falso»).
- **Piano vertical** (VSCO 2 CE).
- **Campanas de mano** (VCSL).
- **Dan tranh**, **Arpa folk**, **Strumstick** (VCSL), **Violín pizzicato** y **Viola pizzicato** (VSCO 2 CE).
- **Copas de vidrio** (VCSL). El salterio con arco y el didgeridoo se probaron y salieron.
- **Ocarina**, **Ocarina pequeña**, **Flauta dulce soprano**, **tenor** y **bajo** (VCSL).
  «Flauta dulce» pasa a llamarse «Flauta dulce contralto». La armónica y el fagot se probaron y salieron.
- «Ligado entre muestras»: Vuelve a atacar (por defecto), Funde o Sigue la muestra; y «Fundido del
  ligado» (ms).

Presets de fábrica con audios de instrumentos reales (las muestras en que se basan los romplers, no
la ROM de un rompler). Todos con el volumen igualado: con la misma frase quedan en el mismo RMS
(−22,4 dBFS) y ninguno pasa de −1 dBFS.

- `660a078` **Clavecín**, **Arpa** y **Mbira** (VCSL, CC0). La Mbira es la kalimba de Tanzania de
  VCSL, con 10 de sus 19 láminas (las otras traían el zumbido de otras láminas más fuerte que la nota).
- `828af3b` **Piano FM** vuelve a la onda de 16 armónicos («es más FM y sin esos agudos chillones»).
- `fadfe97` Piano FM con la onda de 32 armónicos (descartado: «chillón»).
- `5417892` **Piano FM**: el piano FM del TX81Z hecho solo con osciladores, medido contra sus muestras.
- `db41b94` **Piano**: el Salamander Grand Piano (CC-BY-3.0) en calidad completa, 48 kHz estéreo.
- `b44b307` **Marimba**, **Vibráfono**, **Xilófono** y **Glockenspiel** (VCSL, CC0). El xilófono
  suena una octava y el glockenspiel dos bajo lo grabado.
- `3960eb1` **Piano 12bit**, el primero con audios: Salamander en 12 bits, 22 kHz («un toque M1»).
  Con él, el soporte: un preset puede traer `muestras` (en `muestras/`, junto al plugin) y
  `armar.sh` las copia al sitio.

## 2026-12-01

- `c4518a0` Rueda de pitch (pitch bend), con su rango por RPN 0 (2 semitonos si no se dice).
- `487d7e4` Quince presets de fábrica más (solo osciladores).
- `dd35da4` Más liviano, con el mismo sonido (huellas idénticas).
- Orden de la carátula: zonas en Fácil; Capa 1 2 3 a la izquierda; matriz en celdas de tres;
  Control en dos columnas; conjuntos con su caja y sin títulos repetidos; Intensidad de la nota y
  Tecla lado a lado; Filtro, Volumen y Altura con cada fila en su recuadro; «Esta zona»; botones
  de zona junto a la ayuda del teclado; guardar/bajar/subir la onda en la fila «Ondas:».
- `e737703` Arreglo: la carátula no abría.

## 2026-11-30

- `e821fa1` Wirwirün pasa a llamarse **Wirwir** (carpeta `wirwir`).
- Matriz de modulación de ocho rutas; cuatro macros con nombre.
- Filtro Morph de siete secciones (a la manera del UltraProteus) y su curva en la carátula.
- Filtro 2 por capa (serie o paralelo) y formante del oscilador.
- Más del Massive y ocho presets nuevos.
- Unísono en capas de audio; lo que suena en vivo, en la carátula.

## Antes (2026-11-24 a 2026-11-29)

El instrumento base (zonas, capas con entrada, loop y release, envolventes, filtro, osciladores,
ondas dibujadas y guardadas, presets de fábrica de solo osciladores) está contado paso a paso en
`DISENO.md`, «Por partes». Los tambores calculados se fueron al proyecto aparte rapiman/Mvtrongvn.
