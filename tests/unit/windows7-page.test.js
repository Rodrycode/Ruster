const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const GUION = fs.readFileSync(path.join(__dirname, '../../windows7/page.js'), 'utf8');
// Un motor sin nada de lo que ha ido llegando: se le quita a uno nuevo.
const QUITA = `
  for (const k of ['toReversed', 'toSorted', 'toSpliced', 'with']) { delete Array.prototype[k]; delete Object.getPrototypeOf(Int8Array.prototype)[k]; }
  for (const k of ['union', 'intersection', 'difference', 'symmetricDifference', 'isSubsetOf', 'isSupersetOf', 'isDisjointFrom']) delete Set.prototype[k];
  { const I = Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()));
    for (const k of ['map', 'filter', 'take', 'drop', 'flatMap', 'toArray', 'forEach', 'some', 'every', 'find', 'reduce']) delete I[k]; }
  delete globalThis.Iterator; delete Object.groupBy; delete Map.groupBy; delete Promise.withResolvers; delete Promise.try; delete Array.fromAsync;
  delete String.prototype.isWellFormed; delete String.prototype.toWellFormed; delete RegExp.escape;`;
const motor = (viejo, v = 0) => {
  const c = vm.createContext({ AbortSignal: class {}, AbortController, console });
  vm.runInContext(
    'globalThis.URL = class { constructor(u) { if (!/^\\w+:/.test(u)) throw TypeError("no"); this.href = u; } }',
    c,
  );
  if (viejo) {
    vm.runInContext(QUITA, c);
    assert.equal(
      vm.runInContext('typeof [].toSorted + typeof new Set().union + typeof Promise.withResolvers', c),
      'undefined'.repeat(3),
    );
    vm.runInContext(
      GUION.replace('__VERSION__', () => v),
      c,
    );
  }
  return x => vm.runInContext(`(async () => JSON.stringify(await (${x})()))()`, c);
};
const IGUAL = [
  '() => { const a = [3, 1, 2]; return [a.toSorted(), a.toSorted((x, y) => y - x), a.toReversed(), a.toSpliced(1, 1, 9, 8), a.with(-1, 7), a]; }',
  '() => { try { [1].with(5, 0); } catch (e) { return e.name; } }',
  '() => { try { [1].toSorted(3); } catch (e) { return e.name; } }',
  '() => [...new Int8Array([3, 1, 2]).toSorted(), ...new Int8Array([3, 1]).toReversed(), ...new Int8Array([3, 1]).with(0, 5)]',
  '() => { const a = new Set([1, 2, 3]), b = new Set([3, 4]); return ["union", "intersection", "difference", "symmetricDifference"].map(k => [...a[k](b)]); }',
  '() => { const a = new Set([1, 2]), b = new Set([1, 2, 3]); return [a.isSubsetOf(b), b.isSubsetOf(a), b.isSupersetOf(a), a.isSupersetOf(b), a.isDisjointFrom(new Set([9])), a.isDisjointFrom(b)]; }',
  '() => [...new Set([1]).union(new Map([[5, 6]]))]',
  '() => [Object.groupBy([1, 2, 3], x => (x % 2 ? "impar" : "par")), [...Map.groupBy([1, 2, 3], x => x % 2)]]',
  '() => { const { promise, resolve } = Promise.withResolvers(); resolve(4); return promise; }',
  '() => Array.fromAsync([Promise.resolve(1), 2], x => x * 2)',
  '() => Array.fromAsync({ length: 2, 0: "a", 1: Promise.resolve("b") })',
  '() => { const f = () => [1, 2, 3, 4].values(); return [f().map(x => x * 2).toArray(), f().filter(x => x > 2).toArray(), f().take(2).toArray(), f().drop(3).toArray(), f().flatMap(x => [x, x]).toArray(), f().some(x => x > 3), f().every(x => x > 3), f().find(x => x > 1), f().reduce((a, b) => a + b)]; }',
  '() => [Iterator.from([1, 2]).map(x => x + 1).toArray(), Iterator.from({ next: () => ({ done: true }) }).toArray()]',
  '() => ["a\\ud800".isWellFormed(), "a😀".isWellFormed(), "a\\ud800b".toWellFormed() === "a\\ufffdb"]',
  '() => Object.keys([]).length + Object.keys(Array.prototype).length + (() => { let n = 0; for (const k in []) n++; return n; })()',
];
// Estas son tan nuevas que puede que aquí tampoco estén: con el resultado escrito.
const SALE = {
  '() => Promise.try(() => { throw Error("x"); }).catch(e => e.message)': '"x"',
  '() => Promise.try((a, b) => a + b, 1, 2)': '3',
  '() => ["a.b*c", "(x)[y]"].map(s => new RegExp("^" + RegExp.escape(s) + "$").test(s))': '[true,true]',
};
for (const [x, r] of Object.entries(SALE))
  test('Windows 7: ' + x.slice(6, 80), async () => assert.equal(await motor(true)(x), r));
for (const x of IGUAL)
  test('Windows 7, igual que un motor nuevo: ' + x.slice(6, 80), async () => {
    assert.equal(await motor(true)(x), await motor(false)(x));
  });
test('Windows 7: no se ve que son de fuera, y no pisan las que ya haya', async () => {
  const m = motor(true);
  assert.match(await m('() => Function.prototype.toString.call([].toSorted)'), /native code/);
  assert.equal(await m('() => [].toSorted.name + Set.prototype.union.name'), '"toSortedunion"');
  assert.equal(await m('() => URL.canParse("https://a.es") && !URL.canParse("nada")'), 'true');
});
