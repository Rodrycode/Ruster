// Qué pide cada campo de un formulario de contacto o de envío. Manda lo que dice la web en `autocomplete`; si no lo dice, su nombre y su
// etiqueta, en español y en inglés. Ante la duda, nada. No toca la página: así se prueba suelto en tests/unit/address-fields.test.js.
const CAMPOS = (() => {
  const AUTO = {
    name: 'completo',
    'given-name': 'nombre',
    'family-name': 'apellidos',
    organization: 'empresa',
    email: 'correo',
    tel: 'telefono',
    'tel-national': 'telefono-local',
    'tel-country-code': 'telefono-prefijo',
    'street-address': 'direccion',
    'address-line1': 'direccion',
    'address-line2': 'direccion2',
    'address-level1': 'provincia',
    'address-level2': 'ciudad',
    'postal-code': 'cp',
    country: 'pais',
    'country-name': 'pais',
  };
  /// Con esto delante no es un dato de contacto, aunque se parezca.
  const NO =
    /\b(search|busca\w*|cupon|coupon|promo\w*|discount|descuento|gift|regalo|tarjeta|card|cvv|cvc|iban|titular|password|contrasena|clave|captcha|otp|pin|verification|verificacion|username|user name|nombre de usuario|nick\w*|alias|login|asunto|subject|mensaje|message|comentarios?|comments?|notas?|notes?|instruc\w*|fecha|birth\w*|nacimiento|edad|sexo|gender|estado civil|website|sitio web|pagina web|url|mascota|fax|producto|product|file|archivo)\b/;
  // En este orden: «email address» es un correo y «address city», una ciudad.
  const NOMBRES = [
    ['correo', /\b(e ?mail|correo|mail)\b/],
    ['telefono-prefijo', /\bprefijo\b|\b(phone|tel)\b.*\b(prefix|country)\b|\bcountry calling\b/],
    ['telefono', /\b(tel|telf|tele?fono|telephone|phone|mobile|movil|celular)\b/],
    ['nif', /\b(nif|nie|dni|cif|vat|tax id|identificacion fiscal|documento de identidad)\b/],
    ['cp', /\b(zip ?(code)?|postal ?code|post ?code|(codigo|cod) postal|cp|c p|postal)\b/],
    ['empresa', /\b(company|organi[sz]ation|empresa|razon social|compania|business name)\b/],
    ['completo', /\b(full ?name|nombre completo|nombre y apellidos?|nombre apellidos?|recipient|destinatari[oa])\b/],
    ['apellido2', /\b(segundo apellido|apellidos? 2|apellido materno)\b/],
    ['apellido1', /\b(primer apellido|apellidos? 1|apellido paterno)\b/],
    ['apellidos', /\b(last ?name|surname|family ?name|lname|apellidos?)\b/],
    ['nombre', /\b(first ?name|given ?name|fname|forename|nombre)\b/],
    ['completo', /^(your )?name$/],
    ['pais', /\b(country|pais)\b/],
    ['provincia', /\b(state|province|provincia|region|county|comunidad autonoma)\b/],
    ['ciudad', /\b(city|town|ciudad|localidad|poblacion|municipio|locality)\b/],
    [
      'direccion2',
      /\b((address|addr|direccion|street) (line )?2|(line|linea) 2|piso|puerta|escalera|portal|apartment|apt|apartamento|suite|complement\w*)\b/,
    ],
    ['numero', /^(n|no|num|numero|number)$|\b(house|street) ?(number|num|no)\b|\bnumero de (la )?(calle|casa|via)\b/],
    ['direccion', /\b(address|addr|direccion|domicilio|calle|street|via)\b/],
  ];
  const llano = t =>
    String(t || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/([a-zA-Z])(\d)/g, '$1 $2')
      .replace(/[^a-zA-Z0-9]+/g, ' ')
      .trim()
      .toLowerCase();
  /// `x`: lo que se ve del campo. Da qué es, si lo dice la web y a qué parte del formulario pertenece (envío, factura…). O `null`.
  function de(x) {
    const lineas = k => (k === 'direccion' && x.tag === 'textarea' ? 'direccion-lineas' : k),
      vale = k =>
        x.tag === 'select'
          ? ['pais', 'provincia', 'telefono-prefijo'].includes(k)
          : x.tag === 'textarea'
            ? k === 'direccion'
            : /^(text|email|tel|number|)$/.test(x.type || '') && (x.type !== 'email' || k === 'correo');
    const a = String(x.autocomplete || '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (a.length && !['on', 'off'].includes(a[0])) {
      const k = AUTO[a.at(-1)];
      if (k) return vale(k) ? { k: lineas(k), seguro: true, parte: a.slice(0, -1).join(' ') } : null;
      // Lo que no conoce el estándar se lo inventan las webs para que no se rellene solo: se mira lo demás.
      if (
        /^(username|(new|current)-password|one-time-code|cc-.*|bday.*|sex|url|photo|language|nickname|additional-name|honorific-.*|organization-title|address-line3|address-level[34]|tel-(area-code|local.*|extension)|transaction-.*|impp|webauthn)$/.test(
          a.at(-1),
        )
      )
        return null;
    }
    const dichos = [x.etiqueta, x.aria, x.placeholder].map(llano).filter(Boolean),
      l = [...dichos, ...[x.name, x.id].map(llano).filter(Boolean)];
    if (l.some(t => NO.test(t))) return null;
    for (const [n, t] of l.entries()) {
      const y = NOMBRES.find(([, r]) => r.test(t));
      // «shipping_address.algo» no es la dirección: en un nombre interno, solo si acaba así.
      if (
        y?.[0] === 'direccion' &&
        n >= dichos.length &&
        !/(address|addr|direccion|domicilio|calle|street)( line)?( [01])?$/.test(t)
      )
        continue;
      if (y) return y[0] !== 'numero' && vale(y[0]) ? { k: lineas(y[0]), parte: '' } : null;
    }
    return x.type === 'email' ? { k: 'correo', parte: '' } : null;
  }
  /// Los que van con el de sitio `n`: los de su misma parte. Si se vuelve a pedir la dirección, empieza otra (la de la factura).
  const UNICOS = ['direccion', 'direccion-lineas', 'cp', 'ciudad', 'completo', 'nombre'];
  function grupo(l, n) {
    const yo = l[n];
    if (!yo) return [];
    let g = [],
      dentro = false;
    for (const x of l) {
      if (!x || x.parte !== yo.parte) continue;
      // Dos líneas seguidas para la misma dirección, sin decir cuál es la segunda.
      if (x.k === 'direccion' && g.at(-1)?.k === 'direccion') {
        g.push({ ...x, k: 'direccion2' });
        if (x === yo) dentro = true;
        continue;
      }
      // Un teléfono basta: el otro suele ser el fijo.
      if (x.k === 'telefono' && x !== yo && g.some(y => y.k === 'telefono')) continue;
      if (UNICOS.includes(x.k) && g.some(y => y.k === x.k)) {
        if (dentro) break;
        g = [];
      }
      g.push(x);
      if (x === yo) dentro = true;
    }
    return g;
  }
  /// ¿Es un formulario de contacto, y no un campo suelto como el de entrar o el del boletín?
  const claro = (g, yo) => !!yo?.seguro || new Set(g.map(x => x.k)).size >= 2;
  return { de, grupo, claro, llano };
})();
