# Vientos de VSCO 2 CE

Las muestras de las carpetas de vientos (`flauta/`, `clarinete/`, `oboe/`, `trombon/`, `tuba/`, `piccolo/`), para los presets de fábrica del mismo nombre.

- Origen: **VSCO 2: Community Edition**, de Versilian Studios, https://github.com/sgossner/VSCO-2-CE
- Licencia: **CC0 1.0** (dominio público), https://creativecommons.org/publicdomain/zero/1.0/
  (su Readme pide no vender las muestras sueltas y dar crédito a Versilian Studios).
- Qué se tomó (2026-12-30): las tomas sostenidas **sin vibrato**; el vibrato lo ponen los vaivenes
  del preset, con velocidad y profundidad medidas en las tomas con vibrato de VSCO.
  - Flauta traversa: `susNV`, capa `v1` (el Mi5 de `v2`), una nota cada tercera mayor de Do4 a Do7.
    VSCO nombra los archivos una octava bajo lo que suena; se midió. Vibrato medido: 5,15 Hz,
    ±7,6 cents de altura, ±2 dB de volumen.
  - Clarinete: `susLong`, capa `v2`, una nota cada tercera mayor de Re3 a Re6 (nombrados una octava
    abajo). Sin vibrato. El Fa#5 queda fuera (no suena donde dice). Piso de sala unos 50 dB bajo el pico.
  - Oboe: `Sus`, capa `v3`, una nota cada tercera mayor de Sib3 a Fa6 (nombrados una octava abajo).
    Vibrato medido: 4,7 Hz, ±5,2 cents, ±2 dB.
  - Trombón tenor: `sus`, capa `v2`, de Sib1 (pedal) a Fa4. Vibrato: 4,75 Hz, ±9,7 cents, ±1,7 dB.
  - Tuba: `sus`, capa `v2` (Re4, `v1`), de Sib1 a Re4. Sin vibrato.
  - Píccolo: `Sus`, cinco notas de Sol5 a Sol7. VSCO no trae tomas con vibrato del píccolo: lleva
    el de la flauta traversa.
  Todos nombrados una octava bajo lo que suenan (se midió).
- El piano vertical (`vertical/`): «Upright Nr1», mf, un Do y un Sol por octava de Do1 a Sol7 (estos sí
  se llaman como suenan), armado como las percusiones de VCSL (ver `vcsl/LEEME.md`).
- Los pizzicatos (2026-12-31), armados igual: violín solo (`violinpizz/`, `LLVln_Pizz`, f, RR1), 11
  notas de Sol3 a La6, nombradas como suenan (sin el Do5, sucio); viola de sección (`violapizz/`,
  `ViolaEns_pizz`, v2, rr1), 7 notas de Do3 a Sol5, nombradas una octava bajo lo que suenan. El chelo de
  sección (`pizzT`) sonaba sucio en todas sus notas y el contrabajo solo no dio su altura en la mitad:
  no entraron.
- Nivel: cada nota se lleva a una recta que sube 6 dB del grave al agudo (en VSCO la flauta tenía 35 dB
  entre el Do4 y el Do7).
- Qué se cambió: recorte a 3 ms antes del ataque, con 2 ms de entrada; el loop (unos 8 s, con el
  empalme fundido en el archivo: 0,3 s, en el punto que mejor se parece) y la cola real al soltar;
  80 ms de fundido al final; estéreo, 44,1 kHz, 16 bits; una ganancia para todo el juego. Las
  posiciones del loop y del release van en el preset.
