// En Linux y Mac el motor no enseña nada mientras espera una passkey, ni hace caso del tiempo que da la web.
// `pide` avisa a Ruster y contesta si hay que dejarlo, o la passkey de este equipo; `aqui` dice si puede haberlas; `fin` quita el aviso; `movil` dice si el motor da el código QR.
const NO =
    'The operation either timed out or was not allowed. See: https://www.w3.org/TR/webauthn-2/#sctn-privacy-considerations-client.',
  YA =
    'The user attempted to register an authenticator that contains one of the credentials already registered with the relying party.',
  // Se guardan antes de que la web pueda cambiarlos. Lo que de verdad manda se comprueba fuera de la página.
  llama = Reflect.apply,
  luegoDe = Promise.prototype.then,
  AC = AbortController,
  junta = AbortSignal.any.bind(AbortSignal),
  luego = setTimeout.bind(window),
  quita = clearTimeout.bind(window);
let cuantas = 0;
const b64 = b =>
    btoa(String.fromCharCode(...new Uint8Array(b.buffer || b, b.byteOffset || 0, b.byteLength)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, ''),
  de64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)).buffer,
  ids = l => [...(l || [])].map(x => b64(x.id));
/// Lo que Ruster necesita para usar una de este equipo. De qué web es lo mira él, no se le dice.
const lee = (k, crea) => {
  try {
    return crea
      ? {
          challenge: b64(k.challenge),
          rp: k.rp.id,
          rpNombre: k.rp.name,
          uid: b64(k.user.id),
          usuario: k.user.name,
          nombre: k.user.displayName,
          algs: [...k.pubKeyCredParams].map(x => x.alg),
          excluye: ids(k.excludeCredentials),
          adjunta: k.authenticatorSelection?.authenticatorAttachment,
        }
      : { challenge: b64(k.challenge), rp: k.rpId, permite: ids(k.allowCredentials) };
  } catch {
    return null;
  }
};
/// La respuesta de este equipo, con la misma forma que la del motor.
const hace = x => {
  const da = (o, k) => {
      for (const [n, v] of Object.entries(k)) Object.defineProperty(o, n, { value: v, enumerable: true });
      return o;
    },
    extra = () => (x.crea ? { credProps: { rk: true } } : {}),
    datos = { clientDataJSON: x.clientDataJSON, authenticatorData: x.authenticatorData },
    respuesta = x.crea
      ? da(Object.create(AuthenticatorAttestationResponse.prototype), {
          clientDataJSON: de64(x.clientDataJSON),
          attestationObject: de64(x.attestationObject),
          getAuthenticatorData: () => de64(x.authenticatorData),
          getPublicKey: () => de64(x.publicKey),
          getPublicKeyAlgorithm: () => -7,
          getTransports: () => ['internal'],
        })
      : da(Object.create(AuthenticatorAssertionResponse.prototype), {
          clientDataJSON: de64(x.clientDataJSON),
          authenticatorData: de64(x.authenticatorData),
          signature: de64(x.signature),
          userHandle: de64(x.userHandle),
        });
  return da(Object.create(PublicKeyCredential.prototype), {
    id: x.id,
    rawId: de64(x.id),
    type: 'public-key',
    authenticatorAttachment: 'platform',
    response: respuesta,
    getClientExtensionResults: extra,
    toJSON: () => ({
      id: x.id,
      rawId: x.id,
      type: 'public-key',
      authenticatorAttachment: 'platform',
      clientExtensionResults: extra(),
      response: x.crea
        ? {
            ...datos,
            attestationObject: x.attestationObject,
            publicKey: x.publicKey,
            publicKeyAlgorithm: -7,
            transports: ['internal'],
          }
        : { ...datos, signature: x.signature, userHandle: x.userHandle },
    }),
  });
};
const espera = async (f, t, o, crea) => {
  const c = new AC(),
    id = `${Date.now()}-${++cuantas}`;
  let dejada = false,
    puesta = false,
    propia = null;
  const deja = () => {
      dejada = true;
      c.abort();
    },
    // Lo que falla en el acto, como una dirección que no toca, no llega a enseñar nada.
    aviso = luego(() => {
      puesta = true;
      llama(luegoDe, pide(id, crea, lee(o.publicKey, crea)), [
        x => {
          if (typeof x === 'object') propia = x;
          if (x) deja();
        },
        deja,
      ]);
    }, 400),
    tope = luego(deja, Math.min(Math.max(Number(o.publicKey.timeout) || 3e5, 6e4), 6e5));
  try {
    return await llama(f, t, [
      Object.create(o, { signal: { value: o.signal ? junta([o.signal, c.signal]) : c.signal } }),
    ]);
  } catch (e) {
    if (propia?.error) throw new DOMException(YA, propia.error);
    if (propia && !o.signal?.aborted) return hace(propia);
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
      a[0]?.publicKey && a[0].mediation !== 'conditional' ? espera(f, t, a[0], k === 'create') : llama(f, t, a),
  });
// Dice que puede usar el móvil aunque el motor no dé el código QR: solo se deja si lo ha dado.
const P = window.PublicKeyCredential;
if (P?.isUserVerifyingPlatformAuthenticatorAvailable)
  P.isUserVerifyingPlatformAuthenticatorAvailable = new Proxy(P.isUserVerifyingPlatformAuthenticatorAvailable, {
    apply: async (f, t, a) => (await llama(f, t, a)) || (await aqui().catch(() => false)),
  });
if (P?.getClientCapabilities)
  P.getClientCapabilities = new Proxy(P.getClientCapabilities, {
    apply: async (f, t, a) => {
      const r = await llama(f, t, a);
      r.hybridTransport = !!r.hybridTransport && (await movil().catch(() => false));
      r.passkeyPlatformAuthenticator = await P.isUserVerifyingPlatformAuthenticatorAvailable();
      return r;
    },
  });
