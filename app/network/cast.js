'use strict';
// Hablar con un Chromecast o una tele con Google Cast, sin nada de Google: encontrarla en la red de casa (mDNS) y decirle qué vídeo abrir
// (Cast v2, mensajes por TLS). El vídeo no pasa por aquí: se lo baja la tele. Solo se usa cuando se pide, desde windows/tv.js.
const dgram = require('dgram'),
  os = require('os'),
  tls = require('tls'),
  { EventEmitter } = require('events'),
  { deCasa } = require('./https');
const SERVICIO = '_googlecast._tcp.local',
  /// El reproductor de serie de Google Cast, que abre cualquier dirección.
  REPRODUCTOR = 'CC1AD845',
  NS = Object.fromEntries(
    Object.entries({
      conexion: 'tp.connection',
      latido: 'tp.heartbeat',
      aparato: 'receiver',
      medios: 'media',
    }).map(([k, v]) => [k, 'urn:x-cast:com.google.cast.' + v]),
  ),
  TOPE = 1 << 20;
const mandos = {
  destino: '224.0.0.251',
  puerto: 5353,
  busca: 4000,
  espera: 15000,
  /// Las redes por las que se pregunta: las de casa. Ni internet ni el túnel de una VPN.
  redes: () =>
    Object.entries(os.networkInterfaces())
      .filter(([n]) => !/^(tun|tap|wg|ppp|utun|docker|br-|veth|virbr)/.test(n))
      .flatMap(([, l]) => l)
      .filter(x => x.family === 'IPv4' && !x.internal && deCasa(x.address))
      .map(x => x.address),
  vale: ip => deCasa(ip) && !/^(127|0)\./.test(ip),
};

/// --- mDNS ---
const pregunta = () =>
  Buffer.concat([
    Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]),
    ...SERVICIO.split('.').map(t => Buffer.concat([Buffer.from([t.length]), Buffer.from(t)])),
    // PTR, y que contesten solo a quien pregunta.
    Buffer.from([0, 0, 12, 0x80, 1]),
  ]);
/// Un nombre, con sus saltos hacia atrás. Lo manda cualquiera de la red: ni bucles ni salirse.
function nombreDns(b, o) {
  const l = [];
  let fin = 0,
    saltos = 0;
  for (;;) {
    const n = b.readUInt8(o);
    if (n >= 0xc0) {
      fin ||= o + 2;
      if (++saltos > 20) throw Error('nombre sin fin');
      o = b.readUInt16BE(o) & 0x3fff;
    } else if (!n) return { t: l.join('.'), fin: fin || o + 1 };
    else {
      if (o + 1 + n > b.length || l.length > 40) throw Error('nombre roto');
      l.push(b.toString('utf8', o + 1, o + 1 + n));
      o += 1 + n;
    }
  }
}
/// Los aparatos que hay en una respuesta. `de`: la dirección de quien contesta.
function leeRespuesta(b, de) {
  const r = { ptr: [], srv: new Map(), txt: new Map(), a: new Map() };
  try {
    if (!(b.readUInt8(2) & 0x80)) return [];
    let o = 12;
    for (let i = b.readUInt16BE(4); i > 0; i--) o = nombreDns(b, o).fin + 4;
    for (let i = b.readUInt16BE(6) + b.readUInt16BE(8) + b.readUInt16BE(10); i > 0; i--) {
      const n = nombreDns(b, o),
        tipo = b.readUInt16BE(n.fin),
        d = n.fin + 10,
        fin = d + b.readUInt16BE(n.fin + 8),
        k = n.t.toLowerCase();
      if (fin > b.length) break;
      if (tipo === 12 && k === SERVICIO) r.ptr.push(nombreDns(b, d).t);
      if (tipo === 33) r.srv.set(k, { puerto: b.readUInt16BE(d + 4), en: nombreDns(b, d + 6).t.toLowerCase() });
      if (tipo === 1 && fin - d === 4) r.a.set(k, [...b.subarray(d, fin)].join('.'));
      if (tipo === 16) {
        const x = {};
        for (let q = d; q < fin; q += 1 + b[q]) {
          const [, c, v] = /^([^=]*)=(.*)$/s.exec(b.toString('utf8', q + 1, Math.min(fin, q + 1 + b[q]))) || [];
          if (c) x[c] = v;
        }
        r.txt.set(k, x);
      }
      o = fin;
    }
  } catch {} // Cortada o mal hecha: vale lo leído hasta ahí.
  const texto = t =>
    String(t || '')
      .replace(/[\x00-\x1f\x7f]/g, ' ')
      .trim()
      .slice(0, 60);
  return r.ptr.flatMap(n => {
    const k = n.toLowerCase(),
      s = r.srv.get(k),
      x = r.txt.get(k) || {},
      ip = [s && r.a.get(s.en), de].find(i => i && mandos.vale(i));
    if (!s || !ip || s.puerto < 1024) return [];
    return [
      {
        id: texto(x.id) || `${ip}:${s.puerto}`,
        nombre: texto(x.fn) || 'Tele',
        modelo: texto(x.md),
        ip,
        puerto: s.puerto,
      },
    ];
  });
}
/// Pregunta por la red y avisa de cada aparato según contesta. `corta` lo deja.
function busca(alVer) {
  const vistos = new Set(),
    abiertos = [];
  let acaba;
  const fin = new Promise(s => (acaba = s)),
    corta = () => {
      clearTimeout(reloj);
      for (const s of abiertos.splice(0)) s.close();
      acaba(vistos.size);
    },
    reloj = setTimeout(corta, mandos.busca);
  for (const red of mandos.redes()) {
    const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    abiertos.push(s);
    s.on('error', () => {});
    s.on('message', (b, { address }) => {
      for (const x of leeRespuesta(b, address))
        if (!vistos.has(x.id) && vistos.size < 50) {
          vistos.add(x.id);
          alVer(x);
        }
    });
    s.bind(0, red, () => {
      if (!abiertos.includes(s)) return;
      try {
        s.setMulticastInterface(red);
      } catch {}
      const manda = () => abiertos.includes(s) && s.send(pregunta(), mandos.puerto, mandos.destino, () => {});
      manda();
      setTimeout(manda, mandos.busca / 4); // Alguno está dormido y no oye la primera.
    });
  }
  return { fin, corta };
}

/// --- Cast v2: cuatro bytes con lo que ocupa y un mensaje de Protocol Buffers con seis campos ---
function numero(n) {
  const l = [];
  while (n > 127) {
    l.push((n & 127) | 128);
    n >>>= 7;
  }
  return Buffer.from([...l, n]);
}
const campo = (n, t) => {
  const b = Buffer.from(t);
  return Buffer.concat([Buffer.from([(n << 3) | 2]), numero(b.length), b]);
};
function mensaje({ de, a, ns, datos }) {
  const m = Buffer.concat([
      Buffer.from([8, 0]),
      campo(2, de),
      campo(3, a),
      campo(4, ns),
      Buffer.from([40, 0]),
      campo(6, JSON.stringify(datos)),
    ]),
    n = Buffer.alloc(4);
  n.writeUInt32BE(m.length);
  return Buffer.concat([n, m]);
}
function leeMensaje(b) {
  const r = {};
  let o = 0;
  const num = () => {
    let n = 0,
      x,
      i = 0;
    do {
      x = b.readUInt8(o++);
      n += (x & 127) * 2 ** (7 * i++);
    } while (x & 128 && i < 10);
    return n;
  };
  while (o < b.length) {
    const c = num();
    if (c % 8 === 0) num();
    else if (c % 8 === 2) {
      const n = num();
      if (o + n > b.length) throw Error('mensaje roto');
      r[Math.floor(c / 8)] = b.subarray(o, (o += n));
    } else throw Error('mensaje roto');
  }
  const t = i => (r[i] ? r[i].toString('utf8') : '');
  return { de: t(2), a: t(3), ns: t(4), datos: r[6] ? JSON.parse(t(6)) : {} };
}

/// Una tele con la que se está hablando. Avisa con `estado` y con `fin`.
class Tele extends EventEmitter {
  constructor(aparato) {
    super();
    this.aparato = aparato;
    this.pedidos = new Map();
    this.n = 0;
    this.yo = 'sender-ruster';
    this.estado = { pausa: false, t: 0, dura: 0, cuando: 0, va: false };
  }
  conecta() {
    return new Promise((si, no) => {
      // Las teles llevan un certificado hecho por ellas: no hay a quién preguntar si es bueno. Solo se les manda la dirección del vídeo.
      const s = (this.s = tls.connect({
          host: this.aparato.ip,
          port: this.aparato.puerto,
          rejectUnauthorized: false,
        })),
        reloj = setTimeout(() => this.cierra(Error('La tele no contesta')), mandos.espera);
      let resto = Buffer.alloc(0);
      s.once('secureConnect', () => {
        clearTimeout(reloj);
        this.manda('receiver-0', NS.conexion, { type: 'CONNECT' });
        this.oido = Date.now();
        this.latido = setInterval(() => {
          if (Date.now() - this.oido > 20000) return this.cierra(Error('La tele ha dejado de contestar'));
          this.manda('receiver-0', NS.latido, { type: 'PING' });
        }, 5000);
        si(this);
      });
      s.on('data', b => {
        this.oido = Date.now();
        resto = Buffer.concat([resto, b]);
        while (resto.length >= 4) {
          const n = resto.readUInt32BE(0);
          if (n > TOPE) return this.cierra(Error('La tele contesta algo que no se entiende'));
          if (resto.length < 4 + n) return;
          const m = resto.subarray(4, 4 + n);
          resto = resto.subarray(4 + n);
          try {
            this.llega(leeMensaje(m));
          } catch {} // Uno que no se entiende no estropea los demás.
        }
      });
      this.once('fin', e => {
        clearTimeout(reloj);
        no(e || Error('La tele ha cerrado'));
      });
      s.on('error', () => this.cierra(Error('No se puede hablar con la tele')));
      s.on('close', () => this.cierra(Error('La tele ha cerrado la conexión')));
    });
  }
  manda(a, ns, datos) {
    if (this.s && !this.s.destroyed) this.s.write(mensaje({ de: this.yo, a, ns, datos }));
  }
  /// Manda algo y espera su respuesta.
  pide(a, ns, datos) {
    const requestId = ++this.n;
    return new Promise((si, no) => {
      if (this.cerrada) return no(Error('La tele ha cerrado'));
      const reloj = setTimeout(() => {
        this.pedidos.delete(requestId);
        no(Error('La tele no contesta'));
      }, mandos.espera);
      this.pedidos.set(requestId, { si, no, reloj });
      this.manda(a, ns, { ...datos, requestId });
    });
  }
  llega({ de, ns, datos: d }) {
    if (!d || typeof d !== 'object') return;
    if (ns === NS.latido && d.type === 'PING') return this.manda(de, NS.latido, { type: 'PONG' });
    if (ns === NS.conexion && d.type === 'CLOSE' && de === this.sala) return this.cierra();
    const p = this.pedidos.get(d.requestId);
    if (p) {
      this.pedidos.delete(d.requestId);
      clearTimeout(p.reloj);
      p.si(d);
    }
    if (ns === NS.aparato && d.type === 'RECEIVER_STATUS') this.apps(d.status?.applications);
    if (ns === NS.medios && d.type === 'MEDIA_STATUS') this.medios(d.status?.[0]);
  }
  apps(l) {
    const x = (Array.isArray(l) ? l : []).find(x => x?.appId === REPRODUCTOR && x.transportId);
    if (x && !this.sala && this.pedida) {
      this.sala = String(x.transportId);
      this.sesion = String(x.sessionId);
      this.manda(this.sala, NS.conexion, { type: 'CONNECT' });
      this.emit('sala');
    } else if (this.sala && !x) this.cierra(); // Alguien ha puesto otra cosa en la tele.
  }
  medios(m) {
    if (!m) return;
    if (m.mediaSessionId !== undefined) this.medio = m.mediaSessionId;
    const e = this.estado;
    e.cuando = Date.now();
    e.t = +m.currentTime || 0;
    if (+m.media?.duration > 0) e.dura = +m.media.duration;
    e.pausa = m.playerState === 'PAUSED';
    e.va = m.playerState !== 'IDLE';
    this.emit('estado');
    if (m.playerState === 'IDLE' && m.idleReason && m.idleReason !== 'INTERRUPTED')
      this.cierra(m.idleReason === 'ERROR' ? Error('La tele no ha podido abrir ese vídeo') : null);
  }
  /// `x`: { url, tipo, titulo, t }. Abre el reproductor en la tele y le da la dirección.
  async pon({ url, tipo, titulo, t = 0 }) {
    this.pedida = true;
    let reloj;
    const sala = new Promise((si, no) => {
      this.once('sala', si);
      this.once('fin', e => no(e || Error('La tele ha cerrado')));
      reloj = setTimeout(no, mandos.espera, Error('La tele no abre su reproductor'));
    });
    sala.catch(() => {}).finally(() => clearTimeout(reloj));
    const l = await this.pide('receiver-0', NS.aparato, { type: 'LAUNCH', appId: REPRODUCTOR });
    if (l.type === 'LAUNCH_ERROR') throw Error('La tele no deja abrir su reproductor');
    await sala;
    const r = await this.pide(this.sala, NS.medios, {
      type: 'LOAD',
      autoplay: true,
      currentTime: Math.max(0, +t || 0),
      media: {
        contentId: url,
        contentType: tipo,
        streamType: 'BUFFERED',
        metadata: { metadataType: 0, title: String(titulo || '').slice(0, 200) },
      },
    });
    if (r.type !== 'MEDIA_STATUS') throw Error('La tele no ha podido abrir ese vídeo');
  }
  hace(type, mas) {
    if (this.medio === undefined) return Promise.resolve();
    return this.pide(this.sala, NS.medios, { type, mediaSessionId: this.medio, ...mas });
  }
  pausa(si) {
    return this.hace(si ? 'PAUSE' : 'PLAY');
  }
  va(t) {
    return this.hace('SEEK', { currentTime: Math.max(0, +t || 0) });
  }
  /// Lo quita de la tele y cierra.
  async para() {
    if (this.sesion)
      await Promise.race([
        this.pide('receiver-0', NS.aparato, { type: 'STOP', sessionId: this.sesion }).catch(() => {}),
        new Promise(s => setTimeout(s, 1500)),
      ]);
    this.cierra();
  }
  cierra(e = null) {
    if (this.cerrada) return;
    this.cerrada = true;
    clearInterval(this.latido);
    for (const p of this.pedidos.values()) {
      clearTimeout(p.reloj);
      p.no(e || Error('La tele ha cerrado'));
    }
    this.pedidos.clear();
    this.s?.destroy();
    this.emit('fin', e);
  }
}
/// Lo que sabe abrir ese reproductor, por el final de la dirección. Vacío si no es un archivo de vídeo o de música.
const TIPOS = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  m3u8: 'application/x-mpegURL',
  mpd: 'application/dash+xml',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
  flac: 'audio/flac',
};
function tipoDe(u) {
  try {
    const x = new URL(u);
    return (/^https?:$/.test(x.protocol) && TIPOS[/\.(\w+)$/.exec(x.pathname)?.[1].toLowerCase()]) || '';
  } catch {
    return '';
  }
}
module.exports = {
  mandos,
  busca,
  Tele,
  tipoDe,
  pregunta,
  leeRespuesta,
  mensaje,
  leeMensaje,
  NS,
  REPRODUCTOR,
  SERVICIO,
};
