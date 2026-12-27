'use strict';
// Read-only check against a real server, for after a NetSapiens upgrade. Prints counts, never call details.
//   NS_SERVER=... NS_API_KEY=... NS_TEST_DOMAIN=... npm run test:live
// Optional: NS_TEST_DAYS (default 14). Choose a domain with more than 100 calls in that time.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run } = require('./harness.js');

const { NS_SERVER, NS_API_KEY, NS_TEST_DOMAIN } = process.env;
if (!NS_SERVER || !NS_API_KEY || !NS_TEST_DOMAIN) {
	console.error('Set NS_SERVER, NS_API_KEY and NS_TEST_DOMAIN.');
	process.exit(1);
}

async function http(options) {
	if ((options.method ?? 'GET') !== 'GET') throw new Error('The live test only reads');
	const url = new URL(options.url);
	for (const [k, v] of Object.entries(options.qs ?? {})) url.searchParams.set(k, String(v));
	const res = await fetch(url, { headers: options.headers, signal: AbortSignal.timeout(20000) });
	if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { statusCode: res.status });
	return res.json();
}
const live = (operation, values) =>
	run(operation, { 'path.domain': NS_TEST_DOMAIN, ...values }, http, { server: NS_SERVER, bearerToken: NS_API_KEY });

const end = Date.now() - 3600e3;
const start = end - Number(process.env.NS_TEST_DAYS ?? 14) * 86400e3;
const utc = (ms) => new Date(ms).toISOString();
const newYork = (ms) => `${new Date(ms - 5 * 3600e3).toISOString().slice(0, 19)}-05:00`;
const range = { 'query.datetime-start': utc(start), 'query.datetime-end': utc(end) };
const ids = (rows) => rows.map((r) => r.id);

test('live', async (t) => {
	const calls = await live('GetDomainsByCdrs', range);
	t.diagnostic(`${calls.length} calls`);
	assert.ok(calls.length > 100, 'needs more than 100 calls: raise NS_TEST_DAYS or choose a busier domain');

	await t.test('the list agrees with the count', async () => {
		const [count] = await live('GetDomainsByCdrsCount', range);
		assert.equal(calls.length, count.total);
	});
	await t.test('Search CDRs returns the same calls', async () => {
		assert.deepEqual(ids(await live('GetDomainsByCdrs_2', range)), ids(calls));
	});
	await t.test('a large manual Limit keeps every field', async () => {
		const rows = await live('GetDomainsByCdrs', { ...range, 'pagination.returnAll': false, 'pagination.limit': 101 });
		assert.deepEqual(Object.keys(rows[0]).sort(), Object.keys(calls[0]).sort());
	});
	await t.test('an offset selects the same calls as UTC', async () => {
		const whole = (ms) => Math.floor(ms / 1000) * 1000;
		const same = { 'query.datetime-start': newYork(whole(start)), 'query.datetime-end': newYork(whole(end)) };
		assert.deepEqual(ids(await live('GetDomainsByCdrs', same)), ids(calls));
	});
	await t.test('each trace operation returns its own format', async () => {
		const traced = calls.find((c) => c['prefilled-trace-api']);
		assert.ok(traced, 'no call has a trace link');
		const query = {};
		new URLSearchParams(traced['prefilled-trace-api'].split('?')[1]).forEach((v, k) => (query[`query.${k}`] = v));
		for (const [operation, key] of [['GetSipFlow', 'svg'], ['GetCradle2Grave', 'cradle'], ['GetCallTrace', 'csv']]) {
			const [trace] = await run(operation, query, http, { server: NS_SERVER, bearerToken: NS_API_KEY });
			assert.ok(key in trace, `${operation} has no ${key}`);
		}
	});
});
