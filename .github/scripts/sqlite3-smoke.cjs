// Prueba de humo de sqlite3: crea, escribe, consulta y borra una base temporal.
// Se ejecuta desde server/ para usar el sqlite3 instalado por el lockfile.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sqlite3 = require(path.resolve('node_modules/sqlite3'));

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bb-sqlite-smoke-')), 'smoke.sqlite');
const db = new sqlite3.Database(file);
const fail = (error) => { console.error(error); process.exit(1); };

db.serialize(() => {
  db.run('CREATE TABLE t(id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, precio INTEGER NOT NULL)');
  const insert = db.prepare('INSERT INTO t(nombre, precio) VALUES (?, ?)');
  for (let i = 1; i <= 100; i++) insert.run('item' + i, i * 100);
  insert.finalize();
  db.run('UPDATE t SET precio = precio * 2 WHERE id <= 10');
  db.run('DELETE FROM t WHERE id > 90');
  db.get('SELECT COUNT(*) AS n, SUM(precio) AS total FROM t', (error, row) => {
    if (error) return fail(error);
    // 90 filas; suma de 100..9000 en pasos de 100 más el doble de las 10 primeras.
    const expected = (100 * 90 * 91) / 2 + (100 * 10 * 11) / 2;
    if (row.n !== 90 || row.total !== expected) return fail(new Error(`Resultado inesperado: ${JSON.stringify(row)}`));
    db.close((closeError) => {
      if (closeError) return fail(closeError);
      fs.rmSync(path.dirname(file), { recursive: true, force: true });
      console.log(`sqlite3 ${sqlite3.VERSION}: CREATE/INSERT/UPDATE/DELETE/SELECT correctos (${row.n} filas); base temporal borrada.`);
    });
  });
});
