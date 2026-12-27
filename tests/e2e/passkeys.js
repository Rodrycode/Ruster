// Entrar con una passkey: el aviso, cancelar, el tiempo, una llave simulada y elegir entre dos cuentas.
require('./harness')(async ({ R, ok, dor, hasta, panel, foto, va, U }) => {
  const S = U + '/',
    p = await va(S);
  const cdp = (orden, x) =>
    R(
      async ({ webContents }, [orden, x]) => {
        const d = webContents.getAllWebContents().find(w => w.getURL().startsWith('http://localhost')).debugger;
        if (!d.isAttached()) d.attach();
        return d.sendCommand('WebAuthn.' + orden, x);
      },
      [orden, x],
    );
  const pide = (k, o = {}) =>
    p.evaluate(
      ([k, o]) => {
        const b = n => new Uint8Array(n);
        const c = new AbortController();
        window.corta = () => c.abort();
        window.fin = '';
        const publicKey =
          k === 'get'
            ? { challenge: b(32), rpId: 'localhost', ...o }
            : {
                challenge: b(32),
                rp: { id: 'localhost', name: 'x' },
                user: { id: b(8).fill(o.n || 1), name: o.nombre || 'ana', displayName: o.nombre || 'ana' },
                pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
                authenticatorSelection: { residentKey: 'required' },
              };
        navigator.credentials[k]({ publicKey, signal: c.signal }).then(
          r => {
            window.fin = 'bien ' + (r.response.userHandle ? new Uint8Array(r.response.userHandle)[0] : '');
          },
          e => {
            window.fin = e.name;
          },
        );
      },
      [k, o],
    );
  const fin = () => hasta(() => p.evaluate(() => window.fin)),
    dice = t => hasta(() => panel.evaluate(t => document.body.innerText.includes(t), t)),
    pulsa = t => panel.locator(`button:text-is("${t}"), label:has-text("${t}")`).first().click(),
    quitado = () => hasta(() => R(() => ![...R.V.ventanas][0].actual.pedidos.length));

  ok(
    'no promete lo que no puede',
    await p.evaluate(async () => {
      const c = await PublicKeyCredential.getClientCapabilities();
      return c.hybridTransport === false && c.passkeyPlatformAuthenticator === false;
    }),
  );
  ok(
    'las funciones siguen pareciendo del navegador',
    await p.evaluate(() =>
      [navigator.credentials.get, navigator.credentials.create, PublicKeyCredential.getClientCapabilities].every(f =>
        /\[native code\]/.test(Function.prototype.toString.call(f)),
      ),
    ),
  );
  await pide('get');
  ok('avisa', await dice('Entrar en localhost con una passkey'));
  await dor(300);
  foto('passkey');
  await pulsa('Cancelar');
  ok('cancelar contesta a la web', (await fin()) === 'NotAllowedError', await fin());
  await pide('create');
  ok('se puede volver a pedir', await dice('Crear una passkey en localhost'));
  await p.evaluate(() => window.corta());
  ok('si lo corta la web, recibe lo suyo', (await fin()) === 'AbortError', await fin());
  ok('y se quita el aviso', await quitado());
  await pide('get', { rpId: 'otra.example' });
  ok('lo que no toca falla como siempre', (await fin()) === 'SecurityError', await fin());

  await cdp('enable', {});
  await pide('create', { n: 1, nombre: 'ana' });
  ok('sin llave, espera', await dice('Crear una passkey'));
  await cdp('addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'usb',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  ok('al conectarla, la crea', /^bien/.test(await fin()), await fin());
  ok('y se quita el aviso', await quitado());
  await pide('create', { n: 2, nombre: 'luis' });
  ok('otra cuenta', /^bien/.test(await fin()), await fin());
  await pide('get');
  ok('pregunta con cuál', await dice('¿Con qué cuenta entras'));
  await dor(300);
  foto('cuentas');
  await pulsa('luis');
  ok('entra con la elegida', (await fin()) === 'bien 2', await fin());
  await pide('get');
  await dice('¿Con qué cuenta entras');
  await pulsa('Cancelar');
  ok('y se puede cancelar', (await fin()) === 'NotAllowedError', await fin());
});
