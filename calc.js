/* Backend cost calculator core. Prices are data, not opinions: every number has a source and a date.
   MIT licence. Works in Node and in the browser. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BackendCost = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const CHECKED = '22 December 2026';
  const SOURCES = {
    supabase: 'https://supabase.com/pricing',
    resend: 'https://resend.com/pricing',
    appwrite: 'https://appwrite.io/pricing',
    firebase: 'https://firebase.google.com/pricing',
    firestore: 'https://cloud.google.com/firestore/pricing',
    identity: 'https://cloud.google.com/identity-platform/pricing',
    mudbase: 'https://www.mudbase.dev/pricing',
    mudbasePlans: 'https://cloud.mudbase.dev/api/billing/plans'
  };
  const over = (used, included, price, unit = 1) => Math.max(0, used - included) / unit * price;
  const line = (label, amount) => ({ label, amount });
  const total = lines => lines.reduce((s, l) => s + l.amount, 0);
  const cheapest = options => options.filter(Boolean).sort((a, b) => a.total - b.total)[0];

  // Email sent through Resend, used for every stack that does not include sending.
  function resend(emails) {
    const opts = [];
    if (emails <= 3000) opts.push({ plan: 'Resend Free', lines: [line('Email: Resend Free (max 100 a day)', 0)] });
    opts.push({ plan: 'Resend Pro', lines: [line('Email: Resend Pro', 20), line('Extra emails', over(emails, 50000, 0.9, 1000))] });
    opts.push({ plan: 'Resend Scale', lines: [line('Email: Resend Scale', 90), line('Extra emails', over(emails, 100000, 0.9, 1000))] });
    opts.forEach(o => { o.total = total(o.lines); });
    return emails > 0 ? cheapest(opts) : { plan: '', lines: [], total: 0 };
  }

  function supabase(u) {
    const mail = resend(u.emails);
    const opts = [];
    if (u.mau <= 50000 && u.dbGb <= 0.5 && u.storageGb <= 1 && u.egressGb <= 5 && u.functions <= 500000)
      opts.push({ plan: 'Free', lines: [line('Supabase Free', 0), ...mail.lines], note: 'Free projects pause after a week without activity.' });
    opts.push({ plan: 'Pro', lines: [
      line('Supabase Pro', 25),
      line('Users over 100,000', over(u.mau, 100000, 0.00325)),
      line('Database over 8 GB', over(u.dbGb, 8, 0.125)),
      line('File storage over 100 GB', over(u.storageGb, 100, 0.0213)),
      line('Bandwidth over 250 GB', over(u.egressGb, 250, 0.09)),
      line('Functions over 2 million', over(u.functions, 2e6, 2, 1e6)),
      ...mail.lines
    ], note: 'Includes one Micro instance. A bigger database server costs extra.' });
    return finish('Supabase + Resend', opts, ['supabase', 'resend']);
  }

  function appwrite(u) {
    const mail = resend(u.emails);
    const reads = u.requests * u.readsPerRequest, writes = u.requests * u.writesPerRequest;
    const plans = [
      { plan: 'Free', price: 0, mau: 75e3, storage: 2, bw: 5, fn: 750e3, r: 500e3, w: 250e3, hard: true },
      { plan: 'Start', price: 10, mau: 100e3, storage: 40, bw: 80, fn: 1.5e6, r: 1e6, w: 500e3 },
      { plan: 'Pro', price: 25, mau: 200e3, storage: 150, bw: 2000, fn: 3.5e6, r: 1.75e6, w: 750e3 }
    ];
    const opts = plans.map(p => {
      if (p.hard && (u.mau > p.mau || u.storageGb + u.dbGb > p.storage || u.egressGb > p.bw || u.functions > p.fn || reads > p.r || writes > p.w)) return null;
      return { plan: p.plan, lines: [
        line('Appwrite ' + p.plan, p.price),
        line('Extra users', over(u.mau, p.mau, 3, 1000)),
        line('Extra storage', over(u.storageGb + u.dbGb, p.storage, 2.8, 100)),
        line('Extra bandwidth', over(u.egressGb, p.bw, 15, 100)),
        line('Extra function runs', over(u.functions, p.fn, 2, 1e6)),
        line('Extra database reads', over(reads, p.r, 0.06, 1e5)),
        line('Extra database writes', over(writes, p.w, 0.1, 1e5)),
        ...mail.lines
      ], note: p.hard ? 'Free projects pause after a week without activity.' : '' };
    });
    return finish('Appwrite + Resend', opts, ['appwrite', 'resend']);
  }

  function firebase(u) {
    const mail = resend(u.emails);
    const days = 30.4;
    const reads = u.requests * u.readsPerRequest, writes = u.requests * u.writesPerRequest;
    const auth = over(Math.min(u.mau, 1e5), 5e4, 0.0055) + over(Math.min(u.mau, 1e6), 1e5, 0.0046) + over(u.mau, 1e6, 0.0032);
    return finish('Firebase + Resend', [{ plan: 'Blaze (pay as you go)', lines: [
      line('Users over 50,000', auth),
      line('Firestore reads', over(reads, 50e3 * days, 0.03, 1e5)),
      line('Firestore writes', over(writes, 20e3 * days, 0.09, 1e5)),
      line('Firestore storage over 1 GB', over(u.dbGb, 1, 0.15)),
      line('File storage over 5 GB', over(u.storageGb, 5, 0.026)),
      line('Bandwidth over 30 GB', over(u.egressGb, 30, 0.12)),
      line('Functions over 2 million', over(u.functions, 2e6, 0.4, 1e6)),
      ...mail.lines
    ], note: 'Function compute time is not included, so a real bill can be higher.' }], ['firebase', 'firestore', 'identity', 'resend']);
  }

  function mudbase(u) {
    const req = u.requests + u.functions; // function runs count as API requests; there is no separate function charge
    const plans = [
      { plan: 'Free', price: 0, req: 50e3, storage: 2, db: 0.25, bw: 2, mail: 100, hard: true },
      { plan: 'Basic', price: 12, req: 200e3, reqOver: 0.9, storage: 15, stOver: 0.06, db: 0.75, dbOver: 1.5, bw: 10, mail: 2500, mailOver: 0.5 },
      { plan: 'Starter', price: 29, req: 1e6, reqOver: 0.5, storage: 100, stOver: 0.035, db: 2, dbOver: 1.35, bw: 30, mail: 20e3, mailOver: 0.4 },
      { plan: 'Growth', price: 69, req: 20e6, reqOver: 0.3, storage: 500, stOver: 0.03, db: 5, dbOver: 1.35, bw: 40, mail: 50e3, mailOver: 0.3 },
      { plan: 'Scale', price: 199, req: 50e6, reqOver: 0.25, storage: 1536, stOver: 0.04, db: 10, dbOver: 1.35, bw: 150, mail: 100e3, mailOver: 0.25 }
    ];
    const opts = plans.map(p => {
      if (p.hard) {
        if (req > p.req || u.storageGb > p.storage || u.dbGb > p.db || u.egressGb > p.bw || u.emails > p.mail) return null;
        return { plan: p.plan, lines: [line('Mudbase Free, email included', 0)], note: 'Free has hard limits.' };
      }
      return { plan: p.plan, lines: [
        line('Mudbase ' + p.plan + ', email included', p.price),
        line('Extra requests', over(req, p.req, p.reqOver, 1e6)),
        line('Extra database', over(u.dbGb, p.db, p.dbOver)),
        line('Extra file storage', over(u.storageGb, p.storage, p.stOver)),
        line('Extra bandwidth', over(u.egressGb, p.bw, 0.25)),
        line('Extra emails', over(u.emails, p.mail, p.mailOver, 1000))
      ], note: 'No charge per user. Every database is kept on three machines.' };
    });
    return finish('Mudbase', opts, ['mudbase', 'mudbasePlans']);
  }

  function finish(name, opts, sources) {
    const valid = opts.filter(Boolean).map(o => {
      const lines = o.lines.filter((l, i) => i === 0 || l.amount > 0.004 || /Resend/.test(l.label));
      return { ...o, lines, total: Math.round(total(o.lines) * 100) / 100 };
    });
    return { name, ...cheapest(valid), sources };
  }

  const DEFAULTS = { mau: 10000, requests: 1000000, functions: 500000, dbGb: 2, storageGb: 20, egressGb: 50, emails: 20000, readsPerRequest: 3, writesPerRequest: 0.3 };
  function compare(input) {
    const u = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS)) {
      const v = Number(input && input[k]);
      if (Number.isFinite(v) && v >= 0) u[k] = v;
    }
    return [mudbase(u), supabase(u), appwrite(u), firebase(u)].sort((a, b) => a.total - b.total);
  }
  return { compare, resend, DEFAULTS, SOURCES, CHECKED };
});
