const fs = require('fs');
const path = require('path');

const p = path.join(__dirname, '..', 'server', 'database', 'schema.ts');
let text = fs.readFileSync(p, 'utf8');

const before = (text.match(/current_setting\('app\.user_id'/g) || []).length;

text = text.replace(
  /\.default\(\s*sql`CASE\s*\n\s*WHEN \(current_setting\('app\.user_id'::text, true\) = ''::text\) THEN NULL`\s*\)/g,
  ".default(sql`NULL`)",
);

const after = (text.match(/current_setting\('app\.user_id'/g) || []).length;
const nullDefaults = (text.match(/\.default\(sql`NULL`\)/g) || []).length;

fs.writeFileSync(p, text, 'utf8');
console.log('broken defaults before:', before, 'after:', after, '| null defaults:', nullDefaults);
