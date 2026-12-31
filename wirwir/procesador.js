// EL PROCESADOR DE WIRWIR (hilo de audio). Va como texto con `mandarConFunciones` junto con
// `nucleoWirwir`, `osciladorWirwir`, `filtroZWirwir` y `efectosWirwir`: tiene que bastarse solo.
//
// Recibe: las notas por MIDI (`wam-midi`: 0x90 encender, 0x80 apagar, CC 120/123 callar todo, CC 1 la rueda, 0xD0 y 0xA0 el aftertouch) y,
// por el puerto, lo que manda el nodo: { pz: 'muestra', m, canales, fm } (los canales ya
// decodificados), { pz: 'quitar', m }, { pz: 'inst', inst } (las zonas) y { pz: 'callar' }.
export function procesadorWirwir(moduleId, nucleo, oscilador, filtroZ, efectos) {
  const ambito = globalThis.webAudioModules.getModuleScope(moduleId);
  const { WamProcessor, WamParameterInfo } = ambito;
  const N = nucleo(oscilador, filtroZ, efectos);
  const ids = N.PARAMS.map((p) => p.id);

  class ProcesadorWirwir extends WamProcessor {
    constructor(options) {
      super(options);
      this._s = N.crear(sampleRate);
      this._p = {};
      for (const p of N.PARAMS) this._p[p.id] = p.defecto;
      this._tmpR = new Float32Array(128);
    }

    _generateWamParameterInfo() {
      const info = {};
      for (const p of N.PARAMS) {
        info[p.id] = new WamParameterInfo(p.id, {
          type: p.tipo || 'float',
          label: p.nombre,
          defaultValue: p.defecto,
          minValue: p.min,
          maxValue: p.max,
          units: p.unidad || '',
          choices: p.opciones,
        });
      }
      return info;
    }

    async _onMessage(message) {
      const d = message.data;
      if (d && d.pz) {
        if (d.pz === 'muestra') this._s.ponerMuestra(d.m, d.canales, d.fm);
        else if (d.pz === 'quitar') this._s.quitarMuestra(d.m);
        else if (d.pz === 'inst') this._s.ponerInstrumento(d.inst);
        else if (d.pz === 'callar') this._s.callar();
        else if (d.pz === 'vivo') {
          this._vivoSi = !!d.si;
          this._s.pedirVivo(this._vivoSi);
        }
        return;
      }
      return super._onMessage(message);
    }

    // El tempo del anfitrión (`wam-transport`): se le pasa al nodo, que es el que estira.
    _onTransport(datos) {
      const bpm = datos && Number(datos.tempo);
      if (bpm > 0 && bpm !== this._bpm) {
        this._bpm = bpm;
        this._s.tempo(bpm);
        this.port.postMessage({ pz: 'tempo', bpm });
      }
    }

    _onMidi(midi) {
      const b = midi && midi.bytes;
      if (!b) return;
      const tipo = b[0] & 0xf0;
      if (tipo === 0x90 && b[2] > 0) this._s.notaOn(b[1], b[2], this._p);
      else if (tipo === 0x80 || (tipo === 0x90 && b[2] === 0)) this._s.notaOff(b[1]);
      else if (tipo === 0xb0 && (b[1] === 120 || b[1] === 123)) this._s.callar();
      // (2026-11-30, para la matriz) la rueda de modulación y el aftertouch del canal y de cada nota
      else if (tipo === 0xb0) this._s.control(b[1], b[2]);
      else if (tipo === 0xd0) this._s.presion(b[1]);
      // (2026-12-01) la rueda de pitch: 14 bits, 8192 al medio
      else if (tipo === 0xe0) this._s.doblar((((b[2] << 7) | b[1]) - 8192) / 8192);
      else if (tipo === 0xa0) this._s.presion(b[2], b[1]);
    }

    _process(desde, hasta, inputs, outputs) {
      const sal = outputs[0];
      if (!sal || !sal.length) return;
      const I = this._parameterInterpolators;
      // (`_v` cuenta los cambios: así el corazón no relee lo de cada capa si nada cambió)
      let cambio = false;
      for (let k = 0; k < ids.length; k++) {
        const x = I[ids[k]].values[desde];
        if (this._p[ids[k]] !== x) {
          this._p[ids[k]] = x;
          cambio = true;
        }
      }
      if (cambio || this._p._v === undefined) this._p._v = (this._p._v || 0) + 1;
      const L = sal[0];
      // Con una sola salida, la oreja derecha va a un borrador y se suma a la izquierda.
      const R = sal[1] || this._tmpR;
      if (!sal[1]) this._tmpR.fill(0);
      this._s.procesar(L, R, desde, hasta, this._p);
      if (!sal[1]) for (let i = desde; i < hasta; i++) L[i] = 0.5 * (L[i] + R[i]);
      // en vivo (2026-11-30): cada ~43 ms, lo que suena, si la carátula lo pidió
      if (this._vivoSi) {
        this._cuentaVivo = (this._cuentaVivo || 0) + (hasta - desde);
        if (this._cuentaVivo >= 2048) {
          this._cuentaVivo = 0;
          const v = this._s.vivo();
          if (v || this._vivoAntes) this.port.postMessage({ pz: 'vivo', v });
          this._vivoAntes = !!v;
        }
      }
    }
  }

  try {
    registerProcessor(moduleId, ProcesadorWirwir);
  } catch (e) {
    // ya estaba registrado
  }
}
