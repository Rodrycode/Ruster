// Junta el sonido en trozos de un cuarto de segundo. Corre en el hilo del sonido.
class Trozos extends AudioWorkletProcessor {
  constructor() {
    super();
    this.b = new Float32Array(4096);
    this.n = 0;
  }
  process([[canal]]) {
    if (!canal) return true;
    this.b.set(canal, this.n);
    this.n += canal.length;
    if (this.n === this.b.length) {
      this.port.postMessage(this.b);
      this.n = 0;
    }
    return true;
  }
}
registerProcessor('trozos', Trozos);
