const fs = require('fs');
const path = require('path');

const sqlPath = path.join(__dirname, '..', 'drizzle', '0000_init.sql');
let text = fs.readFileSync(sqlPath, 'utf8');

const before = (text.match(/current_setting\('app\.user_id'/g) || []).length;

text = text.replace(
  /DEFAULT CASE\s*\r?\n\s*WHEN \(current_setting\('app\.user_id'::text, true\) = ''::text\) THEN NULL/g,
  'DEFAULT NULL',
);

const after = (text.match(/current_setting\('app\.user_id'/g) || []).length;

const header = `DO $$
BEGIN
  CREATE TYPE "user_profile" AS ("id" uuid);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
`;

if (!text.startsWith('DO $$')) {
  text = header + text;
}

fs.writeFileSync(sqlPath, text, 'utf8');
console.log('broken defaults before:', before, 'after:', after);
console.log('header inserted:', text.startsWith('DO $$'));
