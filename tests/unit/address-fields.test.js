'use strict';
// Reconocer los campos de un formulario de envío. Las tiendas son las plantillas públicas de cada programa, con sus nombres y etiquetas.
const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const CAMPOS = new Function(
  fs.readFileSync(path.join(__dirname, '../../inject/address-fields.js'), 'utf8') + ';return CAMPOS',
)();
/// Un campo: etiqueta, name y, si lo dice, su autocomplete y su tipo.
const c = (etiqueta, name, autocomplete = '', type = 'text', tag = 'input') => ({
    etiqueta,
    name,
    id: name,
    autocomplete,
    type: tag === 'input' ? type : '',
    tag,
  }),
  s = (e, n, a) => c(e, n, a, '', 'select');
const TIENDAS = {
  WooCommerce: [
    [c('First name', 'billing_first_name', 'given-name'), 'nombre'],
    [c('Last name', 'billing_last_name', 'family-name'), 'apellidos'],
    [c('Company name', 'billing_company', 'organization'), 'empresa'],
    [s('Country / Region', 'billing_country', 'country'), 'pais'],
    [c('Street address', 'billing_address_1', 'address-line1'), 'direccion'],
    [c('Apartment, suite, unit, etc.', 'billing_address_2', 'address-line2'), 'direccion2'],
    [c('Town / City', 'billing_city', 'address-level2'), 'ciudad'],
    [s('State / County', 'billing_state', 'address-level1'), 'provincia'],
    [c('Postcode / ZIP', 'billing_postcode', 'postal-code'), 'cp'],
    [c('Phone', 'billing_phone', 'tel', 'tel'), 'telefono'],
    [c('Email address', 'billing_email', 'email', 'email'), 'correo'],
  ],
  'WooCommerce sin autocomplete, en español': [
    [c('Nombre *', 'billing_first_name'), 'nombre'],
    [c('Apellidos *', 'billing_last_name'), 'apellidos'],
    [c('Nombre de la empresa (opcional)', 'billing_company'), 'empresa'],
    [s('País / Región *', 'billing_country'), 'pais'],
    [c('Dirección de la calle *', 'billing_address_1'), 'direccion'],
    [c('Apartamento, habitación, escalera, etc.', 'billing_address_2'), 'direccion2'],
    [c('Código postal *', 'billing_postcode'), 'cp'],
    [c('Población *', 'billing_city'), 'ciudad'],
    [s('Provincia *', 'billing_state'), 'provincia'],
    [c('Teléfono *', 'billing_phone', '', 'tel'), 'telefono'],
    [c('Dirección de correo electrónico *', 'billing_email', '', 'email'), 'correo'],
  ],
  PrestaShop: [
    [c('Alias', 'alias'), null],
    [c('Nombre', 'firstname'), 'nombre'],
    [c('Apellidos', 'lastname'), 'apellidos'],
    [c('Empresa', 'company'), 'empresa'],
    [c('NIF', 'dni'), 'nif'],
    [c('Dirección', 'address1'), 'direccion'],
    [c('Dirección Complementaria', 'address2'), 'direccion2'],
    [c('Código postal', 'postcode'), 'cp'],
    [c('Ciudad', 'city'), 'ciudad'],
    [s('Provincia', 'id_state'), 'provincia'],
    [s('País', 'id_country'), 'pais'],
    [c('Teléfono', 'phone', '', 'tel'), 'telefono'],
  ],
  Magento: [
    [c('First Name', 'firstname'), 'nombre'],
    [c('Last Name', 'lastname'), 'apellidos'],
    [c('Company', 'company'), 'empresa'],
    [c('Phone Number', 'telephone', '', 'tel'), 'telefono'],
    [c('Street Address', 'street[0]'), 'direccion'],
    [c('Street Address 2', 'street[1]'), 'direccion2'],
    [c('VAT Number', 'vat_id'), 'nif'],
    [c('City', 'city'), 'ciudad'],
    [s('State/Province', 'region_id'), 'provincia'],
    [c('Zip/Postal Code', 'postcode'), 'cp'],
    [s('Country', 'country_id'), 'pais'],
  ],
  nopCommerce: [
    [c('First name:', 'BillingNewAddress.FirstName'), 'nombre'],
    [c('Last name:', 'BillingNewAddress.LastName'), 'apellidos'],
    [c('Email:', 'BillingNewAddress.Email', '', 'email'), 'correo'],
    [c('Company:', 'BillingNewAddress.Company'), 'empresa'],
    [s('Country:', 'BillingNewAddress.CountryId'), 'pais'],
    [s('State / province:', 'BillingNewAddress.StateProvinceId'), 'provincia'],
    [c('City:', 'BillingNewAddress.City'), 'ciudad'],
    [c('Address 1:', 'BillingNewAddress.Address1'), 'direccion'],
    [c('Address 2:', 'BillingNewAddress.Address2'), 'direccion2'],
    [c('Zip / postal code:', 'BillingNewAddress.ZipPostalCode'), 'cp'],
    [c('Phone number:', 'BillingNewAddress.PhoneNumber', '', 'tel'), 'telefono'],
    [c('Fax number:', 'BillingNewAddress.FaxNumber', '', 'tel'), null],
  ],
  Medusa: [
    [c('First name', 'shipping_address.first_name', 'given-name'), 'nombre'],
    [c('Last name', 'shipping_address.last_name', 'family-name'), 'apellidos'],
    [c('Address', 'shipping_address.address_1', 'address-line1'), 'direccion'],
    [c('Company', 'shipping_address.company', 'organization'), 'empresa'],
    [c('Postal code', 'shipping_address.postal_code', 'postal-code'), 'cp'],
    [c('City', 'shipping_address.city', 'address-level2'), 'ciudad'],
    [s('', 'shipping_address.country_code', 'country'), 'pais'],
    [c('State / Province', 'shipping_address.province', 'address-level1'), 'provincia'],
    [c('Phone', 'shipping_address.phone', 'tel'), 'telefono'],
  ],
  Vendure: [
    [c('Full name', 'fullName', 'given-name'), 'nombre'], // Sin apellidos en el formulario, va el nombre entero.
    [c('Company', 'company'), 'empresa'],
    [c('Address', 'streetLine1', 'street-address'), 'direccion'],
    [c('Apartment, suite, etc.', 'streetLine2'), 'direccion2'],
    [c('City', 'city', 'address-level2'), 'ciudad'],
    [s('Country', 'countryCode', 'country-name'), 'pais'],
    [c('State / Province', 'province', 'address-level1'), 'provincia'],
    [c('Postal code', 'postalCode', 'postal-code'), 'cp'],
    [c('Phone', 'phoneNumber', 'tel'), 'telefono'],
  ],
  'Solo con los identificadores': [
    [{ tag: 'select', id: 'address-ui-widgets-countryCode' }, 'pais'],
    [{ tag: 'input', type: 'text', id: 'address-ui-widgets-enterAddressFullName' }, 'completo'],
    [{ tag: 'input', type: 'text', id: 'address-ui-widgets-enterAddressPhoneNumber' }, 'telefono'],
    [{ tag: 'input', type: 'text', id: 'address-ui-widgets-enterAddressPostalCode' }, 'cp'],
    [{ tag: 'input', type: 'text', id: 'address-ui-widgets-enterAddressLine1' }, 'direccion'],
    [{ tag: 'input', type: 'text', id: 'address-ui-widgets-enterAddressLine2' }, 'direccion2'],
    [{ tag: 'input', type: 'text', id: 'address-ui-widgets-enterAddressCity' }, 'ciudad'],
    [{ tag: 'input', type: 'text', id: 'address-ui-widgets-enterAddressStateOrRegion' }, 'provincia'],
  ],
};
for (const [tienda, campos] of Object.entries(TIENDAS))
  test(`campos de envío: ${tienda}`, () => {
    for (const [x, k] of campos)
      assert.equal(CAMPOS.de(x)?.k ?? null, k, `${x.etiqueta || x.id} (${x.name}) tenía que ser ${k}`);
    // Y todos van juntos, se entre por donde se entre.
    const l = campos.map(([x]) => CAMPOS.de(x)),
      n = l.filter(Boolean).length;
    l.forEach((x, i) => x && assert.equal(CAMPOS.grupo(l, i).length, n, `desde ${campos[i][0].name}`));
  });
test('campos: ante la duda, nada', () => {
  for (const x of [
    c('Buscar por ciudad', 'q'),
    c('Nombre de usuario', 'name'),
    c('Usuario', 'u', 'username'),
    c('Número de tarjeta', 'n', 'cc-number', 'tel'),
    c('Titular de la tarjeta', 'nombre'),
    c('Código de descuento', 'codigo'),
    c('Contraseña', 'clave', 'new-password', 'password'),
    c('Correo', 'correo', '', 'password'),
    c('Código', 'code', 'one-time-code'),
    c('Número', 'numero'),
    c('Algo', 'x7'),
    c('Nombre', 'nombre', 'cc-name'),
    c('Fecha de nacimiento', 'fecha'),
    c('Instrucciones para la dirección', 'notas', '', '', 'textarea'),
    c('Talla', 'provincia_oculta', '', 'hidden'),
    s('Nombre', 'nombre'),
  ])
    assert.equal(CAMPOS.de(x), null, `${x.etiqueta} (${x.name})`);
  // «off» o un nombre inventado no dicen qué es: se mira lo demás.
  assert.equal(CAMPOS.de(c('Ciudad', 'x', 'off')).k, 'ciudad');
  assert.equal(CAMPOS.de(c('Ciudad', 'x', 'nope-a8f3')).k, 'ciudad');
  assert.equal(CAMPOS.de(c('Dirección', 'd', '', '', 'textarea')).k, 'direccion-lineas');
});
test('campos: envío y factura no se mezclan', () => {
  const una = p => [c('Nombre', 'n', p && p + ' given-name'), c('Dirección', 'd', p && p + ' street-address')],
    sueltos = [...una(''), ...una('')].map(CAMPOS.de),
    dichos = [...una('shipping'), ...una('billing')].map(CAMPOS.de);
  for (const l of [sueltos, dichos]) {
    assert.deepEqual(CAMPOS.grupo(l, 0), l.slice(0, 2));
    assert.deepEqual(CAMPOS.grupo(l, 3), l.slice(2));
  }
});
test('campos: dos líneas iguales son la dirección y su segunda línea', () => {
  const l = [c('Nombre', 'n'), c('Calle', 'street[]'), c('', 'street[]'), c('Ciudad', 'c')].map(CAMPOS.de);
  assert.deepEqual(
    CAMPOS.grupo(l, 0).map(x => x.k),
    ['nombre', 'direccion', 'direccion2', 'ciudad'],
  );
});
test('campos: uno suelto no es un formulario de contacto, salvo que la web lo diga', () => {
  const correo = CAMPOS.de(c('Correo', 'mail')),
    dicho = CAMPOS.de(c('Correo', 'mail', 'email'));
  assert.equal(CAMPOS.claro([correo], correo), false);
  assert.equal(CAMPOS.claro([dicho], dicho), true);
});
