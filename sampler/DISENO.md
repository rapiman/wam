# Sampler — diseño (desde 2026-11-24)

Un solo WAM con los tres estilos que pidió JP: **piano** (zonas que cubren tramos del teclado),
**batería** (cada nota dispara su sonido entero) y **tajadas** (un audio cortado en pedazos, cada
pedazo en una tecla). Más adelante, osciladores y moduladores «al estilo Massive», efectos sencillos
(distorsión, ruido para dar cuerpo, desafinado) y el estirado al tempo.


> **Neyen** (2026-11-29): el modelo físico del soplo tiene su propio proyecto,
> [rapiman/neyen](https://github.com/rapiman/neyen) (en wedwed `/srv/neyen`), la versión en C++ para
> el módulo Eurorack (Daisy) y el plugin de escritorio. Este sampler sigue siendo el laboratorio
> donde se afina el sonido. Al cambiar algo del soplo (una cuenta, un parámetro, un preset o una
> constante), pasarlo a Neyen y correr `sh pruebas/probar.sh /srv/wam` allá: compara las dos
> versiones muestra a muestra (ver su `DISENO.md`, «Cómo pasar un cambio»).

## Reglas

- **El cálculo del sonido son cuentas puras** (`nucleo.js`): ni nodos del navegador ni nada de
  afuera. Corre en el hilo de audio, se prueba con Node (`prueba.mjs`) y se puede pasar algún día a
  un plugin nativo (VST).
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
8. **El soplo y los modificadores** — HECHO (2026-11-25; JP, tomando la manera del Yamaha VL70-m
   como parte del moldeado: «esas desafinaciones como de flauta cuando entre más aire, muy tarka o
   pifilkas o trutrucas o trompetas»). Una capa puede ser un modelo físico (`mod: {}`, fuente
   «Soplo»): bisel (chorro contra un filo: sube con el aire y, sin «salto», brinca al armónico;
   extremo cerrado = solo armónicos impares, restando lo de medio período antes; doble fondo = un
   segundo tubo más hondo que entra con la fuerza, la pifilka), labios (el tubo sigue la nota, o
   queda fijo y los labios eligen su armónico: la trutruka) y caña (tubo recto o cónico). Modelos de
   la STK (Cook y Scavone) retocados; afinación medida (`CAL`). La envolvente de Volumen es el
   soplo; el aire = «Aire» × intensidad × (rueda, aliento CC 2, expresión CC 11 o aftertouch, si se
   elige). Modificadores por capa para cualquier fuente: realce de armónicos (FM sobre el sonido),
   resonador (retardo realimentado afinado a la nota) y cuerpo (madera, campana o caja). Carpeta
   «Soplo»; los modificadores, en «Efectos». 81 parámetros por capa, 266 en total. Costo: 16 voces de
   soplo con todo ≈ 53 % del tiempo real en wedwed.
   - **Retoque con una grabación de trutruka** (2026-11-25; JP mandó un trutrukero y pidió los
     cambios a, c, d y e, y que el aliento se pueda bajar). Lo medido: tubo de ≈ 40 Hz (Mi 1 −50 ct),
     toca los armónicos 6–7–8 (5 y 9 a veces), notas de 0,2 s, ataque de 30 ms, la nota sube ≈ 20 ct
     al sostenerse, 2.º parcial a −7 dB, aliento 20–25 dB bajo la nota. Cambios:
     - Labios con tubo fijo: el ancho del labio va con la distancia entre las resonancias del tubo
       (0,6 × la nota del tubo; antes 0,25 × la de los labios, que cubría varias y salía casi un
       seno, muy bajo). Suenan los armónicos 3 a 10 con timbre de bronce.
     - La tecla elige el armónico más cercano (del 3.º arriba: el 1.º y el 2.º no se afirman); el
       tubo se corrige porque sus resonancias caen en (k + 0,19)·f (medido) y no usa `CAL`.
     - «Afinación del tubo» (`stf`, ±100 ct).
     - «Desvío de la nota», para todos los modelos: «Desvío al sostener» (`sds`, ±100 ct, llega en
       «Tiempo del desvío», `sdt`) y «Desvío al final» (`sdx`, ±200 ct, con el soplo que se va desde
       que se suelta hasta que el volumen se apaga).
     - Los labios salen 2,7 veces más fuerte (estaban 12 dB bajo los otros modelos; por eso el
       aliento los tapaba). Con 15 % de aliento la nota queda ≈ 34 dB arriba del ruido.
   - **Con una grabación de ñolkin** (2026-11-25): tubo de ≈ 85,3 Hz (Fa 2 −39 ct), armónicos 4 a 7
     (el 3.º nunca), pares e impares, ataque ≈ 105 ms, la altura tiembla ±10–14 ct sin regularidad
     (2–7 Hz). Sale con labios y tubo fijo. JP pidió (1 y 2):
     - «Tercer parcial» (`stc`, −30 a +12 dB, −10 por defecto; solo labios): filtro angosto en
       3 × la nota (el modelo lo daba en −7 dB; grabado, −17 a −26). Oscurece también la trompeta.
     - «Inestabilidad» (`sin`, 0–50 ct, desviación típica) y su «Velocidad» (`siv`, 0,5–15 Hz):
       ruido suavizado sumado al desvío de la nota, para todos los modelos.
     89 parámetros por capa, 287 en total.
   - **El tubo con medidas, paso 1 de 3** (2026-11-25; JP: «todos los que tenga sentido, la nota
     define el largo y el largo podría definir la nota»; el ñolkin «también es labio», de cañería de
     gas y cacho de cabra, aspirado; la trutruka de cañería de agua y cacho de vaca; enrollada en
     espiral u óvalo, y dibujada; eligió la física de verdad: «1b»). Solo labios, con «Forma del
     tubo: Con medidas» (con «Simple» queda todo como antes):
     - Tubo recto (dos líneas de retardo) + cacho de tajadas de una muestra que se reflejan por el
       cambio de área (Kelly-Lochbaum); boca del cacho: −0,99 · paso bajo en 1,2·c/(2π·radio).
       Pérdidas en las paredes ≈ 2,96·10⁻⁵ √f / radio por metro, como un paso bajo de un polo.
       Enrollado: pérdida de 0,4 % (espiral) o 0,6 % (óvalo) por vuelta; casi no cambia el sonido.
     - El labio conserva la convención de la STK (la onda de vuelta con el signo de la línea
       simple); por eso las resonancias quedan en la serie entera, como en las grabaciones.
     - «Largo desde la nota»: el tubo recto se corta para la resonancia elegida contando la fase
       del resonador del labio y lo que igual queda alto (8 + 90/k² centésimas; aspirado, −65).
       Medido: trutruka y ñolkin dentro de ±10 ct; una trompeta muy abierta, ≈ +30 ct.
       «Largo desde el largo»: las resonancias salen de la impedancia (picos hasta 3 kHz); la tecla
       va a la más cercana (lo que suena ≈ pico + 0,21 × la distancia entre resonancias).
     - Aspirado: la presión de la boca al revés y el labio un semitono abajo.
     - Lo que se oye: «Campana» mezcla la onda que vuelve a la boquilla (0) con lo que sale por la
       boca del cacho (100).
     - Carátula: «Medidas del tubo» en Soplo, botones de materiales (medidas aproximadas, JP las
       dará después: cañería de gas 10 mm, de agua 20 mm, cacho de cabra 18 cm/45 mm, de vaca
       35 cm/90 mm) y el dibujo a escala (recto, espiral, óvalo) donde va la forma de onda.
     - Costo: 16 voces ≈ 20 % del tiempo real en el espacio de Claude (sin medidas, 12 %).
     99 parámetros por capa, 317 en total. Faltan: paso 2, los hoyos (hasta 8, tapados a medias,
     ubicados a mano o por escala); paso 3, la pifilka con dos secciones (la segunda más angosta).
   - **Un sonido más real** (2026-11-26; JP: «implementa eso 1234»):
     1. **Ligado** (`slg`, y `slt` «Tiempo del ligado»): con una nota apretada en la misma zona, la
        nueva no hace otra voz: la misma cambia de nota sin cortar el aire; el labio se desliza y el
        tubo lo agarra en la resonancia más cercana (el quiebre). Al soltar la de arriba vuelve a la
        que sigue apretada. Al cambiar de nota el aire afloja ≈ 15 ms (−60 %). Para bajar de
        armónico hace falta el labio con flujo de aire: con el simple se queda pegado arriba.
     2. **Soplo vivo**: «Golpe de lengua» (`sgl`, pulso de presión y de ruido de ≈ 15 ms);
        «Respiración» (`srs`, presión que sube y baja ≈ 1,2 Hz, hasta ±12 %, mueve volumen, brillo y
        altura); «Variación entre notas» (`svn`, hasta ±15 ct y ±12 % de aire por nota); el ruido de
        aliento ahora filtrado (≈ 500 Hz–5 kHz) y a golpes con la abertura (labio, caña o chorro).
     3. **Labio con flujo de aire** (`slb`, solo con el tubo con medidas): la presión en la
        boquilla es lo que llega más lo que sale; el aire pasa según la abertura y la raíz de la
        diferencia (Bernoulli), con algo de inercia (más brusco con más aire). El labio, angosto
        (0,15 × la distancia entre resonancias) y afinado 0,15 de esa distancia abajo de la nota (el
        labio que se abre hacia afuera suena arriba de su resonancia); al empezar, 0,5 más abajo
        (se va en ≈ 50 ms). Medido: trutruka ±3 ct, ñolkin −12, trompeta −9 a +16, aspirado ±33
        (corrección +110 ct). Con mucho aire salta al armónico de arriba; en tubos largos un
        ataque lento parte un armónico arriba (≈ 100 ms): conviene un ataque corto. **Boquilla**
        (`sbq`, `sbv` copa en cm³, `sbg` garganta en mm): resonador de Helmholtz (garganta de
        2,5 cm) como paso bajo resonante Q = 2 en la onda que entra al tubo; su fase entra en el
        corte del tubo (la nota sigue justa).
     4. **Bramido** (`sbr`): la onda fuerte viaja más rápido (retardo que se acorta con la onda,
        60·aire² muestras por unidad): tocado fuerte, el tubo largo se pone metálico.
     Costo: 16 voces con todo ≈ 30 % del tiempo real en el espacio de Claude. 109 parámetros por
     capa, 347 en total.
   - **El ñolkin aspirado** (2026-11-26; JP: «al ñolkin le falta su sonido agudo aspirado»; mandó
     una segunda grabación, «El Canto del Ñolkiñ»: tubo ≈ 96,3 Hz, Sol 2 −30 ct, armónicos 4–6,
     ataque ≈ 107 ms, vibrato ±15–22 ct a ≈ 6 Hz). Las dos grabaciones tienen la misma forma: la
     fuerza en ≈ 650 Hz, otro realce en ≈ 1,6 kHz, poco en 1–1,3 kHz y caída fuerte desde 4 kHz,
     y la nota apenas ≈ 7–8 dB sobre el aire. JP: «dale cambialo a ver como suena».
     - «Resonancia de la boca» (`sbo` %, `sf1` 650 Hz, `sf2` 1600 Hz): dos realces (+15 y +8 dB
       con 100 %, Q 2 y 2,5) a la salida, con toda su fuerza al aspirar y la mitad soplando; el
       total baja 7 dB × la cantidad para no pasarse.
     - Aliento aspirado: el ruido a golpes con el labio (0,05 + 2,5·abertura²) y después filtrado
       entre 600 Hz y 3 kHz (segundo orden; al revés, los golpes corren el ruido a los graves); el
       ruido que mueve la presión, en esa banda y a 0,3 (si no, el labio lo vuelve rumor grave).
     - Más rango de aliento: × (1 + 1,5 · aliento) (el 100 % da 2,5 veces lo de antes).
     Medido contra las dos grabaciones (bandas de tercio de octava, 200 Hz–8 kHz): diferencia media
     de 7,4 dB a 3,9 dB con aliento 100 % y boca 100 %; la nota queda ≈ 7,5 dB sobre el aire, como
     en las grabaciones. Queda de más bajo los 300 Hz (≈ +12 dB). 112 parámetros por capa, 356 en
     total.


## El ñolkiñ de tallo (2026-11-26)

Tercera grabación («Ñolkiñ – Construcción de instrumentos mapuche»): tallo hueco de *Senecio otites* con un cono de hoja enrollada, de 1,5 a 2 m (la ficha del Museo Mapuche de Cañete da 189 cm y unos 3 cm por fuera). Mide ≈ 108 Hz (La 2 −25 ct), armónicos 4.º y 5.º, ataque ≈ 165 ms, la nota ≈ 21 dB sobre el aire (las de cañería, 7–8 dB) y el 3.º parcial de cada nota casi tan fuerte como la nota («una pequeña trompeta que se aspira»).

- **Pared del tubo** (`spa`): multiplica las pérdidas de la pared hasta 6 veces (pared blanda o rugosa). **Cacho blando** (`scb`): multiplica las del cacho hasta 11 veces. Con mucho (60/80) el tubo pierde los picos y salta a un armónico alto; los materiales usan 30 y 50. Lo que hace en el timbre depende del aire (con poco aire baja los armónicos 2.º y 4.º; con mucho, no siempre): no es la principal fuente de lo «cálido».
- Materiales nuevos (estimados): «Tallo de ñolkiñ» (20 mm, pared 30 %) y «Cono de hoja» (20 cm, boca 80 mm, cono recto, blando 50 %); botones «Largo 1,5 m» y «Largo 2 m» (el tubo entero: el recto es el total menos el cacho). Tallo de 1,45 m + cono de 20 cm ≈ 109 Hz.
- **Zumbido cerca de la mitad de la frecuencia de muestreo**: las tajadas de una muestra dejaban contenido en 20–22 kHz que la campana dejaba salir (cambia con la frecuencia de muestreo: no es del tubo). Paso bajo de segundo orden en 9 kHz a la salida del tubo con medidas. Era parte de lo «ruidoso».
- Frase mandada (`nolkin-tallo.mp3`): tallo + cono, aspirado, labio con flujo, aire 75, aliento 20 (antes 100), boca 40, campana 100 (también saca lo grave de más bajo 300 Hz), tercer parcial +6 dB, ataque 160 ms, inestabilidad 18 ct a 6 Hz. Nota sobre el aire 20 dB y aspereza 0,44 (la grabación: 21 dB y 0,38; antes 9 dB y 0,59).

## Presets (2026-11-26)

JP: «presets que se puedan grabar»; un preset es **el instrumento entero**, como un programa del Korg M1 (las capas son sus osciladores). Guardados en el navegador, en la pizarra y en un archivo; de fábrica, «algunos de a poco».

- `sampler/presets.js`: el preset es el mismo estado de `getState` (parámetros, instrumento y dirección de cada audio; los abiertos desde el computador no quedan y la carátula lo avisa). Al cargar uno, va encima de los parámetros como vienen (un preset viejo no trae los parámetros nuevos).
- Fila de presets arriba de las carpetas: lista (de fábrica, en la caja y en este navegador), nombre, Guardar (en la caja si el anfitrión lo deja; si no, en el navegador), «En este navegador», Borrar, Bajar archivo y Subir archivo (`.json` con `formato: 'pz-sampler-preset'`). Las carpetas bajaron de 480 a 450 px de alto.
- **En la caja** (2026-11-27, JP eligió esta de tres opciones: archivo en la pizarra, en la caja, en la pizarrita): la caja de ritmos de Pizarrita guarda los presets en su configuración y los ve quien abra esa caja. El anfitrión pone `nodo.pz.presets()` → `[{ nombre, datos }]`, y con permiso `pz.guardarPreset({ nombre, datos })` y `pz.borrarPreset(nombre)`. Lo que otra persona guarde aparece al volver a abrir el sampler.
- De fábrica: Trutruka (cañería de agua y cacho de vaca), Ñolkiñ de cañería (gas y cacho de cabra, el de las grabaciones 1 y 2) y Ñolkiñ de tallo (con cono de hoja). Los demás (colihue, metal, PVC, pifilka de madera y de piedra) cuando lleguen sus grabaciones.

## El aliento por el tubo (2026-11-28)

JP: el aliento «agrega un ruido que es feo»; a la propuesta de que pase por el tubo, «buenísima idea». Ahora el ruido de aliento (filtrado y a golpes con el paso del aire de la muestra anterior; en el aspirado, con sus dos filtros) **entra al tubo con la onda** (×0,8) y suena con sus resonancias; sale directo solo un poco (×0,2, el aire que se escapa). Calibrado para que los presets queden con la misma relación nota/aire (tallo ≈ 19 dB con aliento 20; cañería ≈ 14 dB con aliento 70). También en el bisel y la caña.

Presets del 2026-11-28 (trutruka y ñolkiñ de cañería) afinados tocando las melodías de las grabaciones como las toca la caja (notas sueltas, fuerza 100): la trutruka con ataque de 5 ms y sin golpe de lengua (antes las notas cortas no alcanzaban a sonar). JP dijo que la trutruka «satura cuadrado, suena como un golpe» al final de la nota, donde la grabación «satura suave»: en la grabación, al terminar, la fundamental cae y suben los parciales altos durante ≈ 100 ms, con temblor de volumen de ≈ 5 Hz mientras se sostiene; en el modelo el volumen es plano y se corta en ≈ 80 ms. Ninguno de los finales de prueba cambió nada: el problema era otro. **El golpe de ruido** («un pequeño sonido de peo» ≈ 110–140 ms después de empezar casi cada nota): mientras la nota se afirma, la afinación del labio cambia (el ataque, el desvío, el aire) y el tubo cortado se recalcula; el redondeo de `largoPara` saltaba entre dos soluciones separadas media onda (≈ 100 muestras, 497 ↔ 596 en la Si 3) y el tubo cambiaba de largo de golpe. Ahora `cortarTubo` recibe el largo anterior y se queda con la solución más cercana mientras siga siendo razonable. Prueba: el pico de la 2.ª diferencia sobre su RMS pasó de 44 a 4.

## La trutruka con vida (2026-11-28)

JP: «hacer que la trutruka distorsione como la original». En la grabación, dentro de una nota larga, la altura se mueve ±10–14 ct, el volumen ≈ 14 % y el brillo cambia al revés que el volumen; el preset estaba quieto. De cinco pruebas (aire y temblor, bramido, grito, labio que tiembla, más aire que desafina) eligió juntar las cuatro primeras («la E es la que suena peor»; del bramido «me gusta su búsqueda, pero que sea más metálica y cálida»). Al modelo le sobraba brillo arriba de 3 kHz (7 a 11 dB entre 4 y 8 kHz): se usa el filtro de la capa. Dos presets: **Trutruka** (pasa bajos 3,5 kHz, la más parecida a la grabación: 2,4 dB; «como de la tele de los 90») y **Trutruka metálica** (3 kHz con resonancia 40: brillo cerca de 2,5 kHz; «más antiguo, años 80»). Con más inestabilidad (temblor del labio 40–60 ct) el sonido se ensucia (más aspereza, menos nota sobre el aire): se quedó en el junte.

- **Temblor del labio** (`stl`, 0–100 ct, a «Velocidad de la inestabilidad»): la afinación del labio tiembla sola, no la del tubo; el labio se desafina contra el tubo y la nota cambia de volumen, de color y un poco de altura.

## El ñolkiñ de cañería con vida (2026-11-28)

Comparado con la grabación de cañería (desde el segundo 16, donde empieza la melodía) y con la melodía sacada de nuevo **ligada** (cada nota hasta la siguiente; antes se tomaban solo los tramos quietos y quedaban huecos). JP: «suena como radio de los años 30», «se escuchan esos pequeños glitch agudos», «la nota se desinfla al terminar».

- **Vibrato del labio** (`svb` 0–100 ct; `svv` velocidad en Hz; `svq` al tempo: Libre, 1/4, 1/8, 1/8 tresillo, 1/16, 1/16 tresillo, 1/32 por negra del anfitrión, que llega por `wam-transport` → `ponerTempo`). La grabación vibra parejo: 6 Hz, altura ±27 ct y volumen ±13 % al revés de la altura. El labio y la resonancia del tubo se mueven juntos (como quien dobla la nota sin perderla): con solo el labio tirando (hacían falta ≈ 150 ct para mover la nota 25) la nota se salía de la resonancia y se rompía en ruido; era lo «sucio» y lo que saturaba. Al subir, el labio angosta el aire (×(1 − 0,005·svb·sen)): el volumen baja.
- **Irregularidad del vibrato** (`svi` %): cada vuelta con otra velocidad (±25 %) y otra hondura (±60 %), como en la grabación (5–7 Hz, ±15 a ±60 ct). **Vibrato que se afloja** (`svl` %): pedido de JP, no está en la grabación: mientras la nota dura sin cambiar, el vibrato se hace más lento y más chico (en ≈ 1,5 s); vuelve entero en cada nota nueva.
- **Salto del labio al cambiar** (`ssl` ct, `sst` tiempo): medido en la grabación: al empezar y en casi cada cambio la nota pasa 20–60 ms por armónicos más altos (de 4 a 6 por el 8; de 5 a 4 por el 10 y el 9): los chillidos cortos. El labio parte más arriba y baja a la nota; cada vez un poco distinto (×0,7 ± 0,5). **Labio al apagarse** (`sdl` ct): al soltar, el labio sube con el aire que se va y la nota se desinfla hacia arriba (en la grabación sube del 4.º al 7.º armónico mientras baja el volumen).
- Lo de «radio vieja»: en tercios de octava sobraba entre 1,2 y 1,6 kHz y faltaba entre 2,5 y 3,2 kHz. La segunda resonancia de la boca pasó de 1600 a 2800 Hz y la campana de 30 a 80. El velo bajo la nota y entre armónicos era la inestabilidad al azar rápida (18 ct a 6 Hz): quedó en 8 ct a 2 Hz. Sin aliento ni respiración: la nota sobre el ruido pasó de 16 a 30 dB (la grabación, 25).
- Probado y descartado: **cierre del labio** (sacar la inercia del aire que pasa: daba los agudos pero «solo un ruido muy feo») y el bramido en la cañería (ruido al saturar). La sala de la grabación (cola de ≈ −18 dB por más de un segundo) va aparte, en la reverberación.
- Preset «Ñolkiñ de cañería»: ligado 15 ms, inestabilidad 8 ct a 2 Hz, campana 80, boca 2 en 2800 Hz, sin aliento ni respiración, vibrato 40 ct (irregular 60 %, se afloja 50 %), salto del labio 1200 ct en 35 ms, labio al apagarse 1200 ct.

## Tallo, trutrukas y el labio partido (2026-11-28)

Lo de la cañería, llevado a los demás.

- **Trutruka**: sin aliento, respiración ni inestabilidad al azar; labio al apagarse 300 ct. El salto del labio no: sus notas van del 6.º al 9.º armónico, muy juntos, y el salto las dejaba pegadas un armónico más arriba (erraba 3 a 10 de 27). JP: la limpia es «muy parecida» a la grabación (la trutruka tradicional).
- **Ñolkiñ de tallo**: ligado; la grabación tiene una deriva lenta (inestabilidad 30 ct a 2,5 Hz: en el tallo estira el tubo con el labio y no ensucia) y una vibración rápida (≈ 13 Hz, irregular). JP: «es lo mismo del otro ñolkiñ, que al buscar el tono pasa por otras notas, pero esta vibra»: **Vibrato al buscar la nota** (`svs` %): esa parte del vibrato se va en tres veces el «Tiempo del salto del labio» (al menos 60 ms). Vibrato 70 ct a 13 Hz, irregular 100 %, al buscar 85 %; salto del labio 400 ct en 30 ms; al apagarse 500 ct. Pendiente: el timbre (la grabación tiene más medios y agudos; correr la resonancia de la boca a 1,6 y 3,2 kHz «suena filtrado»; quitar pared y cacho blando o subir el aire lo hace saltar de armónico; la distorsión agrega graves).
- **Trutruka metálica**, afinada como una grabación de *trutrukatufe* que mandó JP (tubo de ≈ 104 Hz, armónicos 6.º y 7.º, a veces el 4.º): ahí, con la nota, suena su mitad y los tonos de entre medio (un bronce soplado muy fuerte): lo «brígido», «saturado». **Labio partido** (`slp` %): las vueltas del labio se alternan, una más abierta y otra menos (hasta ±60 %, con el aire): aparecen la mitad de la nota y los tonos de entre medio, siempre armónicos de lo mismo; la nota no cambia. Antes se probó con una parte del labio vibrando aparte en la resonancia de abajo: «como un vaso de plástico de parlante»; afinada en la resonancia del tubo, «como un auto frenando» (no calzaba con la nota). Preset: la metálica de antes (junte, filtro 3 kHz con resonancia 40) en ≈ 104 Hz, limpia, al apagarse 300 ct, labio partido 100 %.

## El tallo que zumba y la trutrukatufe (2026-11-29)

- **Sin zumbido en el vibrato**: el largo del tubo y los coeficientes del labio se recalculan cada 16 muestras; con el vibrato saltaban y se oía un zumbido en los agudos. Ahora el soplo los sigue muestra a muestra (y salta de una si el cambio es grande: otra nota). JP: «se escucha mejor».
- **Una sola boca**: un soplo con «Ligado» corta (en 6 ms) la nota que se está apagando cuando llega otra; con el soltado largo sonaban dos encima («suena doble»).
- **Tallo**: estaba ≈ 45 ct alto: el tubo recto pasó de 1,45 a 1,49 m. JP: «el original es más un kazoo»: el cono es de hoja. **Grosor de la pared del cacho** (`shz`, mm; bajo 1,43 mm zumba, más mientras más delgada) y **Resonancia de la pared** (`shf`): la pared vibra en su resonancia (paso banda, Q 3) y, saturada, abre y cierra un poco el paso del sonido (un poco más hacia un lado): salen los armónicos altos de la nota. JP pidió «un parámetro grosor» en vez de «hoja que zumba». Tallo: 1 mm, 1,5 kHz. El velo que quedaba era la deriva al azar (30 ct): bajó a 15. **Desafinado al llegar** (`sda`, ct) y **Llega desde** (`sdd`: abajo, arriba, al azar): al empezar y en cada cambio la nota parte corrida (cada vez un poco distinta) y llega junto con el vibrato al buscar la nota. Tallo: 120 ct, al azar.
- Probado y descartado para el brillo del tallo: correr la resonancia de la boca a los medios («suena filtrado»), menos inercia del aire en el labio (aparece ruido digital: la raíz del paso del aire cuando la presión cruza el cero; suavizada sirve, pero no alcanza), labios apretados, distorsión.
- **Trutruka metálica**: la grabación de *trutrukatufe* se leyó mal al principio (se tomó el 2.º armónico por la nota: tubo de 104 Hz, «dos notas a la vez», labio partido, saltos al armónico 16). Medido el período: notas en ≈ 310, 360 y 415 Hz, armónicos 6.º a 8.º de un tubo de ≈ 52 Hz (≈ 3,3 m), como una trutruka tradicional; su octava suena más fuerte que la nota (lo «brillante»). Preset: tubo en 52 Hz, campana 70, tercer parcial sin recortar, pared de 1 mm en 1,3 kHz, bramido 100, temblor del labio 6 (sin él, demasiado limpia; con 25, «ruido feo de mala calidad»: el labio se sale de la resonancia), vibrato 15 ct a 5,5 Hz que se afloja, pulsos de aire con el vaivén 1 al volumen (2,9 Hz, 50 %) y el final que sube 900 ct solo en las notas de más de 400 ms (**Se desinfla desde**, `sdm`: JP: «cuando son notas cortas no va; en las largas el aire para en seco»). Los presets pueden traer parámetros de todo el instrumento (`general`).
- El labio partido quedó como control (las vueltas del labio se alternan, hasta ±95 %), sin uso en los presets.

## La pifilka de madera (2026-11-29)

Grabaciones de JP: un soplido corto (`p_lfulka1`) y otra toma (`pil` = `p_f_lka`, el mismo archivo corrido 0,32 s). Medidas: 27 cm en total; los 9 de arriba de 1,2 cm de diámetro; de ahí hasta el fondo, más angosto (≈ 0,8 cm, «me imagino»); tubo recto cerrado. Suena en 774 Hz (Sol 5 −22 ct); al empezar y al soltar aparece un instante ≈ 387 Hz; en la otra toma, al apagarse, cae a 384 Hz y rebota. JP: tocada en diagonal «agrega sonidos más armónicos» y aparece «el doble sonido rajado»; otros mueven la lengua.

- Las resonancias del tubo escalonado (cálculo): ≈ 370–410, 860–950, 1460–1520, 2180–2290 Hz. La nota es la 2.ª; la 3.ª y la 4.ª caen cerca del doble y el triple de la nota (por eso el 2.º armónico fuerte en un tubo cerrado); la 1.ª es el 387 Hz del arranque; la 1.ª y la 2.ª no son múltiplos (≈ 2,3): soplando las dos a la vez, el rajado.
- **Tubo del bisel: con medidas** (`sbm`, `sb1`, `sd1`, `sb2`, `sd2`; el fondo con «Extremo del tubo»): dos tramos rectos con su juntura (Kelly-Lochbaum) y el fondo; la tecla afina el chorro (con él se elige la resonancia). La boca alarga el tramo de arriba 7 radios (calibrado con la grabación). El chorro se alarga con menos presión (1/√nivel, hasta 2,4 veces). En este modo: el chorro se aplana de a poco (tanh; recortado en seco daba una onda cuadrada: «un pitido de Nintendo, 8 bits»), se oye la presión en la boca del tubo (chorro + 0,8 de lo que vuelve, menos lo que el chorro da quieto) y la salida pasa por dos pasos altos en ≈ 115 Hz (al soltar quedaba un desnivel y un golpe grave). **Soplo en diagonal** (`sja`): el chorro corrido del filo; hasta 40 % cambia el color sin regla clara, desde 55 % se quiebra en un ronquido grave (¿el rajado? sin confirmar).
- Preset **Pifilka de madera** (diagonal 50 desde el chorro nuevo): aire 40 (con más, salta al 3.er armónico), apagado 60, aliento y respiración 15 («un poquito menos ruidoso»), temblor 8 ct a 9 Hz, ataque 30 ms, soltado 90 ms (al soltar salta un instante a la octava; con 200 ms duraba 60 ms y «se pone agudo»; JP lo quería «mucho menos»). Armónicos 0, 0, −10, −15 dB (la grabación 0, −7, −12, −26).
- **El chorro nuevo** (2026-11-29, solo en el tubo con medidas): por el chorro viaja solo la onda que vuelve del tubo; la presión da su fuerza (cuánto aire entra a cada lado del filo, `p·(tanh(2,6·onda + diagonal) − tanh(diagonal))`) y su lentitud (el largo). Antes viajaba la presión y, al irse el aire, la curva del chorro se daba vuelta: saltaba a ≈ 1500 Hz. Con fuerza 5 la onda salía cuadrada otra vez («volvieron a sonar 8 bit»); con 2,6 y diagonal 50 los armónicos dan 0, −10, −10, −23, −26 dB (la grabación `t.wav` 0, −8, −9, −15, −26).
  - El chorro deja pasar mal lo agudo (un paso bajo en 900 Hz, con su retardo descontado del largo): sin eso arrancaba en la resonancia de ≈ 2 kHz.
  - Al empezar, los primeros 45 ms el chorro va 2 veces más largo: parte en ≈ 380 Hz unos 30 ms y salta a la nota (la grabación igual). Al soltar, cuando el soplo baja de 9/10 de lo que tenía, se alarga de golpe 2,2 veces (cae directo a la de abajo, sin notas de entremedio) y en 100 ms vuelve a 1,4 (la de abajo queda en ≈ 355–375 Hz; la grabación 380).
  - El aire turbulento del soplo entra al chorro (13 veces lo que se mueve la presión) y el tubo lo colorea: sin eso quedaba ≈ 20 dB más limpia que la grabación («sigue falso»; JP eligió entre 8 y 20). Y no entra parejo: sube y baja solo, unas 3 veces por segundo («el soplido debería ser menos constante»).
- Pendiente: el rajado y la lengua; la de abajo un poco baja.
