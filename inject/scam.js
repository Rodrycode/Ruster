// Antiphishing dentro de la página: avisa a Ruster de que piden algo delicado, para la contraseña de otra web antes de que se envíe
// y no deja copiar una orden escondida. Quien decide es app/shield/phishing.js; la página no se entera de nada.
if (window === top && ipcRenderer.sendSync('fraude', { o: 'vigila' })) {
  const dicho = new Set(),
    manda = que => {
      if (dicho.has(que)) return;
      dicho.add(que);
      const logos = [...document.querySelectorAll('img[alt],svg[aria-label]')]
        .slice(0, 6)
        .map(i => i.alt || i.getAttribute('aria-label'));
      ipcRenderer.send('fraude-pide', {
        que,
        dice: [document.title, document.querySelector('h1')?.innerText, ...logos].join(' | ').slice(0, 600),
      });
    };
  const seVe = i => !i.disabled && i.getClientRects().length > 0,
    TARJETA = /^cc-(number|csc|exp)|card.?(num|no\b)|cc.?num|num.{0,5}tarjeta|\bcv[vc]2?\b/i,
    SEMILLA =
      /(seed|recovery|secret|mnemonic|backup)[\s-]*(recovery[\s-]*)?(phrase|words)|frase (de )?(semilla|recuperaci[oó]n|secreta)|palabras (de recuperaci[oó]n|secretas)|mnemonic/i;
  const revisa = () => {
    const l = [...document.querySelectorAll('input,textarea')].filter(seVe);
    if (!l.length) return;
    if (l.some(i => i.type === 'password')) manda('clave');
    if (l.some(i => TARJETA.test(`${i.autocomplete} ${i.name} ${i.id} ${i.placeholder}`))) manda('tarjeta');
    // Doce casillas sueltas o un cuadro donde escribirlas, y la página hablando de ellas.
    const letras = l.filter(i => i.tagName === 'TEXTAREA' || /^(text|password)$/.test(i.type)),
      suyo = i => `${i.placeholder} ${i.name} ${i.id} ${i.ariaLabel || ''} ${i.labels?.[0]?.innerText || ''}`;
    if (
      letras.some(i => SEMILLA.test(suyo(i))) ||
      (letras.length >= 12 && SEMILLA.test(document.body.innerText.slice(0, 2e4)))
    )
      manda('semilla');
  };
  addEventListener('DOMContentLoaded', () => setTimeout(revisa, 50));
  addEventListener('load', () => [300, 1500, 4000].forEach(t => setTimeout(revisa, t)));
  addEventListener('focusin', () => setTimeout(revisa, 0), true);

  // La contraseña de otra web. Se mira al dejar de teclear y, si no ha dado tiempo, justo antes de enviarla.
  let vista = '',
    parada = false,
    reloj;
  const esClave = i =>
      i?.matches?.('input[type=password]') && i.value.length > 5 && !/new-password/.test(i.autocomplete),
    mira = i => {
      if (!esClave(i) || i.value === vista) return parada;
      vista = i.value;
      return (parada = ipcRenderer.sendSync('fraude', { o: 'clave', p: i.value }) === true);
    },
    alto = e => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
  let tecleada = null; // Solo lo que escribe una persona: una página no puede ir probando contraseñas.
  addEventListener(
    'input',
    e => {
      if (!e.isTrusted || !e.target.matches?.('input[type=password]')) return;
      tecleada = e.target;
      parada = false;
      clearTimeout(reloj);
      reloj = setTimeout(() => mira(tecleada), 350);
    },
    true,
  );
  const antes = e => tecleada?.isConnected && mira(tecleada) && alto(e);
  addEventListener('submit', antes, true);
  addEventListener('keydown', e => e.isTrusted && e.key === 'Enter' && antes(e), true);
  addEventListener(
    'click',
    e =>
      e.isTrusted && e.composedPath().some(n => n.matches?.('button,input[type=submit],[role=button],a')) && antes(e),
    true,
  );
  ipcRenderer.on('fraude-sigue', () => (parada = false));

  // Un «no soy un robot» falso que copia una orden para que la pegue el usuario. Una web honrada enseña lo que copia.
  const ORDEN =
      /\b(powershell|pwsh|mshta|rundll32|regsvr32|certutil|bitsadmin|msiexec|wscript|cscript|cmd(\.exe)?\s+\/[ck]|osascript|curl|wget)\b/i,
    MALA = /https?:|\\\\[\w.]+\\|\s-e(nc\w*)?\s|\biex\b|frombase64|base64\s+-d|\|\s*(ba|z)?sh\b|-w(indowstyle)?\s+h/i,
    PEGA =
      /(win(dows)?|⊞|cmd|⌘)\s*(\+|y|and|key)?\s*\+?\s*(r\b|space)|ctrl\s*\+\s*v|abre (la )?terminal|open (the )?terminal/i,
    junto = t => t.replace(/\s+/g, ' ').trim();
  const trampa = t => {
    t = String(t ?? '').slice(0, 1e4);
    if (!ORDEN.test(t) || !MALA.test(t)) return false;
    const v = junto(document.body?.innerText || ''),
      robot = /robot|human|captcha|verif/i.test(v);
    if (v.includes(junto(t).slice(0, 60)) && !(robot && PEGA.test(v))) return false;
    if (!robot && !PEGA.test(v)) return false;
    ipcRenderer.send('fraude-pide', { que: 'orden' });
    return true;
  };
  addEventListener('copy', e => {
    if (trampa(e.clipboardData?.getData('text/plain') || String(getSelection()))) {
      e.clipboardData?.setData('text/plain', ' ');
      alto(e);
    }
  });
  mundo(
    trampa => {
      const C = window.Clipboard?.prototype;
      if (!C) return;
      C.writeText = new Proxy(C.writeText, {
        apply: (f, yo, a) => (yo instanceof Clipboard && trampa(a[0]) ? Promise.resolve() : Reflect.apply(f, yo, a)),
      });
      C.write = new Proxy(C.write, {
        apply: async (f, yo, a) => {
          try {
            for (const i of a[0] || [])
              if (i.types.includes('text/plain') && trampa(await (await i.getType('text/plain')).text())) return;
          } catch {}
          return Reflect.apply(f, yo, a);
        },
      });
    },
    [trampa],
  );
}
