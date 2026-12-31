// LOS DOS EFECTOS DE WIRWIR (2026-12-30; JP: «¿podemos agregarle dos canales de efecto como el korg?»,
// «los 2 efx basados en el korg m1»). Como en el M1, van al final de todo el instrumento, después de las
// voces y la distorsión: FX 1 y FX 2, cada uno con su tipo y su mezcla, uno tras otro (Serie) o los dos
// sobre lo mismo (Paralelo). Se guardan con el preset, como los demás parámetros.
//
// Solo cuentas, igual que el corazón: va como texto al hilo de audio y tiene que bastarse solo.
//
// Los tipos (de los del M1, los que más usan sus sonidos):
// - Salón y Cuarto: reverberación. Cuatro difusores y ocho líneas de atraso que se realimentan entre
//   todas (matriz de Householder), cada una con la ganancia que la deja 60 dB abajo en «Largo» y los
//   agudos quitados según «Brillo». «Retardo» es lo que tarda en partir.
// - Eco y Eco cruzado: un atraso por oreja con realimentación; en el cruzado, las repeticiones van
//   saltando de una oreja a la otra.
// - Chorus: el del M1 («Stereo Chorus 1»), una copia atrasada cuyo atraso sube y baja en triángulo, al
//   revés en cada oreja: mientras en una suena apenas más aguda, en la otra suena más grave. Medido en
//   «Mono Synth».
// - Flanger: lo mismo con atraso corto y realimentación, un cuarto de vuelta entre las orejas.
// - Phaser: ocho filtros «pasa todo» cuyo centro (800 Hz) sube y baja.
// - Trémolo: el volumen sube y baja, al revés en cada oreja (pasea el sonido).
//
// Con los dos en «Apagado» no se toca nada: el sonido queda idéntico, muestra por muestra.
export function efectosWirwir() {
  const TIPOS_FX = ['Apagado', 'Salón', 'Cuarto', 'Eco', 'Eco cruzado', 'Chorus', 'Flanger', 'Phaser', 'Trémolo'];
  const CONEXIONES = ['Serie', 'Paralelo'];
  // qué perillas usa cada tipo (las demás no hacen nada y la carátula las esconde)…
  const USA = [[], ['l', 'r', 'b', 'm'], ['l', 'r', 'b', 'm'], ['r', 'f', 'b', 'm'], ['r', 'f', 'b', 'm'], ['r', 'p', 'v', 'm'], ['r', 'p', 'v', 'f', 'm'], ['p', 'v', 'f', 'm'], ['p', 'v', 'm']];
  // … y los valores con que parte al elegirlo en la carátula
  const PARTIDA = [
    {},
    { l: 2.4, r: 20, b: 6000, m: 25 },
    { l: 0.9, r: 5, b: 7000, m: 25 },
    { r: 375, f: 35, b: 6000, m: 30 },
    { r: 250, f: 45, b: 6000, m: 30 },
    { r: 10, p: 60, v: 0.3, m: 40 },
    { r: 3, p: 80, v: 0.2, f: 50, m: 50 },
    { p: 60, v: 0.4, f: 30, m: 50 },
    { p: 70, v: 4, m: 100 },
  ];
  const fx = (n) => [
    { id: `fx${n}t`, nombre: `FX ${n}: Tipo`, corto: 'Tipo', grupo: `fx${n}`, tipo: 'choice', opciones: TIPOS_FX, defecto: 0, min: 0, max: TIPOS_FX.length - 1 },
    { id: `fx${n}l`, nombre: `FX ${n}: Largo`, corto: 'Largo', grupo: `fx${n}`, min: 0.2, max: 10, defecto: 2.4, unidad: 's', paso: 0.01, dec: 2, log: true },
    { id: `fx${n}r`, nombre: `FX ${n}: Retardo`, corto: 'Retardo', grupo: `fx${n}`, min: 0.5, max: 1000, defecto: 10, unidad: 'ms', paso: 0.1, dec: 1, log: true },
    { id: `fx${n}p`, nombre: `FX ${n}: Profundidad`, corto: 'Profundidad', grupo: `fx${n}`, min: 0, max: 100, defecto: 60, unidad: '%', paso: 1 },
    { id: `fx${n}v`, nombre: `FX ${n}: Velocidad`, corto: 'Velocidad', grupo: `fx${n}`, min: 0.03, max: 15, defecto: 0.3, unidad: 'Hz', paso: 0.01, dec: 2, log: true },
    { id: `fx${n}f`, nombre: `FX ${n}: Realimentación`, corto: 'Realimentación', grupo: `fx${n}`, min: -95, max: 95, defecto: 35, unidad: '%', paso: 1 },
    { id: `fx${n}b`, nombre: `FX ${n}: Brillo`, corto: 'Brillo', grupo: `fx${n}`, min: 500, max: 20000, defecto: 6000, unidad: 'Hz', paso: 1, log: true },
    { id: `fx${n}m`, nombre: `FX ${n}: Mezcla`, corto: 'Mezcla', grupo: `fx${n}`, min: 0, max: 100, defecto: 30, unidad: '%', paso: 1 },
  ];
  const PARAMS = [{ id: 'fxr', nombre: 'Conexión de los efectos', corto: 'Conexión', grupo: 'fx', tipo: 'choice', opciones: CONEXIONES, defecto: 0, min: 0, max: 1 }, ...fx(1), ...fx(2)];

  const entre = (x, a, b) => Math.min(b, Math.max(a, x));
  const nada = (x) => (x > -1e-15 && x < 1e-15 ? 0 : x);
  const triangulo = (u) => 1 - 4 * Math.abs(u - Math.floor(u) - 0.5); // de −1 a 1

  // Un efecto: calcula SOLO lo mojado, en `sI`/`sD`; la mezcla la hace quien llama.
  const crearFx = (fm) => {
    let LARGO = 1;
    while (LARGO < 1.1 * fm) LARGO *= 2;
    const MASC = LARGO - 1;
    let lI = null;
    let lD = null;
    let w = 0;
    let vuelta = 0;
    let atraso = -1; // el atraso en muestras, que llega de a poco a lo pedido
    let fI = 0;
    let fD = 0;
    let tipo = 0;
    // el phaser
    const ETAPAS = 8;
    const px = new Float64Array(ETAPAS * 2);
    const py = new Float64Array(ETAPAS * 2);
    let uI = 0;
    let uD = 0;
    let aI = 0;
    let aD = 0;
    let falta = 0;
    // la reverberación: los atrasos, en ms (sin medidas en común)
    const MS = [31.7, 37.1, 41.3, 47.9, 53.3, 59.9, 67.1, 73.7];
    const DIF = [4.7, 3.6, 12.7, 9.3];
    let red = null;
    const armarRed = (cuarto) => {
      const k = cuarto ? 0.45 : 1;
      red = {
        cuarto,
        l: MS.map((x) => new Float32Array(Math.max(8, Math.round((x * k * fm) / 1000)))),
        i: new Int32Array(8),
        z: new Float64Array(8),
        y: new Float64Array(8),
        g: new Float64Array(8),
        dl: [0, 1].flatMap((o) => DIF.map((x) => new Float32Array(Math.max(4, Math.round((x * (o ? 1.07 : 1) * (cuarto ? 0.7 : 1) * fm) / 1000))))),
        di: new Int32Array(8),
        largo: -1,
      };
    };
    const limpiar = () => {
      if (lI) {
        lI.fill(0);
        lD.fill(0);
      }
      px.fill(0);
      py.fill(0);
      uI = uD = fI = fD = 0;
      atraso = -1;
      falta = 0;
      red = null;
    };
    const leer = (l, d) => {
      const pos = w - d;
      const k = Math.floor(pos);
      const f = pos - k;
      return l[k & MASC] * (1 - f) + l[(k + 1) & MASC] * f;
    };
    const difundir = (x, o) => {
      for (let k = o; k < o + 4; k++) {
        const l = red.dl[k];
        const j = red.di[k];
        const a = l[j];
        const g = k - o < 2 ? 0.75 : 0.625;
        const e = nada(x - g * a);
        l[j] = e;
        red.di[k] = j + 1 === l.length ? 0 : j + 1;
        x = a + g * e;
      }
      return x;
    };

    return {
      limpiar,
      mojar(eI, eD, sI, sD, desde, hasta, q) {
        if (q.t !== tipo) {
          tipo = q.t;
          limpiar();
        }
        if (!lI) {
          lI = new Float32Array(LARGO);
          lD = new Float32Array(LARGO);
        }
        const kb = q.b >= 18000 ? 1 : 1 - Math.exp((-2 * Math.PI * entre(q.b, 100, 20000)) / fm);
        const fb = entre(q.f / 100, -0.95, 0.95);
        const prof = entre(q.p / 100, 0, 1);
        // el flanger y el phaser: mientras más realimentación, más resuenan; se baja lo que entra para que el
        // volumen no se dispare
        const baja = tipo === 6 || tipo === 7 ? Math.pow(1 - fb * fb, 0.75) : 1;
        const paso = entre(q.v, 0.01, 40) / fm;
        const tope = tipo === 5 ? 50 : tipo === 6 ? 20 : 1000;
        const meta = Math.max(1, (entre(q.r, 0.1, tope) * fm) / 1000);
        if (atraso < 0) atraso = meta;
        const va = 1 - Math.exp(-1 / (0.05 * fm));

        if (tipo === 1 || tipo === 2) {
          if (!red || red.cuarto !== (tipo === 2)) armarRed(tipo === 2);
          const R = red;
          if (R.largo !== q.l) {
            R.largo = q.l;
            for (let k = 0; k < 8; k++) R.g[k] = Math.pow(10, (-3 * R.l[k].length) / (entre(q.l, 0.1, 20) * fm));
          }
          for (let i = desde; i < hasta; i++) {
            atraso += (meta - atraso) * va;
            lI[w] = eI[i];
            lD[w] = eD[i];
            const xI = difundir(leer(lI, atraso), 0);
            const xD = difundir(leer(lD, atraso), 4);
            w = (w + 1) & MASC;
            let s = 0;
            for (let k = 0; k < 8; k++) {
              const a = R.l[k][R.i[k]];
              R.z[k] = nada(R.z[k] + (a - R.z[k]) * kb);
              R.y[k] = R.z[k] * R.g[k];
              s += R.y[k];
            }
            s *= 0.25;
            for (let k = 0; k < 8; k++) {
              const l = R.l[k];
              l[R.i[k]] = nada((k & 1 ? xD : xI) * 0.5 + R.y[k] - s);
              R.i[k] = R.i[k] + 1 === l.length ? 0 : R.i[k] + 1;
            }
            const y = R.y;
            sI[i] = 0.7 * (y[0] - y[2] + y[4] - y[6] + 0.5 * (y[1] - y[5]));
            sD[i] = 0.7 * (y[1] - y[3] + y[5] - y[7] + 0.5 * (y[2] - y[6]));
          }
          return;
        }
        if (tipo === 3 || tipo === 4) {
          const cruz = tipo === 4;
          for (let i = desde; i < hasta; i++) {
            atraso += (meta - atraso) * va;
            const a = leer(lI, atraso);
            const b = leer(lD, atraso);
            fI = nada(fI + (a - fI) * kb);
            fD = nada(fD + (b - fD) * kb);
            if (cruz) {
              // todo entra por la izquierda y va rebotando
              lI[w] = 0.5 * (eI[i] + eD[i]) + fb * fD;
              lD[w] = fI;
            } else {
              lI[w] = eI[i] + fb * fI;
              lD[w] = eD[i] + fb * fD;
            }
            w = (w + 1) & MASC;
            sI[i] = fI;
            sD[i] = fD;
          }
          return;
        }
        if (tipo === 5 || tipo === 6) {
          const re = tipo === 6 ? fb : 0;
          const lado = tipo === 5 ? 0.5 : 0.25;
          for (let i = desde; i < hasta; i++) {
            atraso += (meta - atraso) * va;
            const am = atraso * 0.9 * prof;
            const a = leer(lI, Math.max(1, atraso + am * triangulo(vuelta)));
            const b = leer(lD, Math.max(1, atraso + am * triangulo(vuelta + lado)));
            vuelta += paso;
            if (vuelta >= 1) vuelta -= 1;
            lI[w] = nada(baja * eI[i] + re * a);
            lD[w] = nada(baja * eD[i] + re * b);
            w = (w + 1) & MASC;
            sI[i] = a;
            sD[i] = b;
          }
          return;
        }
        if (tipo === 7) {
          const coef = (u) => {
            const x = Math.tan((Math.PI * entre(800 * Math.pow(2, 2.5 * prof * Math.sin(2 * Math.PI * u)), 20, 0.45 * fm)) / fm);
            return (x - 1) / (x + 1);
          };
          for (let i = desde; i < hasta; i++) {
            if (falta <= 0) {
              aI = coef(vuelta);
              aD = coef(vuelta + 0.25);
              falta = 8;
            }
            falta -= 1;
            vuelta += paso;
            if (vuelta >= 1) vuelta -= 1;
            let l = baja * eI[i] + fb * uI;
            let r = baja * eD[i] + fb * uD;
            for (let j = 0; j < ETAPAS * 2; j += 2) {
              const a = aI * l + px[j] - aI * py[j];
              px[j] = l;
              py[j] = l = nada(a);
              const b = aD * r + px[j + 1] - aD * py[j + 1];
              px[j + 1] = r;
              py[j + 1] = r = nada(b);
            }
            uI = l;
            uD = r;
            sI[i] = l;
            sD[i] = r;
          }
          return;
        }
        // el trémolo
        for (let i = desde; i < hasta; i++) {
          const s = 0.5 * Math.sin(2 * Math.PI * vuelta);
          vuelta += paso;
          if (vuelta >= 1) vuelta -= 1;
          sI[i] = eI[i] * (1 - prof * (0.5 - s));
          sD[i] = eD[i] * (1 - prof * (0.5 + s));
        }
      },
    };
  };

  const crear = (fm) => {
    const F = [crearFx(fm), crearFx(fm)];
    const Q = [1, 2].map((n) => ({ ids: ['t', 'l', 'r', 'p', 'v', 'f', 'b', 'm'].map((c) => [c, `fx${n}${c}`]), t: 0, m: -1 }));
    const DEF = {};
    for (const p of PARAMS) DEF[p.id] = p.defecto;
    let mI = [new Float32Array(128), new Float32Array(128)];
    let mD = [new Float32Array(128), new Float32Array(128)];
    const vm = 1 - Math.exp(-1 / (0.01 * fm));
    let callado = 0; // cuántas muestras van sin que entre ni salga nada
    let borrar = 0; // al callar todo: lo mojado se va en 60 ms y se borran las colas

    // Pasa los efectos por `sL`/`sR` ahí mismo, entre `desde` y `hasta`.
    const procesar = (sL, sR, desde, hasta, p) => {
      let hay = false;
      for (const q of Q) {
        const antes = q.t;
        const m = q.m;
        for (const [c, id] of q.ids) q[c] = p && Number.isFinite(p[id]) ? p[id] : DEF[id];
        q.t = entre(Math.round(q.t), 0, TIPOS_FX.length - 1);
        q.meta = entre(q.m / 100, 0, 1);
        // (la mezcla llega de a poco; al prenderlo o cambiar de tipo, parte en lo pedido)
        q.m = antes === q.t && m >= 0 ? m : q.meta;
        if (q.t > 0) hay = true;
      }
      if (!hay) return;
      if (borrar > 0) {
        borrar -= hasta - desde;
        if (borrar <= 0) for (const f of F) f.limpiar();
        else for (const q of Q) q.meta = 0;
      }
      let pico = 0;
      for (let i = desde; i < hasta; i++) pico = Math.max(pico, Math.abs(sL[i]), Math.abs(sR[i]));
      // en silencio, y con la cola ya apagada, no se calcula nada
      if (pico > 1e-7) callado = 0;
      else if (callado > 2 * fm) return;
      if (mI[0].length < hasta) {
        mI = mI.map(() => new Float32Array(hasta));
        mD = mD.map(() => new Float32Array(hasta));
      }
      const paralelo = Math.round(p && Number.isFinite(p.fxr) ? p.fxr : 0) === 1 && Q[0].t > 0 && Q[1].t > 0;
      if (paralelo) {
        for (const k of [0, 1]) F[k].mojar(sL, sR, mI[k], mD[k], desde, hasta, Q[k]);
        for (let i = desde; i < hasta; i++) {
          const a = (Q[0].m += (Q[0].meta - Q[0].m) * vm);
          const b = (Q[1].m += (Q[1].meta - Q[1].m) * vm);
          const seco = Math.max(0, 1 - a - b);
          sL[i] = sL[i] * seco + mI[0][i] * a + mI[1][i] * b;
          sR[i] = sR[i] * seco + mD[0][i] * a + mD[1][i] * b;
        }
      } else {
        for (const k of [0, 1]) {
          const q = Q[k];
          if (q.t === 0) continue;
          F[k].mojar(sL, sR, mI[k], mD[k], desde, hasta, q);
          for (let i = desde; i < hasta; i++) {
            const a = (q.m += (q.meta - q.m) * vm);
            sL[i] = sL[i] * (1 - a) + mI[k][i] * a;
            sR[i] = sR[i] * (1 - a) + mD[k][i] * a;
          }
        }
      }
      let sale = 0;
      for (let i = desde; i < hasta; i++) sale = Math.max(sale, Math.abs(sL[i]), Math.abs(sR[i]));
      callado = pico <= 1e-7 && sale <= 1e-6 ? callado + (hasta - desde) : 0;
    };
    const callar = () => {
      borrar = Math.round(0.06 * fm);
    };
    return { procesar, callar };
  };

  return { TIPOS_FX, CONEXIONES, USA_FX: USA, PARTIDA_FX: PARTIDA, PARAMS, crear };
}
