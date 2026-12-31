# Marimba, Vibráfono, Xilófono, Glockenspiel, Clavecín, Arpa, Mbira, Órgano de tubos, Saxo tenor y Flauta dulce

Las muestras de las carpetas `marimba/`, `vibrafono/`, `xilofono/`, `glockenspiel/`, `clavecin/`,
`arpa/`, `mbira/` y `organo/`, para los presets de fábrica del mismo nombre.

- Origen: **Versilian Community Sample Library (VCSL)**, de Versilian Studios,
  https://github.com/sgossner/VCSL
- Licencia: **CC0 1.0** (dominio público), https://creativecommons.org/publicdomain/zero/1.0/
- Qué se tomó (2026-12-30): marimba «Outrigger» intensidad media; vibráfono con mazos blandos,
  capa 2; xilófono con mazos medianos, ff; glockenspiel intensidad media; clavecín con el registro
  de 8' hasta Sol#4 y el de 4' (una octava arriba) desde ahí; arpa de concierto, mf; la kalimba de
  Tanzania de VCSL, que aquí se llama Mbira. Cada archivo se llama como la nota que suena (en el
  xilófono, el glockenspiel y la kalimba VCSL los nombra una octava más abajo; se midió). En los
  presets el xilófono suena una octava y el glockenspiel dos bajo lo grabado.
- Qué se cambió: pasa altos bajo la fundamental (0,6 de ella); recorte a 3 ms antes del ataque, con
  2 ms de entrada; el final donde la nota cae 55 dB bajo su pico, con fundido; estéreo, 44,1 kHz y
  16 bits; una ganancia para todo el juego, salvo en el vibráfono, donde cada nota lleva su pico a
  −1 dBFS (en VCSL el Do5 viene 15 dB más fuerte que el Do3). La afinación medida de cada nota la
  corrige la capa del preset (la mbira está hasta medio semitono fuera del temperamento igual).
  De la mbira quedaron 10 de las 19 láminas: las otras 9 traían el zumbido de otras láminas más
  fuerte que la nota.
- El órgano de tubos (`organo/`): lo grabó **Simon Dalzell, de Ivy Audio** (invierno 2015-16); el
  Info.txt de VCSL dice que Versilian Studios da derecho a redistribuirlo y pide dar crédito a ambos.
  Manual fuerte (Man3Open), una nota cada tercera menor de Do1 a Do6. Cada archivo trae su loop
  (unos 8 s, con el empalme fundido en el archivo: 0,4 s) y la cola real de la sala al soltar;
  ganancia de +15 dB para todo el juego. Las posiciones del loop y del release van en el preset.
- Los vientos de VCSL (`saxo/`, `dulce/`), armados como los de VSCO (ver `vsco/LEEME.md`): tomas sin
  vibrato con loop y cola real, el vibrato medido en las tomas con vibrato, cada nota a una recta de
  6 dB del grave al agudo. Saxo tenor (Non-Vibrato, vl2), una nota cada tercera mayor de Sib2 a Mi6;
  vibrato 4,9 Hz, ±10,9 cents, ±1,4 dB. Flauta dulce contralto barroca (Sustain), de Fa4 a Mi6;
  vibrato 5,15 Hz, ±6,6 cents, ±2,4 dB. VCSL los nombra una octava bajo lo que suenan (se midió). Saxello (Non-Vibrato, vl2), de Sib3 a
  Mi6; vibrato 5,25 Hz, ±13,9 cents, ±0,9 dB.
- Más vientos de VCSL (2026-12-30), armados igual: flautas dulces barrocas soprano (`soprano/`, de Do5 a
  Do7, sin tomas con vibrato: lleva el de la contralto), tenor (`tenor/`, Do4–Do6; vibrato 5,6 Hz, ±7,9
  cents, ±2,6 dB) y bajo (`bajo/`, Fa#3–Re5; 5,45 Hz, ±15,1 cents, ±2,6 dB); la ocarina (`ocarina/`,
  La4–Do#6 sin el La5; 4,75 Hz, ±13,9 cents, ±2 dB) y la pequeña (`ocachica/`, La#5–Si6 sin el Mi6, con
  el vibrato de la otra). En la ocarina la altura se mueve a lo largo de la toma: el loop se
  busca en todo el sostenido. Las tomas sostenidas ya traen su final; los releases aparte de VCSL no
  se usaron.
- Las campanas de mano (`chimes/`, Hand Chimes, 2026-12-31): 13 de sus 19 notas, de Do3 a La#5, armadas
  como las percusiones (sin las tres que sonaban sucias ni las tres que no se dejaron medir).
- Los punteados (2026-12-31), armados como las percusiones; los tres suenan una octava sobre su nombre
  (se midió: la nota se repite a medio período) y así quedan en el teclado:
  - Dan tranh (`dantranh/`, Normal, mf): 13 de sus 15 notas, de Do#3 a Si5 (sin el Si1 y el Re#2 del
    nombre, que sonaban sucios).
  - Arpa folk (`arpafolk/`, Folk Harp, `v2`; Do5, Re5 y Fa#5 del nombre, `v3`): 27 notas, de Do2 a Fa#6
    (sin el La#4 ni el Sol#5 del nombre, que no dieron su altura).
  - Strumstick (`strumstick/`, Finger, `vl2`): 16 notas, de Fa#3 a La5 (sin el Re2 y el Mi2 del nombre,
    sucios).
  Se midió y no entró el salterio punteado (seis notas útiles, con ruido).
- Sostenidos que no son vientos (2026-12-31), armados con `sostenido.mjs` como los vientos (loop
  fundido en el archivo y su cola), una octava sobre su nombre (se midió):
  - Copas de vidrio (`copas/`, Wine Glasses, Sustains/Slow): las cuatro, Re#5, Fa#5, La#5 y Re6, con
    loops de 10 a 24 s. Las tomas terminan sin cola (0,03 s): el apagado lo pone la envolvente
    (1,5 s). Los releases aparte de VCSL no se usaron.
  - Salterio con arco (`salterio/`, LongBow): las once, de La#4 a Fa#6, con loops cortos (0,5 a 1,7 s)
    al final de cada arcada.
  - Didgeridoo (`didgeridoo/`, Sus2): una sola nota, Do#2 (69 Hz, medido), para todo el teclado.
