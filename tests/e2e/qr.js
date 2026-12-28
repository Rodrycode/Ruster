// El código QR de una página o de un enlace: sale en el panel, se copia y se guarda.
const fs = require('fs'),
  path = require('path');
require('./harness')(async ({ R, ok, dor, hasta, barra, panel, va, tam, U, foto, mira }) => {
  await tam(1200, 860);
  await R(({ Menu, dialog }) => {
    Menu.buildFromTemplate = t => ({ popup: () => (R.menu = t) });
    dialog.showSaveDialog = async (_, o) => ((R.pedido = o.defaultPath), { filePath: R.destino });
  });
  const con = u => U.replace('http://', 'http://ana:secreto@') + u,
    elige = n =>
      R(async (_, n) => {
        const x = R.menu?.find(y => y.label === n);
        if (!x || x.enabled === false) return false;
        await x.click();
        return true;
      }, n),
    datos = () => R(() => ([...R.V.ventanas][0].abierto?.tipo === 'qr' ? [...R.V.ventanas][0].abierto.datos : null)),
    boton = t => panel.locator(`button:text-is("${t}")`).click();

  await va(U + '/dos?utm_source=x&id=4');
  await barra.locator('#u').click({ button: 'right' });
  await hasta(() => R(() => !!R.menu));
  ok('está en la barra de direcciones', await elige('Código QR de la página'));
  ok('con la dirección limpia', await hasta(async () => (await datos())?.url === U + '/dos?id=4'), await datos());
  const c = panel.locator('canvas.qr');
  await c.waitFor();
  await dor(400);
  await mira('qr', panel);
  foto('qr');
  const d = await c.evaluate(e => {
    const a = e.width,
      { data } = e.getContext('2d').getImageData(0, 0, a, a),
      m = globalThis.codigoQR(new URL(e.title).href),
      z = a / (m.length + 8),
      en = (x, y) => data[(Math.floor(y) * a + Math.floor(x)) * 4];
    return {
      margen: en(1, 1),
      igual: m.every((f, y) => f.every((s, x) => (en((x + 4.5) * z, (y + 4.5) * z) === 0) === !!s)),
    };
  });
  ok('negro sobre blanco y con su margen', d.margen === 255 && d.igual, d);
  await boton('Copiar');
  ok(
    'se copia como imagen',
    await hasta(() => R(async ({ clipboard }) => (await clipboard.read()).some(x => x.types.includes('image/png')))),
  );
  ok('y se cierra', !(await datos()));

  // De un enlace, sin la contraseña que lleve.
  const menu = p =>
    R((_, p) => {
      R.menu = null;
      const v = [...R.V.ventanas][0];
      v.menuPagina(v.actual, { mediaType: 'none', editFlags: {}, selectionText: '', x: 5, y: 5, ...p });
    }, p);
  await menu({ linkURL: con('/icono') });
  ok('está en los enlaces', await elige('Código QR del enlace'));
  ok('sin la contraseña', await hasta(async () => (await datos())?.url === U + '/icono'), await datos());
  const f = path.join(process.env.HOME, 'codigo.png');
  await R((_, f) => (R.destino = f), f);
  await dor(300);
  await boton('Guardar');
  ok('se guarda', await hasta(() => fs.existsSync(f) && fs.readFileSync(f).subarray(1, 4).toString() === 'PNG'));
  await menu({});
  ok('y en la página', (await elige('Código QR de la página')) && (await hasta(datos)));
  await menu({ linkURL: U + '/?a=' + 'x'.repeat(1300) });
  await elige('Código QR del enlace');
  ok('si no cabe, lo dice', await hasta(() => panel.getByText('No cabe en un código QR').isVisible()));
});
