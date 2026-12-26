// node windows-resources.mjs PROGRAMA.exe: le pone el icono y los datos de Ruster al motor de Windows.
import fs from 'node:fs';
import path from 'node:path';
import * as ResEdit from 'resedit';
import { version } from '../scripts/common.mjs';

const f = process.argv[2],
  V = version(),
  INGLES = 1033,
  UNICODE = 1200;
const exe = ResEdit.NtExecutable.from(fs.readFileSync(f), { ignoreCert: true }),
  res = ResEdit.NtExecutableResource.from(exe);
const iconos = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(import.meta.dirname, 'icon.ico'))).icons.map(
  i => i.data,
);
const grupos = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
if (!grupos.length) throw Error('El programa no lleva ningún icono que cambiar');
for (const g of grupos) ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, iconos);

const [info] = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
if (!info) throw Error('El programa no lleva los datos de la versión');
info.setFileVersion(`${V}.0`, INGLES);
info.setProductVersion(`${V}.0`, INGLES);
for (const { lang, codepage } of info.getAllLanguagesForStringValues()) info.removeAllStringValues({ lang, codepage });
info.setStringValues(
  { lang: INGLES, codepage: UNICODE },
  {
    FileDescription: 'Ruster',
    ProductName: 'Ruster',
    CompanyName: 'Ruster',
    FileVersion: V,
    ProductVersion: V,
    OriginalFilename: 'ruster.exe',
  },
);
info.outputToResourceEntries(res.entries);
res.outputResource(exe);
fs.writeFileSync(f, Buffer.from(exe.generate()));
console.log('grupos de iconos:', grupos.length);
