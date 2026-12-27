// PRUEBA de la rama prueba/4-dock-mac: ¿carga macOS un complemento del Dock sin firma de Apple? No es para unir.
import { spawnSync } from 'node:child_process';
if (process.platform !== 'darwin') process.exit(0);
const r = spawnSync('bash', ['tests/smoke/dock.sh'], { stdio: 'inherit' });
process.exit(r.status ?? 1);
