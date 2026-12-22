# Backend cost calculator

What your app's backend will cost each month on Mudbase, Supabase, Appwrite and Firebase, with email sending included.

Mudbase makes this tool. It is not always the cheapest answer, and the tool says so when it isn't.

## Use it

Open `index.html` in a browser. It is one file, needs no server and sends nothing anywhere.

## Use it in code

```js
const { compare } = require('./calc.js');
compare({ mau: 3000, requests: 400000, functions: 50000, dbGb: 0.5, storageGb: 10, egressGb: 20, emails: 8000 });
// [{ name: 'Mudbase', plan: 'Basic', total: 17.48, lines: [...] }, ...] cheapest first
```

## How it works

- It prices every plan that fits your numbers and shows the cheapest one from each provider.
- Supabase, Appwrite and Firebase bills include Resend for email, because their plans do not include app email. Mudbase plans do.
- Mudbase overage rates come from its public plans API: extra database is $1.35 to $1.50 per GB and extra bandwidth is $0.25 per GB.
- Appwrite and Firebase charge per database read and write. We count 3 reads and 0.3 writes for each request. Change `readsPerRequest` and `writesPerRequest` if your app differs.
- Not included: bigger database servers, function compute time, text messages, support plans and tax.

Prices were checked on 22 December 2026. Each source is listed at the top of `calc.js`.

## Fix a price

Prices change. Edit the number in `calc.js`, run `npm test` and `npm run build`, and open a pull request with a link to the pricing page.

## Licence

MIT
