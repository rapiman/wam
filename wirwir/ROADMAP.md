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

- `multi.mjs <config.json>`: recorta, filtra, mide la afinación (autocorrelación o FFT) y escribe las
  muestras y su `info.json`. Las configuraciones son los `*-vcsl.json`.
- `oir-preset.mjs <nombre> <wav>`: toca la frase de prueba con un preset de fábrica y sugiere `vol`.
- `medir-presets.mjs`: el volumen de todos los presets con audios.
- `fm.mjs`, `nota-preset.mjs`: una nota sola. `pegada.mjs`, `parciales.mjs`, `suciedad.mjs`,
  `pico-f.mjs`, `clics.mjs`, `piso.mjs`: análisis.
- `salamander.mjs`, `epoca.mjs`, `arreglar-epoca.mjs`: el piano.

## Ahora: instrumentos sostenidos (decidido 2026-12-30)

Necesitan lo que las percusiones no: un **loop** limpio en cada muestra (`lIni…lFin`, con cruce) y
el **release real de la muestra** (`lFin…fin`, suena al soltar; el diseño de la capa ya lo tiene).

1. **Órgano de tubos** (VCSL, Pipe Organ). El primero: el loop más fácil de lograr limpio, para
   afinar el método (buscar el loop, el cruce, el release) antes de los vientos.
2. **Vientos, todos:**
   - de VCSL: flautas dulces barrocas (soprano, alto, tenor, bajo), ocarina, armónicas Hohner, saxo
     tenor, saxello, órgano renacentista;
   - de VSCO 2 CE: trompeta, trombón, flauta traversa, clarinete (revisar qué trae y su licencia
     antes de bajar).
3. **Sin vibrato:** usar las muestras sin vibrato y poner el vibrato con el LFO de Wirwir. La
   velocidad y la profundidad del LFO se **calculan** midiendo las versiones con vibrato de cada
   instrumento (Hz y cents), no a oído.
4. **Release:** el final real de la grabación en cada muestra, no solo el apagado de la envolvente.

Cada instrumento: prueba en WAV → JP aprueba → preset de fábrica con volumen igualado, LEEME de
la fuente, README (créditos), DISENO, CHANGELOG, traducciones → commit y push.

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
