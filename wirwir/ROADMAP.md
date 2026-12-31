# Wirwir — hoja de ruta

Lo hecho está en `CHANGELOG.md`; el porqué de cada cosa, en `DISENO.md`. Al retomar en otro chat,
partir por aquí.

## Reglas de trabajo

- Los cambios se suben siempre a rapiman/wam, sin preguntar; sin atribución a Claude en los commits
  y con la identidad local del repositorio.
- Publicar en Pizarrita, solo con autorización de JP. Los presets con audios aún no se publican.
- Las traducciones (`comun/idiomas.js`) van en el mismo commit que el texto nuevo.
- Nada de pruebas con navegador sin cabeza en wedwed.
- Audios de prueba: uno por sonido, en WAV, separados.
- Muestras: solo de licencia clara (CC0, CC-BY o uso libre). No las de Iowa (traen ruido en la
  grabación) ni la ROM de un rompler. Fuentes: VCSL (CC0) y VSCO 2 CE (CC0); Salamander (CC-BY-3.0).
- Calidad completa (44,1 kHz, 16 bits). Los 12 bits fueron solo para el Piano 12bit.
- Volumen igualado: misma frase, RMS común −22,4 dBFS, picos ≤ −1 dBFS (`general.vol`).

## Herramientas (fuera del repositorio)

Los scripts con que se prepararon las muestras viven en wedwed, en `/root/wirwir-herramientas/`
(copia de `/tmp/iowa/`, que puede borrarse). Los principales:

- `sostenido.mjs <config.json>`: lo mismo para los sostenidos (órgano, vientos): ataque, loop con
  empalme, release real; `sost-ver.mjs` y `fundamental.mjs` miden la envolvente y la altura.
- `multi.mjs <config.json>`: recorta, filtra, mide la afinación (autocorrelación o FFT) y escribe las
  muestras y su `info.json`. Las configuraciones son los `*-vcsl.json`.
- `oir-preset.mjs <nombre> <wav>`: toca la frase de prueba con un preset de fábrica y sugiere `vol`.
- `medir-presets.mjs`: el volumen de todos los presets con audios.
- `fm.mjs`, `nota-preset.mjs`: una nota sola. `pegada.mjs`, `parciales.mjs`, `suciedad.mjs`,
  `pico-f.mjs`, `clics.mjs`, `piso.mjs`: análisis. `octava.mjs <carpeta>`: si cada nota suena una
  octava sobre su nombre (la prueba de `multi.mjs` no lo ve).
- `salamander.mjs`, `epoca.mjs`, `arreglar-epoca.mjs`: el piano.

## Ahora: instrumentos sostenidos (decidido 2026-12-30)

Necesitan lo que las percusiones no: un **loop** limpio en cada muestra (`lIni…lFin`, con cruce) y
el **release real de la muestra** (`lFin…fin`, suena al soltar; el diseño de la capa ya lo tiene).

1. ~~**Órgano de tubos**~~ hecho (JP: «quedó bueno»). El método quedó en `sostenido.mjs` (en las
   herramientas): loop largo con el empalme fundido en el archivo y la cola real; el núcleo salta al
   release al soltar.
2. **Vientos, todos:**
   - de VCSL: flautas dulces barrocas (soprano, alto, tenor, bajo), ocarina, armónicas Hohner, saxo
     tenor, saxello, órgano renacentista;
   - de VSCO 2 CE: trompeta, trombón, flauta traversa, clarinete (revisar qué trae y su licencia
     antes de bajar).
3. **Sin vibrato:** usar las muestras sin vibrato y poner el vibrato con el LFO de Wirwir. La
   velocidad y la profundidad del LFO se **calculan** midiendo las versiones con vibrato de cada
   instrumento (Hz y cents), no a oído.
4. **Release:** el final real de la grabación en cada muestra, no solo el apagado de la envolvente.
5. **Punteados** (2026-12-31): dan tranh, arpa folk, strumstick y pizzicatos de violín y viola,
   aprobados (JP: «están quedando bacanes»). Copas de vidrio, aprobadas; el salterio con arco
   y el didgeridoo salieron.

Cada instrumento: prueba en WAV → JP aprueba → preset de fábrica con volumen igualado, LEEME de
la fuente, README (créditos), DISENO, CHANGELOG, traducciones → commit y push.

## En paralelo: sonidos del Korg X5DR (pedido 2026-12-30)

JP: «quiero que repliquemos algunos sampler del korg, pero hacerlo en nuestro esquema». No cambia el
orden de «Ahora».

El soundfont que pasó JP («Korg X5DR PCM», de Owen Deane, sin terminar) es solo **referencia para
medir y comparar**: sus muestras no entran al repositorio (regla de la ROM). Trae cinco sonidos en 12
muestras de 48 kHz, todas con raíz Do4, sin loops ni tramos de teclado. Lo medido (sin oírlo):

| Sonido | Qué se midió | Camino propuesto |
|---|---|---|
| Music Box | 4 muestras, Do4 a Do7. Casi un seno: el 2.º armónico a unos −30 dB; en las tres más graves, un parcial breve a 9,3 veces, a unos −35 dB | osciladores |
| Harp | Do4. Parciales a 1, 4 y 9,5 veces (0, −18 y −28 dB): proporción de lámina de marimba, no de cuerda. Las dos orejas, iguales | osciladores |
| High Harp | Los mismos parciales, una octava arriba | la misma receta de Harp, si al oído calza |
| Snow | Ruido de 0,2 s, con zonas fuertes en 2,2–2,7 kHz y 7,7 kHz | ruido con filtro de banda |
| Drum | Un solo golpe metálico de 7 s, no una batería: 538, 1311, 2393, 2908, 3500 y 5507 Hz | el más difícil: FM o anillo entre capas, o una muestra CC0 |

- Las caídas no sirven tal cual: Harp y High Harp se cortan entre 1 y 2 s, como si se hubiera soltado
  la tecla al grabar.
- Orden propuesto: Music Box, Harp y High Harp, Snow, Drum. Uno por vez, con la referencia y la
  réplica en WAV separados.
- Precaución: la mbira con osciladores se descartó por parecer «un vibráfono FM». Si pasa lo mismo,
  se busca una muestra CC0 del instrumento en vez de insistir.
- POR DECIDIR (JP): osciladores o muestras CC0; cuáles de los cinco; los nombres (ya hay un «Arpa»).

Hechos, a partir de grabaciones del M1 de JP: las ondas **SYNTH90_Digital1**, **SYNTH90_TenorSax** y
**SYNTH90_SawWave**, y los presets **Habladora**,
**Saxo digital** y **Mono ancho**. El prefijo SYNTH90_ es solo para las ondas (las de «Partir de»). Lo que
sigue en esta línea:

- **Split Sync** (JP: «muy cumbia villera») y **CrystalIce**: probados en WAV, sin respuesta todavía.
  Recetas en `/root/wirwir-herramientas/korg/recetas.md`. Después, Wave Sweep (parece la misma onda).
- Del M1 no se hace la serie completa (JP: «hay pocos sonidos que quiero rescatar de ahí»): solo los que
  vaya eligiendo.
- **FX 1 y FX 2**: hechos (2026-12-30), en `efectos.js`. «Habladora» y «Mono ancho» ya los
  usan. Otros tipos del M1, si hacen falta: ecualizador, exciter, rotary, reflexiones tempranas.

Hechos de los vientos: Flauta traversa, Clarinete, Oboe, Trombón, Saxo tenor,
Flauta dulce; una nota a la vez, ligado que funde entre muestras, nivel igualado. Y Tuba, Píccolo,
Saxello, Ocarina, Ocarina pequeña, Flauta dulce soprano, tenor y bajo: todos los vientos
de VCSL y VSCO 2 CE, menos las armónicas (JP: «no funciona bien») y el fagot (le faltan notas).

## Después

- **Piano eléctrico** de Greg Sullivan (CC-BY).
- **Celesta** (VCSL), si sirve.
- Probar todos los presets con audios en la caja de Pizarrita, en un navegador de verdad: ninguno
  se ha oído allí todavía.
- Publicar en Pizarrita, cuando JP lo autorice.
- PENDIENTE EN PIZARRITA: revisar si la caja de ritmos manda la rueda (CC 1) y el aftertouch a sus
  instrumentos y, si no, crearlo.
- Lo marcado «FALTA: oírlo» en `DISENO.md` (matriz, Morph, filtro 2, macros, ondas dibujadas).

## Descartado

- Presets que imitaban sonidos de Serum.
- Muestras de la ROM de un rompler.
- Todo lo de Iowa: el piano, el violín y las percusiones (ruido en la grabación).
- El piano de solo dos muestras («eran más sonidos que dos»).
- El Piano FM de 32 armónicos («chillón»).
- La mbira hecha con osciladores («parece más un vibráfono FM»).
