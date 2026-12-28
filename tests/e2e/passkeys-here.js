// Las passkeys guardadas en este equipo: crear, entrar, el PIN y, sobre todo, lo que no se puede hacer.
require('./harness')(async ({ R, ok, dor, hasta, pag, panel, foto, va, mira, caja, U }) => {
  const S = U + '/',
    PIN = 'gato-azul-7';
  const p = await va(S);
  const pide = (k, o = {}) =>
    p.evaluate(
      ([k, o]) => {
        const b = t => new TextEncoder().encode(t),
          d = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)),
          c = new AbortController();
        window.corta = () => c.abort();
        window.fin = window.cred = null;
        const ids = (o.ids || []).map(id => ({ type: 'public-key', id: d(id) }));
        const publicKey =
          k === 'get'
            ? { challenge: b('reto-de-prueba'), rpId: 'localhost', userVerification: 'required', allowCredentials: ids }
            : {
                challenge: b('reto-de-prueba'),
                rp: { id: 'localhost', name: 'x' },
                user: { id: b(o.quien || 'ana'), name: o.quien || 'ana', displayName: o.quien || 'ana' },
                pubKeyCredParams: [{ type: 'public-key', alg: o.alg || -7 }],
                excludeCredentials: ids,
                authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
              };
        navigator.credentials[k]({ publicKey, signal: c.signal }).then(
          r => {
            window.cred = r;
            window.fin = 'bien';
          },
          e => {
            window.fin = e.name;
          },
        );
      },
      [k, o],
    );
  const fin = () => hasta(() => p.evaluate(() => window.fin), 9000),
    pone = () => panel.evaluate(() => document.body.innerText),
    dice = t => hasta(async () => (await pone()).includes(t)),
    pulsa = t => panel.locator(`button:text-is("${t}"), label:has-text("${t}")`).first().click(),
    escribe = async (...l) => {
      const i = panel.locator('input[type=password]');
      await hasta(async () => (await i.count()) === l.length);
      // El panel pone el foco un momento después de abrirse. Tecleando antes, el Intro se puede perder.
      await hasta(() => panel.evaluate(() => document.activeElement?.type === 'password'));
      for (const [n, t] of l.entries()) await i.nth(n).fill(t);
      await i.last().press('Enter');
    },
    quitado = () => hasta(() => R(() => ![...R.V.ventanas][0].actual.pedidos.length));

  ok(
    'hay llavero en la prueba',
    await R(() => process.mainModule.require(process.env.APP + '/storage/passkeys.js').posible()),
  );
  ok(
    'las webs saben que se puede',
    await p.evaluate(() => PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()),
  );
  await pide('get');
  ok(
    'sin ninguna guardada, no la ofrece',
    (await dice('Entrar en localhost')) && !(await pone()).includes('de este equipo'),
  );
  await pulsa('Cancelar');
  await fin();

  await pide('create');
  ok('ofrece guardarla', await dice('Guardar en este equipo'));
  await dor(300);
  await caja('guardar');
  await mira('guardar', panel);
  foto('guardar');
  await pulsa('Guardar en este equipo');
  ok('la primera vez se elige el PIN', await dice('Elige un PIN'));
  await escribe('123', '123');
  ok('corto no vale', await dice('al menos 6'));
  await escribe(PIN, 'otra-cosa');
  ok('tienen que coincidir', await dice('No coinciden'));
  await dor(200);
  await mira('PIN nuevo', panel);
  foto('pin-nuevo');
  await escribe(PIN, PIN);
  ok('la guarda', (await fin()) === 'bien', await fin());
  ok('y se quita el aviso', await quitado());
  const forma = await p.evaluate(async () => {
    const c = window.cred,
      k = await crypto.subtle.importKey(
        'spki',
        c.response.getPublicKey(),
        { name: 'ECDSA', namedCurve: 'P-256' },
        true,
        ['verify'],
      );
    window.clave = k;
    return {
      tipo: c instanceof PublicKeyCredential && c.response instanceof AuthenticatorAttestationResponse,
      id: c.id,
      largo: c.rawId.byteLength,
      j: c.toJSON().response.transports[0],
      u: JSON.parse(new TextDecoder().decode(c.response.clientDataJSON)),
    };
  });
  ok('con la forma de siempre', forma.tipo && forma.largo === 32 && forma.j === 'internal', forma);
  ok('la dirección es la de verdad', forma.u.origin === U && forma.u.type === 'webauthn.create', forma.u);

  await pide('create', { quien: 'luis', ids: [forma.id] });
  await dice('Guardar en este equipo');
  await pulsa('Guardar en este equipo');
  ok('después solo pide el PIN', await dice('Escribe el PIN'));
  await escribe(PIN);
  ok('no la repite si la web dice que ya está', (await fin()) === 'InvalidStateError', await fin());

  await pide('get', { ids: [forma.id] });
  ok('ofrece usarla', await dice('Usar la de este equipo'));
  await pulsa('Usar la de este equipo');
  await dice('Escribe el PIN');
  await escribe('no es este');
  ok('con otro PIN no entra', await dice('Ese no es el PIN'));
  await dor(200);
  foto('pin');
  await escribe(PIN);
  ok('con el suyo, sí', (await fin()) === 'bien', await fin());
  ok(
    'la firma es buena',
    await p.evaluate(async () => {
      const r = window.cred.response,
        a = new Uint8Array(r.authenticatorData),
        h = new Uint8Array(await crypto.subtle.digest('SHA-256', r.clientDataJSON)),
        s = new Uint8Array(r.signature),
        // De DER a los 64 octetos que pide el navegador.
        n = (i, l) => {
          const x = [...s.slice(i, i + l)].slice(-32);
          return [...Array(32 - x.length).fill(0), ...x];
        },
        l = s[3];
      return crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        window.clave,
        new Uint8Array([...n(4, l), ...n(6 + l, s[5 + l])]),
        new Uint8Array([...a, ...h]),
      );
    }),
  );

  await pide('get', { ids: ['AAAA'] });
  ok(
    'si la web pide otra, no ofrece esta',
    (await dice('Entrar en localhost')) && !(await pone()).includes('de este equipo'),
  );
  await pulsa('Cancelar');
  await fin();
  await pide('create', { alg: -257 });
  ok('ni guarda de un tipo que no sabe', (await dice('Crear una passkey')) && !(await pone()).includes('Guardar en'));
  await pulsa('Cancelar');
  await fin();

  await pide('get');
  await dice('Usar la de este equipo');
  await pulsa('Usar la de este equipo');
  await dice('Escribe el PIN');
  const fallos = () =>
    R(() => JSON.parse(process.mainModule.require('fs').readFileSync(process.env.DATA_DIR + '/passkeys.json')).fallos);
  await p.evaluate(() => window.corta());
  ok(
    'si la web lo corta con el PIN a medias, se quita',
    (await fin()) === 'AbortError' && (await quitado()),
    await fin(),
  );
  ok('y no cuenta como un intento', (await fallos()) === 0, await fallos());
  // Lo que se sigue tecleando es el PIN: la página no lo recibe.
  await p.evaluate(() => {
    window.teclas = '';
    addEventListener('keydown', e => (window.teclas += e.key), true);
  });
  const teclea = k =>
    R((_, k) => {
      const wc = [...R.V.ventanas][0].wc;
      wc.focus();
      for (const type of ['keyDown', 'char', 'keyUp']) wc.sendInputEvent({ type, keyCode: k });
    }, k);
  await pide('get');
  await dice('Usar la de este equipo');
  await pulsa('Usar la de este equipo');
  await dice('Escribe el PIN');
  await p.evaluate(() => window.corta());
  await quitado();
  for (const k of ['a', 'z', 'u', 'l']) {
    await teclea(k);
    await dor(250);
  }
  ok(
    'ni recibe el final del PIN',
    (await p.evaluate(() => window.teclas)) === '',
    await p.evaluate(() => window.teclas),
  );
  await dor(900);
  await teclea('s');
  ok('al parar, las teclas vuelven', await hasta(() => p.evaluate(() => window.teclas === 's')));

  await pide('get');
  await dice('Usar la de este equipo');
  await pulsa('Usar la de este equipo');
  await dice('Escribe el PIN');
  await p.goto(U + '/dos');
  ok('al irse a otra página, se quita', await quitado());
  ok('y tampoco cuenta', (await fallos()) === 0, await fallos());
  // La misma pestaña: Ruster abre otra escondida con esta dirección cuando mira si el escudo rompe la web.
  await va(S);
  await p.waitForURL(S);
  // El cambio de página quita lo que hubiera pedido: se espera a que acabe.
  await hasta(() => R(() => ![...R.V.ventanas][0].actual.cargando));
  await dor(400);

  await pide('get');
  await dice('Usar la de este equipo');
  await pulsa('Usar la de este equipo');
  for (let i = 0; i < 5; i++) {
    await hasta(async () => (await panel.locator('input[type=password]:enabled').count()) === 1);
    await escribe('fallo ' + i);
    await hasta(async () => (await fallos()) === i + 1);
    await dor(700);
  }
  ok('a los cinco fallos, toca esperar', await dice('Demasiados intentos'));
  ok('y no deja escribir', await panel.locator('input[type=password]').isDisabled());
  await dor(200);
  foto('espera');
  await pulsa('Cancelar');
  ok('se puede dejar', (await fin()) === 'NotAllowedError', await fin());

  const dom = await R(async () => {
    const { deSuDominio: f } = process.mainModule.require(process.env.APP + '/windows/passkeys.js'),
      r = {};
    for (const [rp, h] of [
      ['ejemplo.com', 'ejemplo.com'],
      ['ejemplo.com', 'www.ejemplo.com'],
      ['tienda.co.uk', 'www.tienda.co.uk'],
      ['com', 'ejemplo.com'],
      ['co.uk', 'tienda.co.uk'],
      ['github.io', 'yo.github.io'],
      ['s3.amazonaws.com', 'mio.s3.amazonaws.com'],
      ['kawasaki.jp', 'a.b.kawasaki.jp'],
      ['plo.com', 'ejemplo.com'],
      ['otra.com', 'ejemplo.com'],
      ['www.ejemplo.com', 'ejemplo.com'],
      ['.ejemplo.com', 'www.ejemplo.com'],
    ])
      r[rp + ' en ' + h] = await f(rp, h);
    return r;
  });
  ok('una web vale para su dominio', Object.values(dom).slice(0, 3).every(Boolean), dom);
  ok('y no para otro ni para uno público', !Object.values(dom).slice(3).some(Boolean), dom);
  const quien = await R(() => {
    const { quienPide: f } = process.mainModule.require(process.env.APP + '/windows/passkeys.js'),
      de = (url, parent, origin = new URL(url).origin) => ({ url, parent, origin }),
      m = (url, parent = null, origin) => f(de(url, parent, origin))?.origen || null,
      a = de('https://a.com/', null);
    return [
      m('https://a.com/x'),
      m('https://a.com/y', a),
      m('https://b.com/', a),
      m('https://a.com/', de('https://b.com/', a)),
      m('http://a.com/'),
      m('https://10.0.0.1/'),
      m('about:srcdoc', a),
      m('file:///etc/passwd'),
      m('https://a.com/x', null, 'null'),
      m('https://a.com/x', de('https://a.com/', null, 'null')),
      f(null),
    ];
  });
  ok(
    'solo webs seguras y sin recuadros de otra',
    JSON.stringify(quien) === JSON.stringify(['https://a.com', 'https://a.com', ...Array(9).fill(null)]),
    quien,
  );

  await va('ruster://claves/');
  const c = await pag('ruster://claves');
  ok(
    'salen en Contraseñas',
    await hasta(() =>
      c.evaluate(
        () => /Passkeys de este equipo/.test(document.body.innerText) && /localhost/.test(document.body.innerText),
      ),
    ),
  );
  ok(
    'sin nada secreto',
    !(await c.evaluate(async () => JSON.stringify(await ruster.di('claves')))).match(/secreto|maestra|"uid"/),
  );
  await mira('contraseñas', c);
  foto('lista');
  const claude = await R(async () => {
    R.D.datos().claudeVisto = true; // Aunque ya tenga permiso para usar el navegador.
    const { atender } = process.mainModule.require(process.env.APP + '/claude/browser-control.js'),
      p = [...R.V.ventanas][0].pestanas.find(x => x.url.startsWith('ruster://claves')),
      r = {};
    for (const orden of ['leer', 'captura', 'clic', 'escribir', 'desplazar'])
      r[orden] = await atender({ orden, datos: { pestana: p.id, ref: '1', texto: 'x', hacia: 'fin' } }).then(
        () => 'la ve',
        e => e.message,
      );
    return r;
  });
  ok(
    'Claude no puede ver ni tocar esa página',
    Object.values(claude).every(x => /no es una página web/.test(x)),
    claude,
  );

  await R((_, u) => {
    new R.V.Ventana({ privada: 'prueba' }).nueva(u);
  }, S);
  const enPrivada = t =>
    R((_, t) => [...R.V.ventanas].find(v => v.privada).actual.vista.webContents.executeJavaScript(t), t);
  ok('se abre incógnito', await hasta(() => enPrivada('document.body.innerText.includes("Hola")')));
  ok(
    'en incógnito no se ofrecen',
    (await enPrivada('PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()')) === false,
  );
});
