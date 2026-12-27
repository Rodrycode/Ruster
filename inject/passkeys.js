// En Linux y Mac el motor no enseña nada mientras espera una passkey, ni hace caso del tiempo que da la web.
// `pide` avisa a Ruster y contesta si hay que dejarlo; `fin` quita el aviso; `movil` dice si el motor da el código QR.
const NO =
    'The operation either timed out or was not allowed. See: https://www.w3.org/TR/webauthn-2/#sctn-privacy-considerations-client.',
  AC = AbortController,
  junta = AbortSignal.any.bind(AbortSignal),
  luego = setTimeout.bind(window),
  quita = clearTimeout.bind(window);
let cuantas = 0;
const espera = async (f, t, o, crea) => {
  const c = new AC(),
    id = `${Date.now()}-${++cuantas}`;
  let dejada = false,
    puesta = false;
  const deja = () => {
      dejada = true;
      c.abort();
    },
    // Lo que falla en el acto, como una dirección que no toca, no llega a enseñar nada.
    aviso = luego(() => {
      puesta = true;
      pide(id, crea).then(x => x && deja(), deja);
    }, 400),
    tope = luego(deja, Math.min(Math.max(Number(o.publicKey.timeout) || 3e5, 6e4), 6e5));
  try {
    return await Reflect.apply(f, t, [
      Object.create(o, { signal: { value: o.signal ? junta([o.signal, c.signal]) : c.signal } }),
    ]);
  } catch (e) {
    throw dejada ? new DOMException(NO, 'NotAllowedError') : e;
  } finally {
    quita(aviso);
    quita(tope);
    if (puesta) fin(id);
  }
};
const C = window.CredentialsContainer?.prototype;
for (const k of C ? ['get', 'create'] : [])
  C[k] = new Proxy(C[k], {
    apply: (f, t, a) =>
      a[0]?.publicKey && a[0].mediation !== 'conditional' ? espera(f, t, a[0], k === 'create') : Reflect.apply(f, t, a),
  });
// Dice que puede usar el móvil aunque el motor no dé el código QR: solo se deja si lo ha dado.
const P = window.PublicKeyCredential;
if (P?.getClientCapabilities)
  P.getClientCapabilities = new Proxy(P.getClientCapabilities, {
    apply: async (f, t, a) => {
      const r = await Reflect.apply(f, t, a);
      r.hybridTransport = !!r.hybridTransport && (await movil().catch(() => false));
      r.passkeyPlatformAuthenticator = await P.isUserVerifyingPlatformAuthenticatorAvailable();
      return r;
    },
  });
