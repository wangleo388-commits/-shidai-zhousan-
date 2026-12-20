const fs = require('fs');
const path = require('path');

const sqlPath = path.join(__dirname, '..', 'drizzle', '0000_init.sql');
let text = fs.readFileSync(sqlPath, 'utf8');

const parts = text.split('--> statement-breakpoint');
const out = [];

for (const raw of parts) {
  let stmt = raw.trim();
  if (!stmt) continue;

  if (/^CREATE TABLE\s+"/i.test(stmt)) {
    stmt = stmt.replace(/^CREATE TABLE\s+/i, 'CREATE TABLE IF NOT EXISTS ');
  } else if (/^CREATE UNIQUE INDEX\s+"/i.test(stmt)) {
    stmt = stmt.replace(
      /^CREATE UNIQUE INDEX\s+/i,
      'CREATE UNIQUE INDEX IF NOT EXISTS ',
    );
  } else if (/^CREATE INDEX\s+"/i.test(stmt)) {
    stmt = stmt.replace(/^CREATE INDEX\s+/i, 'CREATE INDEX IF NOT EXISTS ');
  } else if (/^ALTER TABLE\s+"/i.test(stmt)) {
    stmt = `DO $$
BEGIN
  ${stmt.replace(/;\s*$/, '')};
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;`;
  }
  out.push(stmt);
}

fs.writeFileSync(sqlPath, out.join('\n--> statement-breakpoint\n') + '\n', 'utf8');
console.log('statements:', out.length);
console.log(
  'create table if not exists:',
  (out.join('\n').match(/CREATE TABLE IF NOT EXISTS/g) || []).length,
);
console.log(
  'wrapped alter:',
  (out.join('\n').match(/EXCEPTION WHEN duplicate_object/g) || []).length,
);
