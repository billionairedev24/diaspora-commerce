// Real checkouts: fill the cart, place the order and pay with Stripe's TEST Visa, so UAT has orders to work with.
//
//   K6_VUS=5 CHECKOUT_ORDERS=200 tools/perf/run-k6.sh checkout
//
//   K6_VUS               concurrent shoppers (default 1). Never more than the number of accounts: an account has ONE cart.
//   CHECKOUT_ORDERS      orders to place in total (default 5)
//   CHECKOUT_ITEMS       most different products in one order (default 1): each order takes 1 to that many
//   CHECKOUT_QTY         most units of each product (default 1): each line takes 1 to that many
//   Accounts, one of:
//   LOAD_USERS=10000 LOAD_PASSWORD=...   the accounts made by tools/perf/load-users.sh; each shopper signs in like a person
//                        CHECKOUT_PER_USER  orders before moving to the next account (default 10)
//   CHECKOUT_ACCOUNTS    or a JSON file of already signed-in shoppers (default .local/checkout-accounts.json):
//                        [{"name":"load1","cookie":"at_session=..."}, ...]   Each needs a saved address. Keep it out of git.
//   CHECKOUT_PRODUCTS    exactly what to buy: product codes or product page links, comma separated (recommended)
//   PERF_SEARCH_Q        otherwise, what to search for; separate several searches with commas
//   CHECKOUT_FULFILMENT  preference order (default "afrotransact_delivery,seller_ships,pickup")
//
// It WRITES: every order is real (stock, emails, staff queues), and each account's cart is emptied first.
// It refuses any target that is not UAT or your own machine, and any Stripe key that is not a test key.
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import http from 'k6/http';
import { Counter, Rate, Trend } from 'k6/metrics';

import { gateway, market, searchQ } from '../lib/env.js';

const hostOf = (url) => url.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
const LOCAL = ['localhost', '127.0.0.1'].includes(hostOf(gateway));
if (!LOCAL && !/^(uat|[a-z-]+-uat)\./.test(hostOf(gateway))) {
  throw new Error(`Refusing to place orders on ${hostOf(gateway)}: only UAT or your own machine.`);
}
const origin = gateway.match(/^https?:\/\/[^/]+/)[0];
// A stand-in for Stripe is only allowed when everything runs on this machine (testing the script itself).
const stripeApi = (LOCAL && __ENV.STRIPE_API_URL) || 'https://api.stripe.com';

const loadUsers = Number(__ENV.LOAD_USERS || 0);
const domain = __ENV.LOAD_DOMAIN || 'loadtest.afrotransact.test';
const password = __ENV.LOAD_PASSWORD || '';
// Breaking-point mode: CHECKOUT_STEPS=10,20,30 ramps to each number of shoppers in turn (CHECKOUT_STEP_TIME held, 2m by
// default) and stops the run once orders fail or placing one gets very slow.
const steps = (__ENV.CHECKOUT_STEPS || '').split(',').map((v) => Number(v.trim())).filter((v) => v > 0);
const stepTime = __ENV.CHECKOUT_STEP_TIME || '2m';
// Each new shopper signs in once; the gateway allows about 10 sign-ins a minute from one address.
if (steps.some((v, i) => v - (steps[i - 1] || 0) > 10)) throw new Error('CHECKOUT_STEPS may rise by at most 10 shoppers at a time (sign-in rate limit).');
if (steps.length && !loadUsers) throw new Error('CHECKOUT_STEPS needs the load accounts (LOAD_USERS).');
// In that mode a shopper keeps one account, so sign-ins do not pile up.
const perUser = Number(__ENV.CHECKOUT_PER_USER || (steps.length ? 1000000 : 10));
if (loadUsers && !password) throw new Error('Set LOAD_PASSWORD to the template account’s password.');
const accounts = loadUsers ? [] : JSON.parse(open(__ENV.CHECKOUT_ACCOUNTS || '../../../../.local/checkout-accounts.json'));
const total = Number(__ENV.CHECKOUT_ORDERS || 5);
const maxItems = Math.max(1, Number(__ENV.CHECKOUT_ITEMS || 1));
const maxQty = Math.max(1, Number(__ENV.CHECKOUT_QTY || 1));
const upTo = (n) => 1 + Math.floor(Math.random() * n);
const vus = steps.length
  ? Math.min(Math.max(...steps), loadUsers)
  : Math.min(Number(__ENV.LOAD_VUS || 1), loadUsers || accounts.length, total);
const fulfilment = (__ENV.CHECKOUT_FULFILMENT || 'afrotransact_delivery,seller_ships,pickup').split(',');

const placed = new Counter('orders_placed');
const failed = new Counter('orders_failed');
const orderTime = new Trend('order_time', true);
const failureRate = new Rate('order_failure_rate');

const ramp = {
  executor: 'ramping-vus',
  startVUs: 0,
  stages: steps.flatMap((target) => [{ duration: '1m', target }, { duration: stepTime, target }]),
};
const stop = (threshold) => [{ threshold, abortOnFail: true, delayAbortEval: '2m' }];

export const options = {
  scenarios: { checkout: steps.length ? ramp : { executor: 'shared-iterations', vus, iterations: total, maxDuration: '12h' } },
  thresholds: steps.length ? {
    order_failure_rate: stop('rate<0.05'),
    'http_req_duration{step:place}': stop('p(95)<15000'),
  } : {
    orders_placed: ['count>0'],
    orders_failed: [`count<=${Math.floor(total * 0.05)}`],
    'http_req_duration{step:place}': ['p(95)<5000'],
    'http_req_duration{step:summary}': ['p(95)<3000'],
    'http_req_duration{step:cart}': ['p(95)<1500'],
  },
};

function call(method, account, path, step, body, extra) {
  const headers = { Accept: 'application/json', Cookie: account.cookie, Origin: origin, ...extra };
  if (body) headers['Content-Type'] = 'application/json';
  return http.request(method, `${gateway}${path}`, body ? JSON.stringify(body) : null, { headers, tags: { step, name: step } });
}

const json = (r) => {
  try {
    return r.json();
  } catch (e) {
    return null;
  }
};
// Status and problem code only: never cookies, secrets or personal data.
const why = (r) => `HTTP ${r.status} ${(json(r) || {}).code || ''}`.trim();

const retryAfter = (r) => Math.min(Number(r.headers['Retry-After']) || 15, 120);

// Identity only shows its sign-in page to a request that asks for HTML, as a browser does (otherwise 401).
const AS_BROWSER = { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' };
// Where a sign-in stopped: status and path only (no query: it can hold one-time codes).
// The gateway's short reason (/signin?error=exchange_failed) is kept: it is a fixed word, never a secret.
const stopped = (step, r) => {
  const reason = (String(r.url).match(/[?&]error=([a-z_]+)/) || [])[1];
  return `${step}: HTTP ${r.status} at ${String(r.url).split('?')[0]}${reason ? ` (${reason})` : ''}`;
};

/** Signs in through the storefront and identity's own sign-in page, as a browser does. */
function signIn(email) {
  let problem = 'the sign-in rate limit did not clear';
  for (let attempt = 0; attempt < 20; attempt += 1) {
    http.cookieJar().clear(origin);
    const page = http.get(`${gateway}/v1/auth/login?returnTo=${encodeURIComponent(`${origin}/`)}`, { headers: AS_BROWSER, tags: { step: 'signin', name: 'signin-page' } });
    if (page.status === 429) {
      sleep(retryAfter(page));
      continue;
    }
    if (page.status !== 200 || !page.body || !page.body.includes('name="password"')) {
      // After a rate-limited attempt identity may still know this shopper and send them straight back, signed in. Cookies
      // are fresh each iteration, so such a session is this account's.
      const held = (http.cookieJar().cookiesForURL(`${origin}/`).at_session || [])[0];
      if (held && page.status === 200) return { account: { name: email.split('@')[0], cookie: `at_session=${held}` } };
      return { problem: stopped('sign-in page did not load', page) };
    }
    const done = page.submitForm({ formSelector: 'form[action$="/login"]', fields: { username: email, password }, params: { headers: AS_BROWSER, tags: { step: 'signin', name: 'signin' } } });
    if (done.status === 429) {
      sleep(retryAfter(done));
      continue;
    }
    const session = (http.cookieJar().cookiesForURL(`${origin}/`).at_session || [])[0];
    if (session) return { account: { name: email.split('@')[0], cookie: `at_session=${session}` } };
    problem = stopped(String(done.url).includes('/mfa') ? 'two-step verification is asked for' : 'sign-in not completed', done);
    break;
  }
  return { problem };
}

// Per shopper (each has its own copy): who is signed in, and how many orders that account has tried.
let current = null;
let used = 0;
let turn = 0;

function shopper() {
  if (!loadUsers) return accounts[(exec.vu.idInTest - 1) % accounts.length];
  if (current && used < perUser) {
    used += 1;
    return current;
  }
  // No two shoppers share an account at the same time: each walks its own slice of the list.
  const index = ((exec.vu.idInTest - 1 + turn * vus) % loadUsers) + 1;
  turn += 1;
  const email = `load${String(index).padStart(5, '0')}@${domain}`;
  const { account, problem } = signIn(email);
  current = account || null;
  used = 1;
  if (!current) fail({ name: email.split('@')[0] }, `could not sign in. ${problem}`);
  return current;
}

export function setup() {
  console.log(steps.length
    ? `checkout: ramping through ${steps.join(', ')} shoppers, ${loadUsers} account(s)`
    : `checkout: ${total} orders, ${vus} concurrent shopper(s), ${loadUsers || accounts.length} account(s)`);
  for (const a of accounts) {
    const me = call('GET', a, '/v1/me', 'me');
    if (me.status !== 200 || !(json(me) || {}).authenticated) {
      exec.test.abort(`Account "${a.name}" is not signed in (${why(me)}). Sign in again and update its cookie.`);
    }
  }
  const offers = [];
  const wanted = (__ENV.CHECKOUT_PRODUCTS || '').split(',').map((v) => v.trim()).filter(Boolean);
  for (const value of wanted) {
    // A product code, or the address of its page (…/p/<code>?…).
    const code = value.split('?')[0].split('#')[0].replace(/\/+$/, '').split('/').pop();
    const r = call('GET', accounts[0] || { cookie: '' }, `/v1/products/${encodeURIComponent(code)}?market=${market}`, 'product');
    const offerId = (((json(r) || {}).buyBox) || {}).offerId;
    if (!offerId) exec.test.abort(`Product "${code}" cannot be bought (${why(r)}). Check it is live and in stock.`);
    offers.push(offerId);
  }
  for (const q of wanted.length ? [] : searchQ.split(',')) {
    const r = http.get(`${gateway}/v1/search?q=${encodeURIComponent(q.trim())}&market=${market}&limit=24`, { tags: { step: 'search' } });
    for (const hit of (json(r) || {}).hits || []) if (hit.offerId) offers.push(hit.offerId);
  }
  if (offers.length === 0) exec.test.abort(`Nothing to buy: search for "${searchQ}" returned no offers.`);
  return { offers };
}

function fail(account, what) {
  // Order numbers are removed so that the report can group the reasons.
  failed.add(1, { reason: what.replace(/\b(order|for) [A-Z0-9][A-Z0-9-]{3,}/g, '$1 …').slice(0, 140) });
  failureRate.add(true);
  console.warn(`[${account.name}] ${what}`);
  sleep(2);
}

function emptyCart(account) {
  const cart = json(call('GET', account, '/v1/cart', 'cart')) || {};
  for (const p of cart.packages || []) {
    for (const line of p.lines) call('DELETE', account, `/v1/cart/items/${encodeURIComponent(line.lineId)}`, 'cart');
  }
}

/** One delivery choice per package, or null when a package can't be fulfilled any preferred way. */
function choose(packages) {
  const out = [];
  for (const p of packages) {
    const option = fulfilment.find((key) => p.deliveryOptions.some((o) => o.key === key && !o.feeUnknown) && (key !== 'pickup' || (p.pickupPoints || []).length > 0));
    if (!option) return null;
    out.push(option === 'pickup' ? { packageId: p.packageId, option, pickupPointId: p.pickupPoints[0].id } : { packageId: p.packageId, option });
  }
  return out;
}

function pay(conf, publishableKey) {
  const intent = conf.paymentClientSecret.split('_secret_')[0];
  return http.post(
    `${stripeApi}/v1/payment_intents/${intent}/confirm`,
    { client_secret: conf.paymentClientSecret, payment_method: 'pm_card_visa', return_url: `${origin}/checkout/complete?order=${conf.orderNumber}` },
    { headers: { Authorization: `Bearer ${publishableKey}` }, tags: { step: 'pay', name: 'pay' } },
  );
}

export default function order(data) {
  const account = shopper();
  if (!account) return;
  const started = Date.now();
  emptyCart(account);

  // Different products, picked at random; never more than were named.
  const pool = data.offers.slice();
  for (let n = Math.min(upTo(maxItems), pool.length); n > 0; n -= 1) {
    const offerId = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const added = call('POST', account, '/v1/cart/items', 'cart', { offerId, quantity: upTo(maxQty) });
    if (added.status >= 300) return fail(account, `add to cart: ${why(added)} ${String((json(added) || {}).detail || '').slice(0, 160)}`);
  }

  const got = call('GET', account, '/v1/checkout/summary', 'summary');
  const summary = json(got);
  if (got.status !== 200 || !summary) return fail(account, `checkout summary: ${why(got)}`);
  // Checked before anything is ordered: a live key stops the whole run.
  if (!String(summary.publishableKey || '').startsWith('pk_test_')) exec.test.abort('Stripe is not in TEST mode here. Nothing was ordered.');
  const address = summary.addresses.find((a) => a.isDefault) || summary.addresses[0];
  if (!address) return fail(account, 'no saved address: add one in the storefront');
  if (summary.taxEstimateStatus !== 'ESTIMATED') return fail(account, `no tax estimate (${summary.taxUnavailableReason || summary.taxEstimateStatus})`);
  const deliverySelections = choose(summary.packages);
  if (!deliverySelections) return fail(account, 'this product cannot be delivered or picked up for this address');

  const res = call(
    'POST', account, '/v1/checkout/orders', 'place',
    { addressId: address.id, deliverySelections, newPaymentMethod: true, taxQuoteId: summary.taxQuoteId },
    { 'Idempotency-Key': `load-${exec.vu.idInTest}-${exec.scenario.iterationInTest}-${started}` },
  );
  let conf = json(res);
  if ((res.status !== 201 && res.status !== 202) || !conf) return fail(account, `place order: ${why(res)}`);

  if (conf.paymentClientSecret) {
    const paid = pay(conf, summary.publishableKey);
    if (paid.status !== 200) return fail(account, `payment for ${conf.orderNumber}: HTTP ${paid.status} ${((json(paid) || {}).error || {}).code || ''}`);
  }
  if (conf.status !== 'placed') {
    conf = json(call('POST', account, `/v1/checkout/orders/${encodeURIComponent(conf.orderNumber)}/confirm`, 'confirm')) || conf;
    for (let i = 0; conf.status === 'processing' && i < 15; i += 1) {
      sleep(1);
      conf = json(call('GET', account, `/v1/checkout/orders/${encodeURIComponent(conf.orderNumber)}`, 'confirm')) || conf;
    }
  }
  if (!check(conf, { 'order placed': (c) => c.status === 'placed' })) return fail(account, `order ${conf.orderNumber} ended as ${conf.status}`);
  placed.add(1);
  failureRate.add(false);
  orderTime.add(Date.now() - started);
  console.log(`[${account.name}] placed ${conf.orderNumber}`);
  sleep(1);
}
