// xtool para Mac, que crea la aplicación de iPhone con el Xcode instalado. En Linux lo baja movil/preparar.sh.
import fs from 'node:fs';
import path from 'node:path';
import { K, baja, descomprime, haz } from './comun.mjs';

export async function xtoolMac() {
  const d = path.join(K, 'movil', 'iphone'),
    f = path.join(d, 'xtool.app/Contents/Resources/bin/xtool');
  const zip = await baja(
    'https://github.com/xtool-org/xtool/releases/download/1.26.0/xtool.app.zip',
    path.join(d, 'xtool-1.26.0.app.zip'),
    '19f1a14f029c3df798c9b203779c67cfb87eafe6191ad89fa8d8f2155da28329',
  );
  if (!fs.existsSync(f)) descomprime(zip, d);
  haz('rustup', ['target', 'add', 'aarch64-apple-ios']);
  return f;
}
