#!/usr/bin/env node
/**
 * Writes the date the bundled catalogue was last committed into src/lib/seo/catalogue-date.ts.
 *   node scripts/stamp-catalogue-date.mjs          # uses `git log -1 --format=%cI -- src/lib/data/catalogue.gen.json`
 *   node scripts/stamp-catalogue-date.mjs 2026-12-08T10:00:00+00:00   # or give the date yourself
 * Run it after rebuilding and committing the catalogue, then commit the changed file. Needs real git
 * history (not a shallow clone), which is why it is a manual step and not part of the build.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../src/lib/seo/catalogue-date.ts', import.meta.url);
let date = process.argv[2];
if (!date) {
  date = execFileSync('git', ['log', '-1', '--format=%cI', '--', 'src/lib/data/catalogue.gen.json'], { encoding: 'utf8', cwd: new URL('..', import.meta.url) }).trim();
}
if (!date || Number.isNaN(Date.parse(date))) { console.error('No valid date found (shallow clone or file not committed?). Pass one as an argument.'); process.exit(1); }
const src = readFileSync(file, 'utf8');
const out = src.replace(/export const CATALOGUE_DATE = '[^']*';/, `export const CATALOGUE_DATE = '${date}';`);
if (out === src && !src.includes(`'${date}'`)) { console.error('Could not find the CATALOGUE_DATE line.'); process.exit(1); }
writeFileSync(file, out);
console.log(`CATALOGUE_DATE = ${date}`);
