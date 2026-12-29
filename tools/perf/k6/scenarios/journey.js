// The shopper journey (home, search, a product page) under one of six load profiles.
//
//   K6_PROFILE=smoke|load|stress|spike|soak|breakpoint   (default load)
//   K6_VUS=50          the peak number of concurrent users (the "x" users). Through run-k6.sh it is K6_VUS or PERF_VUS (10); set it.
//   K6_HOLD=10m        how long the peak is held (load and soak; defaults: load 10m, soak 1h)
//   K6_RATE_MAX=300    breakpoint only: the highest requests-per-second to climb to
//
// See docs/runbooks/load-testing.md for what each profile is for and how to read the result.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { gateway, search, market, zip, searchQ, authHeaders } from '../lib/env.js';

const profile = (__ENV.K6_PROFILE || 'load').toLowerCase();
const peak = Number(__ENV.LOAD_VUS || 50);
const hold = __ENV.K6_HOLD || (profile === 'soak' ? '1h' : '10m');
const rateMax = Number(__ENV.K6_RATE_MAX || 300);

const at = (fraction) => Math.max(1, Math.round(peak * fraction));
const step = (fraction, duration) => ({ target: at(fraction), duration });

const profiles = {
  // A few users for half a minute: does the script and the stack work at all?
  smoke: { executor: 'constant-vus', vus: 2, duration: '30s' },
  // The expected number of users: ramp up, hold, ramp down.
  load: { executor: 'ramping-vus', startVUs: 0, stages: [step(1, '2m'), step(1, hold), step(0, '1m')], gracefulRampDown: '30s' },
  // Steps past the expected load to find where it bends.
  stress: {
    executor: 'ramping-vus', startVUs: 0, gracefulRampDown: '30s',
    stages: [step(0.5, '2m'), step(0.5, '3m'), step(1, '2m'), step(1, '3m'), step(1.5, '2m'), step(1.5, '3m'), step(2, '2m'), step(2, '3m'), step(0, '2m')],
  },
  // A sudden jump and a sudden drop: a campaign email, a news mention.
  spike: {
    executor: 'ramping-vus', startVUs: at(0.1), gracefulRampDown: '30s',
    stages: [step(0.1, '1m'), step(1, '10s'), step(1, '3m'), step(0.1, '10s'), step(0.1, '3m'), step(0, '30s')],
  },
  // Moderate load for a long time: leaks and slow growth.
  soak: { executor: 'ramping-vus', startVUs: 0, stages: [step(0.6, '5m'), step(0.6, hold), step(0, '2m')], gracefulRampDown: '30s' },
  // A rising request rate until the limits below stop the run: the most the stack takes.
  breakpoint: {
    executor: 'ramping-arrival-rate', startRate: 5, timeUnit: '1s', preAllocatedVUs: peak, maxVUs: peak * 10,
    stages: [{ target: rateMax, duration: '20m' }],
  },
};

if (!profiles[profile]) {
  throw new Error(`Unknown K6_PROFILE "${profile}". Use: ${Object.keys(profiles).join(', ')}`);
}

// A threshold on a tag makes k6 print that step on its own line in the summary. count>0 fails a run that skipped a step
// (for example no product page because search found nothing).
const perStep = {};
for (const name of ['home', 'search', 'product']) {
  perStep[`http_req_duration{step:${name}}`] = ['p(95)<1200'];
  perStep[`http_req_failed{step:${name}}`] = ['rate<0.05'];
  perStep[`http_reqs{step:${name}}`] = ['count>0'];
}

export const options = {
  scenarios: { journey: profiles[profile] },
  thresholds: {
    http_req_failed: profile === 'breakpoint' ? [{ threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '1m' }] : ['rate<0.05'],
    http_req_duration: profile === 'breakpoint' ? [{ threshold: 'p(95)<2000', abortOnFail: true, delayAbortEval: '1m' }] : ['p(95)<1200'],
    ...perStep,
  },
};

export default function journey() {
  const headers = { ...authHeaders(), Accept: 'application/json' };

  const home = http.get(`${gateway}/v1/home?market=${market}&zip=${zip}`, { headers, tags: { step: 'home' } });
  check(home, { 'home 200': (r) => r.status === 200 });
  sleep(1 + Math.random() * 2);

  const found = http.get(`${search}/v1/search?q=${encodeURIComponent(searchQ)}&market=${market}&limit=24`, { headers, tags: { step: 'search' } });
  check(found, { 'search 200': (r) => r.status === 200 });
  sleep(1 + Math.random() * 2);

  let atin = '';
  try {
    const hits = found.json('hits');
    if (Array.isArray(hits) && hits.length > 0) {
      atin = hits[Math.floor(Math.random() * hits.length)].atin || '';
    }
  } catch (e) {
    atin = '';
  }
  if (atin) {
    const product = http.get(`${gateway}/v1/products/${encodeURIComponent(atin)}?market=${market}&zip=${zip}`, { headers, tags: { step: 'product' } });
    check(product, { 'product 200': (r) => r.status === 200 });
  }
  sleep(1 + Math.random() * 3);
}
