const test = require('node:test'), a = require('node:assert');
const { compare, resend, DEFAULTS } = require('./calc.js');
const get = (r, n) => r.find(x => x.name.startsWith(n));
test('default app', () => {
  const r = compare({});
  // Basic 12 + 1.3M requests 1.17 + 1.25 GB database 1.875 + 5 GB files 0.30 + 40 GB bandwidth 10 + 17,500 emails 8.75
  a.equal(get(r, 'Mudbase').total, 34.1);
  a.equal(get(r, 'Supabase').total, 45);             // Pro 25 + Resend Pro 20
});
test('hobby app is free everywhere it should be', () => {
  const r = compare({ mau: 100, requests: 20000, functions: 1000, dbGb: 0.1, storageGb: 0.5, egressGb: 1, emails: 50 });
  for (const x of r) a.equal(x.total, 0, x.name);
});
test('large user base: Mudbase is not always cheapest', () => {
  const r = compare({ mau: 300000, requests: 200e6, functions: 0, dbGb: 9, storageGb: 50, egressGb: 100, emails: 0 });
  a.equal(get(r, 'Supabase').total, Math.round((25 + 200000 * 0.00325 + 0.125) * 100) / 100);
  a.equal(get(r, 'Mudbase').total, 69 + 180 * 0.3 + 4 * 1.35 + 60 * 0.25); // Growth beats Scale here
});
test('Mudbase bills extra database by the GB and does not force a bigger plan', () => { const m = get(compare({ dbGb: 5, requests: 5e5, functions: 0, egressGb: 10 }), 'Mudbase'); a.equal(m.plan, 'Basic'); a.equal(m.total, 27.7); }); // 12 + 0.27 + 4.25 x 1.5 + 0.30 + 8.75
test('Mudbase bills extra bandwidth', () => a.equal(get(compare({ requests: 5e5, functions: 0, egressGb: 100 }), 'Mudbase').total, 45.7)); // 12 + 0.27 + 1.875 + 0.30 + 90 x 0.25 + 8.75;
test('supabase overages', () => {
  const s = get(compare({ mau: 150000, dbGb: 20, storageGb: 300, egressGb: 500, functions: 5e6, emails: 0 }), 'Supabase');
  a.equal(s.total, Math.round((25 + 50000 * .00325 + 12 * .125 + 200 * .0213 + 250 * .09 + 3 * 2) * 100) / 100);
});
test('resend picks the cheapest plan', () => {
  a.equal(resend(3000).total, 0); a.equal(resend(60000).total, 29); a.equal(resend(200000).total, 155 > 180 ? 180 : 155);
});
test('firebase counts reads and writes', () => {
  const f = get(compare({ mau: 1000, requests: 10e6, functions: 0, dbGb: 1, storageGb: 1, egressGb: 1, emails: 0, readsPerRequest: 3, writesPerRequest: .3 }), 'Firebase');
  a.equal(f.total, Math.round(((30e6 - 1.52e6) / 1e5 * .03 + (3e6 - .608e6) / 1e5 * .09) * 100) / 100);
});
test('bad input falls back to defaults', () => a.deepEqual(compare({ mau: 'x', emails: -4 }), compare(DEFAULTS)));
