# Wirwir — diseño (desde 2026-11-24)

**El nombre (2026-11-30):** hasta acá se llamó «Sampler». JP pidió un nombre en mapudungun que imitara un
ruido: *wirwir*, «chillar o chirriar», onomatopeya (Smeets, 2008). Unas horas se llamó «Wirwirün»; JP:
«déjalo wirwir entonces». Carpeta y identificadores: `wirwir`, `org.wedwed.pizarrita.wirwir`, archivos
`pz-wirwir-preset` y `pz-wirwir-onda` (los `pz-sampler-…` y `pz-wirwirun-…` de antes se siguen abriendo).
Lo que sigue habla del «sampler» porque se escribió antes del cambio.

Un solo WAM con los tres estilos que pidió JP: **piano** (zonas que cubren tramos del teclado),
**batería** (cada nota dispara su sonido entero) y **tajadas** (un audio cortado en pedazos, cada
pedazo en una tecla). Más adelante, osciladores y moduladores «al estilo Massive», efectos sencillos
(distorsión, ruido para dar cuerpo, desafinado) y el estirado al tempo.


> **El soplo** (2026-11-29): el modelo físico (bisel, labios y caña; trutruka, ñolkiñ, pifilka) estuvo en
> este sampler del 2026-11-25 al 29, como una fuente más de la capa. Salió entero a su propio proyecto,
> [rapiman/Neyen](https://github.com/rapiman/Neyen): allá están el modelo en JavaScript
> (`laboratorio/`), su versión en C++, sus presets y la historia de cada sonido (`HISTORIA.md`). Acá
> no queda nada suyo: ni la fuente «Soplo», ni su carpeta, ni sus parámetros, ni el ligado, ni el
> aire desde la rueda, el aliento, la expresión o el aftertouch. Un estado guardado de entonces carga
> sin error: los parámetros que ya no existen se ignoran y una capa con `mod` no suena. El código
> de entonces está en este repositorio hasta el commit `cad11a4`.

## Reglas

- **El cálculo del sonido son cuentas puras** (`nucleo.js`): ni nodos del navegador ni nada de
  afuera. Corre en el hilo de audio, se prueba con Node (`prueba.mjs`) y se puede pasar algún día a
  un plugin nativo (VST).
- **El oscilador de una capa está aparte** (`oscilador.js`, desde 2026-11-29; JP: «sí, ordena todo»):
  las formas clásicas, la onda dibujada por armónicos y el sync, también cuentas puras. No es otro
  plugin: sigue siendo una fuente de la capa, que se combina con los audios (JP: «manteniendo los
  samples, todo combinado»). El corazón lo recibe como argumento, `nucleoSampler(osciladorSampler)`,
  porque las dos funciones van como texto al hilo de audio y cada una tiene que bastarse sola. Al
  moverlo se comprobó que el sonido queda idéntico muestra por muestra (los ocho presets de fábrica
  y el sync en las cinco formas).
- **Los audios no van en el estado** (pesan demasiado para la configuración de una caja): el estado
  guarda DIRECCIONES. El hilo principal baja cada audio, lo decodifica y le manda los canales al hilo
  de audio (`ponerMuestra`).
- **De dónde salen los audios**: dentro de Pizarrita, el sitio le ofrece los de la pizarrita, subir y
  grabar (el «mismo camino» de siempre). Fuera de Pizarrita, una dirección web (queda guardada) o un
  archivo del computador (no queda guardado).
- La fila de sonido de la caja no cambia: sigue siendo la forma sencilla.

## El instrumento

```
{ zonas: [ZONA…] }
ZONA = { baja, alta, raiz, golpe, tajadas, sens, capas: [CAPA…] }      hasta 3 capas
CAPA = { m, ini, lIni, lFin, fin, loop, alt: [a, l, r], gan, pan, afinar, cortes: [s…] }
```

- Una ZONA cubre las notas `baja…alta`; `raiz` es la nota en la que la muestra suena tal cual.
  Con `golpe` la nota dispara el sonido entero y soltarla no hace nada (batería y tajadas); la misma
  nota ahoga a la anterior.
- Cada CAPA es un audio con sus **tres partes**: la entrada (`ini…lIni`), el loop (`lIni…lFin`,
  se repite mientras la tecla está apretada, con un fundido de 4 ms para que no haga clic) y el
  release (`lFin…fin`, suena al soltar). Las posiciones van en segundos de la muestra.
  Al soltar (2026-12-30), una capa con loop y release salta al release sin esperar a que termine la
  vuelta del loop: las cabezas nuevas parten en `lFin` y las de antes se funden en 30 ms (igual
  potencia). Antes la lectura seguía hasta el final de la vuelta, y con un loop largo la cola llegaba
  segundos tarde. Sin release (`fin = lFin`), como antes.
  `alt[k]`: si esa parte sigue la altura de la nota o suena a la altura de la muestra.
- Parámetros que se automatizan: volumen, envolvente (ataque, decaimiento, sostenido, soltado),
  afinación y sensibilidad a la intensidad. 32 voces; sin lugar, se roba la más vieja.

## Por partes

1. **El reproductor** — HECHO: el corazón (`nucleo.js`, 18 comprobaciones: zonas, capas, las tres
   partes con o sin la altura de la nota, golpe, envolvente), el procesador (recibe MIDI y las
   muestras), la carátula (teclado con las zonas, la forma de onda con las marcas que se
   arrastran, cargar audios por archivo o dirección web) y el módulo. FALTA probarlo en un navegador.
2. **Las tajadas** — HECHO: una zona con `tajadas: true` y `cortes` en cada capa; la nota
   `baja + i` toca la tajada i entera, a la altura de la muestra, con bordes fundidos de 2 ms.
   `tajadas.js` detecta los golpes (subidas de la energía de lo agudo; sensibilidad 0–100) sobre
   la energía que se calcula al abrir el audio, o parte en partes iguales. En la carátula: «+ Tajadas»
   (desde C3), al abrir un audio se detecta solo; los cortes se arrastran, doble clic agrega o
   quita uno, clic en una tajada la hace sonar. La zona se alarga sola, una tecla por tajada.
3. **Filtro, efectos y moduladores** — HECHO (todo parámetro del plugin, se automatiza):
   - filtro por voz (variable de estado de 12 dB/oct: pasa bajos, altos o banda; corte, resonancia)
     con su envolvente (ataque y caída propios, hasta ±8 octavas);
   - «color»: distorsión (tanh, con mezcla, al final de todo), ruido blanco por voz, desafinado (dos
     cabezas por capa, una por oreja, separadas hasta 100 centésimas) y **sub** (seno o cuadrada,
     una o dos octavas abajo de la nota);
   - dos vaivenes (seno, triángulo, cuadrada, sierra, azar; 0,05–30 Hz) hacia la altura (hasta
     ±12 st, con la profundidad al cuadrado para afinar lo chico), el volumen, el corte del filtro
     (±4 oct), la distorsión (±24 dB) o el paneo. La altura se mueve por bloque de 128 muestras; lo
     demás, muestra por muestra.
   - En la carátula, abajo, en pestañas: General, Filtro, Color, Vaivén 1, Vaivén 2.
   - Costo medido en wedwed (Node): 16 voces × 3 capas ≈ 25 % del tiempo real sin nada, ≈ 38 % con
     todo prendido. Si pesa en la caja, lo primero es achicar el ciclo de cada cabeza.
4. **Estirar al tempo** — HECHO (2026-11-25; JP: «por espectro», «puede ser en ms o en notas»):
   cada parte de una capa (entrada, loop y release; sin loop, la nota entera; en tajadas, todo lo
   cortado) puede durar unos milisegundos o unos tiempos (negras) al tempo. `estirar.js`: vocoder
   de fase con las fases amarradas a los picos, por tramos en una sola pasada (sin costuras), de
   0,125 a 8 veces. Lo estira el nodo, que guarda una copia de cada audio, en un Worker (si la
   página no lo deja, en el hilo principal, de a uno), y le manda al hilo de audio una muestra
   estirada con sus marcas; se recalcula al cambiar el tempo o el ajuste, y mientras tanto suena
   lo que ya está. El tempo llega del anfitrión por `wam-transport`
   (la caja lo manda a sus instrumentos: `avisarTempo` en `audio/wam.ts` de Pizarrita); sin
   anfitrión que lo diga, 120. Con la altura de la nota (JP, 2026-11-25: «mantener el pitch y el largo»): una parte estirada
   que sigue la altura dura lo pedido en TODAS las notas; el nodo hace una versión por nota
   (`var[nota]`, hasta ±24 semitonos de la raíz dentro de la zona; primero las más cercanas), estirada
   por la proporción × la razón de la nota, y el corazón la lee a la altura de esa nota. La
   afinación general y el vaivén a la altura no entran en ese cálculo (mueven un poco el largo).
   CAPA: `est: [e0, e1, e2]`,
   cada uno null o `{ u: 'ms' | 't', v }`.
5. **Osciladores** — HECHO (2026-11-25; JP: «formas clásicas y samplers»): una capa puede ser un
   audio o un oscilador (seno, triángulo, sierra o cuadrada con ancho de pulso; sierra y cuadrada
   con polyBLEP). Pasa por todo lo demás: envolvente, filtro, color, vaivenes; el desafinado le
   da dos fases, una por oreja. En un golpe cae a cero en el decaimiento. CAPA: `osc: { forma, ancho }`.
6. **La pieza de Pizarrita** — HECHO (2026-11-25): si el anfitrión le pone al nodo `pz.elegirAudio()` (Pizarrita: `canvas/caja/audioSampler.tsx`, al abrir el panel del instrumento en la caja), la carátula muestra «Desde Pizarrita», que abre la ventana del anfitrión con los audios de las cajas que se pueden ver (primero los de esa caja) y deja la dirección en la capa. Además, pestaña con los audios sueltos de todas las pizarritas, y **subir y grabar**: el audio queda en la pizarra donde está la caja, como un audio suelto (JP: «en la pizarra como un audio»), y se usa en la capa.
7. **Moldear cada capa como el Korg M1** — HECHO (2026-11-25; JP: «copiarle los VDA, VDF,
   envelope… el gráfico», «todo, que quede bien complejo»). La capa 1, 2 o 3 de cada zona es como
   un oscilador del M1: lo del audio va en la zona; lo que moldea el sonido son parámetros de la
   capa (`c1…`, `c2…`, `c3…`, 55 por capa, 185 en total, todos automatizables), iguales en todas las
   zonas. Volumen (VDA): envolvente de seis tramos con punto de quiebre y pendiente, sensibilidad,
   y la intensidad y la tecla alargan (+), dejan (x) o acortan (−) cada tiempo. Filtro (VDF), uno
   por capa: tipo, corte, resonancia, intensidad en octavas, envolvente de ocho tramos con niveles
   ±100 %, intensidad de la nota sobre la intensidad y los tiempos, tecla sobre el corte y los
   tiempos. Altura: envolvente con inicio, cima, decaimiento a la nota y final, más honda y más
   lenta según la intensidad. Nivel, afinación y retardo de entrada por capa. Lo general: volumen,
   afinación y un ataque, decaimiento y soltado (±50) que se suman a todas las envolventes, como en
   el M1. La carátula (`moldear.js`): pestañas Volumen, Filtro y Altura con la envolvente dibujada
   (los puntos se arrastran: a los lados el tiempo, arriba y abajo el nivel) y sus perillas. Las
   envolventes corren cada 16 muestras y el volumen se reparte en línea recta entre medio. Costo en
   wedwed (Node): 16 voces × 3 capas ≈ 33 % del tiempo real sin filtros, ≈ 56 % con todo.
8. **Los modificadores de la capa** — HECHO (2026-11-25; JP, tomando la manera del Yamaha VL70-m:
   la matriz de control «me interesa pero no tanto», modificadores «sí», por capa). Para cualquier
   fuente (audio u oscilador): realce de armónicos (el sonido modula en fase un seno a una razón de
   la nota: `mhm`, `mhi`, `mhz`), resonador (un retardo realimentado afinado a la nota: `mrm`, `mrf`,
   `mrz`) y cuerpo (tres resonancias de madera, campana o caja: `mcm`, `mct`, `mcy`). En la carpeta
   «Efectos». 64 parámetros por capa, 212 en total. (Llegaron junto con el soplo; ver la nota de
   arriba.)

9. **La onda dibujada** — HECHO (2026-11-29; JP, buscando sonidos como los del Korg M1: «¿se podrían
   dibujar las formas de onda?», «seleccionables a 16/32/64 armónicos»; 128 se descartó: sobre el
   Re 4 el armónico 64 ya no se oye y las barras no se podrían agarrar). La forma «Dibujada» del
   oscilador es un ciclo propio guardado como armónicos: `osc: { forma: 4, n, arm, fas }` (cuánto
   suena cada uno, de 0 a 1, y su fase). Va en el instrumento, así que queda en el estado y en los
   presets; no es un parámetro (no se automatiza). El núcleo arma el ciclo en una tabla de 2048
   puntos, en siete versiones con cada vez menos armónicos (64 … 1), y cada nota lee la que le cabe
   bajo la mitad de la frecuencia de muestreo (sin frecuencias dobladas); la más completa queda con
   pico 1, como las otras formas. En la carpeta Fuente, con «Forma: Dibujada»: las barras de los
   armónicos se arrastran, y sobre la onda de arriba se dibuja la curva con el mouse (lo dibujado
   se pasa a armónicos, con sus fases); «Partir de» (una lista, pedida así por JP) pone un seno, una sierra, una cuadrada, una
   guata o un órgano. FALTA: oírla. No pedido todavía: sacar la onda de un audio («no todavía»),
   una lista de ondas ya hechas, y pasar de una onda a otra mientras suena la nota.

10. **El sync del oscilador** — HECHO (2026-11-29; JP, por un sonido «sync» del M1 que tenía cortado
   para el Electribe: «guau, sí, obvio»; lo mueven «las dos», un vaivén y la envolvente de altura).
   En ese sonido el brillo se pasea entre el 4.º y el 21.º armónico unas siete veces por segundo.
   El oscilador de una capa va por dentro «Sync» veces más rápido (`osy`, 1 = apagado, hasta 16) y
   parte de nuevo en cada ciclo de la nota: la nota no cambia y el brillo se corre. Vale para todas
   las formas, también la dibujada. Lo mueven el destino «Sync» de los vaivenes (hasta ±8 veces) y
   «Sync por la envolvente de altura» (`ose`, ±15 veces con la envolvente en 100 %; con la intensidad
   de la altura en 0 la nota queda quieta). El salto de cada reinicio va suavizado (polyBLEP) y la
   tabla de la onda dibujada se elige contando el sync. En una capa de audio no hace nada. Las dos
   perillas están en la carpeta Fuente, con las de la capa. 66 parámetros por capa, 218 en total.
   En «Partir de» de la onda dibujada se agregó «Saxo» (un bulto en el 5.º armónico; JP: el zumbido
   del suyo «debe ser que está mal cortado», así que va limpio), y dos presets de fábrica: Saxo y
   Barrido sync. FALTA: oírlo.

11. **La fila de ondas** — HECHO (2026-11-29; JP, por el Massive: «buena» a una fila de varias ondas
   que se recorre con una perilla; las ondas se eligen de «Partir de»; la mueven lo mismo que al
   sync). La onda dibujada puede ser una fila de dos a ocho: `osc: { forma: 4, n, arm, fas,
   fila: [{ n, arm, fas }…], cual }`. La que se está editando (`cual`) es además la de siempre
   (`n`, `arm`, `fas` del propio `osc`) y manda sobre lo que diga la fila en su lugar: así las
   barras, la curva, «Partir de» y las ondas guardadas siguen trabajando sobre una sola onda, y un
   estado con fila se abre igual en una versión de antes (suena la onda elegida). «Posición»
   (`opo`, 0–100 %: de la primera a la última) dice dónde va el sonido; entre dos vecinas se
   mezclan sus tablas. La mueven el destino «Onda» de los vaivenes (toda la fila con la profundidad
   en 100 %) y «Posición por la envolvente de altura» (`ope`, ±100 %). La posición se recalcula cada
   16 muestras, como el filtro. En la carátula (carpeta Fuente, forma Dibujada): fila «Ondas:» con
   un botón por onda, «+» (copia la que se ve, justo después) y «−»; las dos perillas, abajo, en
   «Capa: Onda». Con sync vale igual. 68 parámetros por capa, 224 en total. Preset de fábrica:
   «Paseo de ondas». Una fila de una sola onda, o la posición en 0, suenan idénticas a antes.
   FALTA: oírla. No hecho: ver en el dibujo la onda mezclada que está sonando.

12. **El unísono** — HECHO (2026-11-29; JP, por el Massive; «8 está bien»; por capa, elegido por
   Claude porque JP no supo cuál sería mejor). Una capa de oscilador suena con hasta ocho voces
   (`uvo`), repartidas parejas en afinación (`uaf`, de 0 a 100 centésimas de punta a punta) y de un
   lado al otro (`uan`, 0–100 %); con un número impar, la del medio queda afinada y al centro. Cada
   voz parte en otra fase (repartidas con la razón áurea) para que no suenen como una sola al
   empezar, y el total se divide por la raíz del número de voces. Con más de una voz, el unísono
   reemplaza en esa capa al desafinado general (las dos cabezas, una por oreja). Vale con todas las
   formas, la fila de ondas y el sync; en una capa de audio no hace nada (pendiente, si se pide).
   En la carátula, carpeta Fuente, «Capa: Unísono». 71 parámetros por capa, 233 en total. Preset de
   fábrica: «Sierra ancha». Con una voz suena idéntico a antes.
   COSTO (wedwed, Node): 16 notas × 3 capas de sierra, 43 % del tiempo real sin unísono y 122 % con
   ocho voces en las tres capas: no da. Con ocho voces en una sola capa, o con pocas notas, sí.
   FALTA: oírlo; ver si en la caja aguanta.
13. **La matriz de modulación** — HECHO (2026-11-30; JP: «8» rutas, «matriz» en tabla, «sí, tengamos
   todo eso» de fuentes, y si la caja no manda la rueda o el aftertouch «hay que crearla»). Ocho rutas,
   cada una con cuatro parámetros automatizables: fuente (`m1f`), destino (`m1d`), capa (`m1k`: todas, 1,
   2 o 3) y cantidad (`m1c`, −100…100 %). Fuentes: vaivén 1 y 2 (aunque su profundidad esté en 0),
   envolventes de volumen, filtro y altura de la capa, intensidad, tecla (−1 a 1, Do 4 al centro),
   azar por nota (semilla propia), rueda de modulación (CC 1) y aftertouch (del canal o de la nota, el
   mayor). Destinos, con lo que hace el 100 %: altura ±12 st, volumen (×0 a ×2), paneo, corte ±6 oct,
   resonancia ±100, sync ±8, posición de la onda (la fila entera), apertura del unísono ±100 ct, ancho
   de pulso ±45 %, y la velocidad de cada vaivén (hasta tres octavas; solo la mueven el otro vaivén, la
   rueda y el aftertouch del canal, porque los vaivenes son de todo el instrumento). Se recalcula cada
   16 muestras, como el filtro. Los vaivenes conservan su destino propio. Carpeta «Matriz» de la
   carátula. 32 parámetros más; 265 en total. Preset de fábrica: «Pulso vivo». Sin rutas suena idéntico.
   LAS MACROS — HECHAS (2026-11-30; JP: «cuatro para no saturar tanto de cosas», «ponle nombre», «en
   matriz, después ordenamos todo»). Cuatro perillas automatizables (`mac1`…`mac4`, 0–100 %) que no
   mueven nada solas: son las fuentes «Macro 1…4» de la matriz (de todo el instrumento, así que también
   mueven la velocidad de los vaivenes). Su nombre (hasta 24 letras) va en el instrumento, `inst.macros`,
   y se guarda con la caja y con los presets; se ve sobre la perilla y en las listas de fuentes («Macro 1
   · Brillo»). El nombre del parámetro para automatizar sigue siendo «Macro 1». Están arriba de las rutas,
   en la carpeta Matriz. «Pulso vivo» trae la macro «Brillo» (corte +60 %, resonancia −30 %). 269
   parámetros en total.
   PENDIENTE EN PIZARRITA: revisar si la caja de ritmos manda la rueda (CC 1) y el aftertouch a sus
   instrumentos y, si no, crearlo (JP). FALTA: oírla.
14. **El filtro Morph** — HECHO (2026-11-30; JP: «dale con el filtro», a la manera de los Z-plane del
   E-mu UltraProteus que tuvo). Quinto tipo del filtro de la capa («Morph»), en `filtroz.js`: siete
   secciones de segundo orden (pico o muesca, pasa bajos, pasa altos). Un cubo trae cuatro filtros en las
   esquinas; «Morph» (`zmo`) va de izquierda a derecha y «Transformación» (`ztr`) de abajo hacia arriba,
   y cada sección se mezcla (frecuencia y Q en escala logarítmica, ganancia en dB). El «Corte» corre todo
   el dibujo (2000 Hz lo deja como está) y con él la envolvente del filtro, el vaivén y la matriz; la
   «Resonancia» aprieta las Q de los picos y las muescas (10 % las deja igual; en los pasa bajos y pasa
   altos no, porque van de a varios en la misma frecuencia y se disparaba). Siete cubos propios (no los de E-mu): Vocales (A→U,
   E→I, con formantes de voz de hombre), Bajos a banda (el ejemplo del manual), Peine, Fase, Madera,
   Metal y Teléfono. La matriz tiene dos destinos nuevos: «Morph del filtro» y «Transformación del
   filtro». Los coeficientes se recalculan cada 16 muestras y solo si algo cambió. En la carátula: carpeta
   Filtro y «Filtro: Morph» en Fácil. 3 parámetros más por capa (74), 278 en total. Preset de fábrica:
   «Sierra que habla» (el vaivén 1 mueve la vocal; la macro «Vocal» la transformación). Con los otros
   tipos suena idéntico. La curva (2026-11-30, JP: «dale a ver la curva»): en la carpeta Filtro, arriba de la
   envolvente, y en Fácil, cuánto deja pasar el filtro de la capa elegida de 20 Hz a 20 kHz (+18 a −36 dB),
   con las perillas como están (sin la envolvente, los vaivenes ni la matriz); en el Morph, tenues, las
   cuatro esquinas del cubo. Vale también para los tres tipos de siempre.
   COSTO (wedwed, Node): 16 notas × 3 capas de sierra, 49 % del tiempo real con el filtro de siempre y
   93–108 % con el Morph en las tres capas (las siete secciones por oreja pesan; recalcular se nota
   poco). Con el Morph en una o dos capas, o con menos notas, da. FALTA: oírlo; ver si aguanta en la caja.
15. **Más del Massive** — HECHO (2026-11-30; JP: «avanza en el Massive y en los preset»):
   - **Ruido con color**: «Color del ruido» (`ruidoColor`): blanco, rosa (filtro de Paul Kellet) o café,
     por voz. En blanco suena igual que antes.
   - **Mono, ligado y portamento** (`mono`, `porta`): en «Mono» suena una nota a la vez y cada nota nueva
     vuelve a partir; en «Ligado», si la anterior sigue apretada, la voz va a la nueva sin volver a partir.
     Con portamento la altura se desliza (llega al 95 % en el tiempo pedido). Al soltar, vuelve a la última
     nota que siga apretada. En carpeta Fácil (General).
   - **Pasos** (el «Stepper»): dieciséis valores (`pa1`…`pa16`) al tempo del anfitrión (`pav`: de negra a
     fusa y tresillos), con largo (`pal`) y suavizado (`pas`); fuente «Pasos» de la matriz (de todo el
     instrumento: también mueve la velocidad de los vaivenes). Parten de nuevo cuando empieza una nota y no
     sonaba ninguna. Carpeta Control, con las barras que se arrastran.
   - **Anillo y FM entre capas** (`xmo`, `xmi`, por capa): la capa por la anterior (la 2 por la 1, la 3 por la
     2). Modula lo que suena en la anterior con su envolvente pero sin su nivel: con el nivel de la anterior
     abajo, modula sin oírse. La FM corre la fase del oscilador (en capas de audio no hace nada); el anillo
     multiplica. Destino nuevo de la matriz: «Modulación entre capas».
   - **Doblado de la fase** (`obe`, por capa, ±100 %): aprieta o suelta la primera mitad del ciclo y la
     segunda al revés. Destino nuevo de la matriz.
   - En la carpeta Fuente: «Capa: Onda» suma el doblado y hay «Capa: Modulación por la capa anterior».
   - 77 parámetros por capa; 309 en total. Presets nuevos: Órgano clásico, Digital brillante y Piano digital
     (de los samples del M1 medidos el 2026-11-29), Pasos de filtro, Campana FM, Anillo metálico, Solista
     ligado y Bajo deslizado.
   - Sin tocar estos parámetros suena idéntico a antes. FALTA: oírlo. Lo que faltaba del Massive, ver el paso 16.
16. **Dos filtros por capa y formante** — HECHO (2026-11-30; JP: «dale sigue»):
   - **Filtro 2** (`f2t`, `f2m`, `f2c`, `f2r`, `f2i`, `f2b`): de estado variable (pasa bajos, altos o banda),
     en serie (después del 1) o en paralelo (los dos sobre lo mismo). «Mezcla»: cuánto se oye de él (en
     serie, sobre lo que sale del 1; en paralelo, frente al 1: 50 % es mitad y mitad). Lo mueve la envolvente
     del filtro con su propia intensidad. Destino nuevo de la matriz: «Corte del filtro 2». En la hoja Filtro
     va en su fila (y el Morph en la suya); también en Fácil. La curva del filtro dibuja los dos juntos (con
     la fase, para que el paralelo dé bien; para eso `complejoZ`).
   - **Formante** (`ofo`, por capa): el ciclo del oscilador se toca hasta 8 veces más rápido, con una ventana
     suave, y el resto queda en silencio: el brillo se corre sin cambiar la nota. Vale con el sync, la fila y
     el unísono. Destino nuevo de la matriz: «Formante».
   - 84 parámetros por capa; 330 en total. Presets: Doble filtro, Dos bandas y Formante que barre.
   - Sin tocarlos suena idéntico a antes. FALTA: oírlo.
17. **Los detalles** — HECHO (2026-11-30; JP: «dale termina con los detalles»):
   - **Unísono en capas de audio**: varias cabezas de lectura, cada una con su afinación y su lado (cada una
     lee las dos orejas juntas). Parten todas en el mismo lugar y se separan al andar. Con una voz, igual que
     antes.
   - **En vivo**: el hilo de audio manda cada ~43 ms, solo mientras haya una carátula abierta que lo pida
     (`alVivo` del nodo, `pedirVivo` / `vivo` del corazón), cómo está sonando la voz más nueva: por capa, el
     filtro (corte, resonancia, morph, transformación, corte del 2, con la envolvente, los vaivenes y la
     matriz) y el lugar en la fila de ondas. La curva del filtro lo dibuja encima en el color de la tinta, y
     en la carpeta Fuente, con una fila de ondas, se ve en el color de acento la onda mezclada que suena.
   - FALTA: oírlo y verlo con sonido de verdad (en el espacio de Claude solo se prueba con Node y la vista).

## Los dos efectos del final (2026-12-30)

JP: «¿podemos agregarle dos canales de efecto como el korg?», «los 2 efx basados en el korg m1». En
`efectos.js`, aparte del corazón: `nucleoWirwir(oscilador, filtroZ, efectos)`; sin el tercero, Wirwir anda
igual pero sin esos parámetros.

- Van después de la distorsión general, sobre todo lo que suena, y siguen con las voces calladas (las
  colas). En silencio y con la cola apagada no se calculan. «Callar todo» se lleva también las colas.
- 17 parámetros: `fxr` (Serie o Paralelo) y, por efecto (`fx1…`, `fx2…`), tipo, largo, retardo, profundidad,
  velocidad, realimentación, brillo y mezcla. Cada nombre significa lo mismo en todos los tipos; la
  carátula muestra solo los que el tipo usa y, al elegirlo, los pone en valores que suenan.
- El chorus va al revés en cada oreja, como se midió en «Mono Synth» del M1. Los valores del M1 (profundidad
  0–99) no son las mismas unidades: se ajusta de oído.
- La reverberación es calculada (ocho líneas realimentadas), no la de `reverberacion/`, que usa la
  convolución del navegador y no puede ir dentro del hilo de audio.

## Presets (2026-11-26)

JP: «presets que se puedan grabar»; un preset es **el instrumento entero**, como un programa del Korg M1 (las capas son sus osciladores). Guardados en la caja y en un archivo (hasta el 2026-11-29, también en el navegador); de fábrica, «algunos de a poco».

- `sampler/presets.js`: el preset es el mismo estado de `getState` (parámetros, instrumento y dirección de cada audio; los abiertos desde el computador no quedan y la carátula lo avisa). Al cargar uno, va encima de los parámetros como vienen (un preset viejo no trae los parámetros nuevos).
- Fila de presets arriba de las carpetas: lista (de fábrica y en la caja), nombre, Guardar en la caja y Borrar (solo si el anfitrión lo deja), Bajar archivo y Subir archivo (`.json` con `formato: 'pz-sampler-preset'`). Las carpetas bajaron de 480 a 450 px de alto.
- **2026-11-29, sale el navegador** (JP: «el preset de en este navegador no va, debería funcionar igual en la pizarrita o un archivo, o subir»): ya no se guarda con localStorage. Dentro de Pizarrita se guarda en la caja; fuera, queda solo bajar y subir el archivo.
- **Las ondas guardadas (2026-11-29)**: una onda dibujada se guarda igual que un preset. Junto a «Partir de» van el nombre, Guardar en la caja, Borrar (borra la guardada que tiene el nombre escrito), Bajar archivo y Subir archivo (`.json` con `formato: 'pz-sampler-onda'`: `n`, `arm`, `fas`). La lista trae las seis de fábrica y, debajo, las de la caja. En la caja van en la misma lista del anfitrión (`pz.presets`), con el nombre precedido de `onda:` para no pisarse con un preset del mismo nombre: no hubo que tocar Pizarrita. PENDIENTE de decidir: que lo guardado en una caja aparezca en todas las cajas (eso sí toca Pizarrita).
- **En la caja** (2026-11-27, JP eligió esta de tres opciones: archivo en la pizarra, en la caja, en la pizarrita): la caja de ritmos de Pizarrita guarda los presets en su configuración y los ve quien abra esa caja. El anfitrión pone `nodo.pz.presets()` → `[{ nombre, datos }]`, y con permiso `pz.guardarPreset({ nombre, datos })` y `pz.borrarPreset(nombre)`. Lo que otra persona guarde aparece al volver a abrir el sampler.
- De fábrica (2026-11-29, JP: «deberíamos tener preset»; los de soplo se fueron con él): hechos solo con osciladores, para que suenen sin ningún audio: Bajo de sierra, Cuerdas, Órgano, Campana, Punteo, Saxo, Barrido sync y Solista cuadrado. Un preset de fábrica puede traer parámetros de las tres capas (`capa1`, `capa2`, `capa3`) y de todo el instrumento (`general`). Ninguno se ha oído todavía: son un punto de partida.
- De fábrica con audios (2026-12-30, JP: «no quiero las muestras de un rompler, quiero las muestras en que se base el rompler»): un preset puede traer `muestras` ({ id: archivo en `muestras/` }); quedan en el estado como dirección relativa (`muestras/…`) y el nodo las busca junto al plugin. `armar.sh` copia `muestras/` al sitio. El primero: **Piano 12bit**, del Salamander Grand Piano (CC-BY-3.0, ver `muestras/piano12/LEEME.md`), 30 notas cada tercera menor, mono, 22 kHz y 12 bits (JP: «le da un toque M1 pero de más calidad»). Se probó antes el piano de Iowa (traía ruido en la grabación misma) y un violín (descartado: «los rompler nunca han sido buenos haciendo cuerdas frotadas»), y el mismo piano con dos muestras sola (descartado: «eran más sonidos que dos»).
- Las percusiones (2026-12-30): **Marimba, Vibráfono, Xilófono y Glockenspiel**, de VCSL (CC0), en calidad completa (los 12 bits eran solo para el piano). Las de Iowa traían ruido de sala y se descartaron. El xilófono suena una octava y el glockenspiel dos bajo lo grabado (JP: «muy agudos»). Volumen igualado: con la misma frase, todos los presets con audios quedan en el mismo RMS (−22,4 dBFS) y ninguno pasa de −1 dBFS (`general.vol`).
- Más instrumentos de VCSL (2026-12-30): **Clavecín** (8' abajo, 4' desde Sol#4), **Arpa** y **Mbira** (la kalimba de Tanzania de VCSL, 10 láminas: las demás sonaban sucias). Se probó también una mbira hecha con osciladores (FM, y después dos senos): JP, «parece más un vibráfono FM»; descartada. El **Piano FM** sí quedó: el piano FM del TX81Z hecho con osciladores, versión de 16 armónicos (JP: «es más FM y sin esos agudos chillones»).
- El primero sostenido (2026-12-30): **Órgano de tubos**, de VCSL (Simon Dalzell, Ivy Audio), manual fuerte, una nota cada tercera menor. Cada muestra con su loop de unos 8 s (el sostenido conserva el movimiento del órgano; el empalme se funde en el archivo, 0,4 s, en el punto que mejor se parece) y su release real, la cola de la sala (JP: «real de la muestra»). Envolvente: soltado de 4 s, para que mande la cola de la muestra. JP: «quedó bueno». Se llama así porque «Órgano» y «Órgano clásico» ya existían (osciladores).
- Los vientos (2026-12-30, JP: «dale todo», «la sin vibrato y calcula el LFO»), de VSCO 2 CE (CC0): las tomas sin vibrato, con loop y cola real, y el vibrato en los vaivenes, medido en las tomas con vibrato (`vibrato.mjs`: altura cada 5 ms, ritmo entre 2 y 9 Hz, profundidad de altura y de volumen). En el vaivén, ±d cents de altura son una profundidad de √(d/1200); ±g dB de volumen, 1 − 10^(−2g/20). El primero, **Flauta traversa** (5,15 Hz, 8 % de altura, 37 % de volumen). JP: «quedó bien; lo único raro es cómo cierra entre el vibrato y la caída»: los vaivenes son de todo el instrumento y siguen sobre la cola. Arreglo (JP: «que vaya matando el vibrato»): con altura o volumen de destino, el vaivén va **por nota**, con tres perillas: «Entrada» (ms, entra de a poco desde que se toca), «Al soltar» (ms, se apaga al soltar, mientras suena la cola) y «Se apaga en» (ms, JP: «un vibrato que no sea infinito»: pasada la entrada se va apagando aunque la tecla siga) y «Dura» (ms, JP: «lo mismo con el vibrato, sostenido o cuánto dura»: cuánto se queda entero antes de empezar a apagarse; con «Se apaga en» en 0, sostenido). En 0 todas, como antes. La flauta: 300, 150 y 5000 ms (a ojo). JP: «termina mejor».
- **Clarinete** (VSCO 2 CE): tomas largas, dinámica media, sin vibrato (como se toca; medido ±1 cent, ±0,6 dB). El Fa#5 de VSCO no suena donde dice y quedó fuera. Las grabaciones traen un piso de sala unos 50 dB bajo el pico (100–500 Hz).
- **Oboe** (VSCO 2 CE): tomas sin vibrato, capa fuerte (menos ruido); vibrato medido en sus 18 tomas con vibrato, 4,7 Hz, ±5,2 cents, ±2 dB; por nota como la flauta.
- Los vientos tocan **una nota a la vez** (JP; el órgano no): «Ligado», 40 ms de portamento. Una nota ligada que cae en la muestra de otra zona volvía a atacar (JP: «al tocar una flauta y cambiar de nota no se cruzan así»); ahora es un parámetro, «Ligado entre muestras» (JP: «quizá necesitamos diferentes ligados»): **Vuelve a atacar** (como antes, por defecto), **Funde** (la voz nueva parte en el loop de su muestra, sin ataque, y se funde con la de antes en «Fundido del ligado», 40 ms; sigue con el vibrato donde iba) y **Sigue la muestra** (la voz que sonaba se va a la nota nueva aunque salga de su zona). Los vientos: Funde.
- Cinco vientos más, armados igual (2026-12-30, JP: «elige varios»; el fagot no): **Trompeta**, **Trombón**, **Corno** (VSCO 2 CE), **Saxo tenor** y **Flauta dulce** (VCSL). Vibrato medido en cada uno; el corno sin vibrato. Las tres notas más graves del trombón son pedales.
- Y tres más: **Tuba** (sin vibrato), **Píccolo** (cinco notas; sin tomas con vibrato en VSCO: lleva el de la flauta) y **Saxello** (VCSL). En el píccolo el empalme del Sol7 se parece poco (r = 0,11): podría notarse.
- Y el resto (JP: «hacerlas todas»): **Ocarina**, **Ocarina pequeña**, **Flauta dulce soprano**, **tenor** y **bajo** (VCSL). La de antes pasa a llamarse **Flauta dulce contralto**. En la ocarina la altura deriva a lo largo de la toma y el loop no empalmaba: `sostenido.mjs` busca ahora lIni en todo el sostenido cuando el empalme se parece poco (r < 0,8); dos notas de las ocarinas quedaron fuera. La **armónica** se probó y salió (JP: «no funciona bien»). En la flauta dulce tenor el ligado entre muestras funde en 10 ms (JP comparó 40 y 10 ms, Sigue la muestra y Vuelve a atacar; prefirió 10). El **fagot** se probó y salió (JP: «siempre raro»): VSCO no trae tomas sin vibrato entre el Do3 y el Sol3 (7 semitonos), y una muestra estirada tanto cambia de timbre y de velocidad.
- Los metales de VSCO salvo el trombón tenor y la tuba salieron (JP: «no me gustó ninguna trompeta o corno, suenan muy falso»; y el trombón antiguo tampoco): la trompeta y el corno, abiertos y con sordina, y el trombón antiguo. El **piano vertical**, JP: «está piola».
- **Piano vertical** («Upright Nr1» de VSCO 2 CE, mf), más opaco que el Salamander. Las mbiras de Zimbabue de VCSL (Mavembe, Nyamaropa) se probaron y no entraron: traen el zumbido de sus chapas (fuera de los armónicos, de −1 a −16 dB) y la afinación tradicional, lejos de la igual; ya la kalimba de Tanzania había sonado «sucia».
- **Campanas de mano** (2026-12-31, hand chimes de VCSL): limpias y afinadas (13 de 19 notas). Se midieron también y no entraron el balafón (afinación tradicional: la mitad de las tablas a más de 60 cents), las campanas tubulares (sus parciales no dejan medir la altura en cuatro de once) y el glockenspiel tubular (lo mismo, en cinco de nueve).
- **Dan tranh**, **Arpa folk**, **Strumstick** (VCSL), **Violín pizzicato** y **Viola pizzicato** (VSCO 2 CE), 2026-12-31 (JP: «dale haz nomás y los vamos revisando»). La prueba de altura de `multi.mjs` busca el período cerca del esperado y no ve una octava de error (una nota una octava arriba también se repite en ese período): `octava.mjs` mira además el medio período, y así se vio que el dan tranh, la arpa folk, el strumstick y la viola suenan una octava sobre su nombre (la arpa de VCSL y el violín, no). Quedaron fuera el salterio punteado, el chelo y el contrabajo en pizzicato.
- **Copas de vidrio**, **Salterio con arco** y **Didgeridoo** (VCSL), 2026-12-31, con `sostenido.mjs`. Las copas no traen cola en la toma (la pone la envolvente, 1,5 s); la de La#5 está 56 cents alta y se corrige con `afinar`. El didgeridoo es una sola nota (Do#2) estirada a todo el teclado; su empalme es el más flojo de los sostenidos (r = 0,80, por el pulso de la boca).
- Nivel de cada muestra (2026-12-30): en VSCO la flauta tenía 35 dB entre el Do4 y el Do7 (la toma grave muy piano). Con `igualar` en `sostenido.mjs`, cada nota se lleva a una recta que sube 6 dB del grave al agudo (JP: «sí, iguálalas»): flauta, clarinete y oboe. El órgano no (es su voz).
- **Los SYNTH90** (2026-12-30, JP: «quiero que repliquemos algunos sampler del korg, pero hacerlo en nuestro esquema»; «pongámosle un prefijo»; el prefijo es «para la onda, no para el preset»: las ondas van en «Partir de» y los presets son sonidos terminados): solo osciladores, sin ningún audio ajeno. JP grabó su M1 plano (un oscilador, filtro abierto, sin efectos) y los programas; se midieron los armónicos, el filtro y el movimiento, y se ajustaron los parámetros de Wirwir.
  - **SYNTH90_Digital1** (de «Digital 1»): la onda, un mismo ciclo en las cuatro octavas medidas. Estuvo unas horas también como preset. Salió el preset «Digital brillante», que era esa onda con cuatro armónicos.
  - Preset **Habladora** (de «Busy Talk»): dos capas a −10 centésimas (medido: 9,7), una octava abajo, con la segunda corrida 0,165 de ciclo para que el roce parta donde parte en la grabación; el corte se cierra durante la nota. El original lleva además chorus y reverberación, que Wirwir no tiene.
  - **SYNTH90_TenorSax**: el ciclo de la zona grave del «Tenor Sax» (el preset usa los tres). **SYNTH90_SawWave**: 1/n, igual a «Sierra»; está con su nombre porque JP lo pidió («déjalos tal cual»).
  - Preset **Saxo digital** (de «Tenor Sax»): tres ciclos por zona; el ataque sube 48 centésimas en 45, 70 o 165 ms. No es el «Saxo tenor», que es de muestras.
  - Preset **Mono ancho** (de «Mono Synth»): la sierra del M1 es una sierra exacta (1/n), la misma de Wirwir. El movimiento es un chorus estéreo lento: una copia más aguda a la izquierda y otra más grave a la derecha; se imita con dos sierras más.
  - Se probaron 128 y 256 armónicos en una copia: solo cambia sobre 4 kHz del Do2 hacia abajo; JP: «no veo tanta diferencia». Quedan en 64.

## Los tambores se fueron a Mütrongün (2026-11-29)

Los presets «Bombo tipo 808» y «Bombo tipo 909» (`c7f9870`) estuvieron un rato en la lista de fábrica y salieron: JP, «lo importante es sacar todo del wam sampler y dejar todo el proyecto en Mvtrongvn». Todo lo de tambores calculados (bombos, kultrun, el resonador de parche) vive en el proyecto aparte `rapiman/Mvtrongvn`; sus recetas quedaron anotadas allá. Nunca se publicaron en Pizarrita.
