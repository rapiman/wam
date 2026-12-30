# Piano 12bit

Las muestras del preset de fábrica «Piano 12bit» de Wirwir.

- Origen: **Salamander Grand Piano V3** (Yamaha C5), de **Alexander Holm**, tal como lo publica
  sfzinstruments en https://github.com/sfzinstruments/SalamanderGrandPiano
- Licencia: **Creative Commons Atribución 3.0** (CC-BY-3.0),
  https://creativecommons.org/licenses/by/3.0/
- Sirven también al preset «Piano» (carpeta `../piano/`, las mismas notas en estéreo, 48 kHz y
  16 bits, sin bajar a 12 bits).
- Qué se tomó: la capa de intensidad 8 de 16 (mf), una nota cada tercera menor, de La0 a Do8
  (30 notas; cada archivo se llama como su nota: `a0`, `c1`, `ds1` = Re#1, `fs1` = Fa#1…).
- Qué se cambió (2026-12-30): pasa altos a 24 Hz para quitar el DC; recorte a 3 ms antes del
  ataque, con 2 ms de entrada; el final donde la nota cae 60 dB bajo su pico (a lo más de 14 s en
  el La0 a 4 s en las agudas), con 300 ms de salida; una sola ganancia para todo el juego; mono,
  22 050 Hz y 12 bits (el `acrusher` de ffmpeg), y en el La0 una muestra suelta en cero que dejaba
  el `acrusher`, reemplazada por el promedio de sus vecinas.
