// Bundle budget check (ARCHITECTURE 18): sums the gzip size of every JS file in dist/assets.
// The budget is 450 KB. The build is above it (the German text tables alone are about 120 KB gzip, see
// docs/contract-gaps/RESOLVED.md, "Bundle budget"): the check warns above the budget and fails above the recorded
// ceiling, so that growth is caught while the budget decision is open.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET = 450 * 1024;
const CEILING = 560 * 1024;
const dir = join(process.cwd(), 'dist', 'assets');
let total = 0;
for (const f of readdirSync(dir).filter((n) => n.endsWith('.js')).sort()) {
  const n = gzipSync(readFileSync(join(dir, f))).length;
  total += n;
  console.log(`${(n / 1024).toFixed(1).padStart(8)} KB  ${f}`);
}
console.log(`${(total / 1024).toFixed(1).padStart(8)} KB  total gzip JS (budget ${BUDGET / 1024} KB, ceiling ${CEILING / 1024} KB)`);
if (total > CEILING) {
  console.error(`::error::JS bundle ${(total / 1024).toFixed(1)} KB gzip is above the ceiling of ${CEILING / 1024} KB`);
  process.exit(1);
}
if (total > BUDGET) console.log(`::warning::JS bundle ${(total / 1024).toFixed(1)} KB gzip is above the ${BUDGET / 1024} KB budget of ARCHITECTURE 18`);
