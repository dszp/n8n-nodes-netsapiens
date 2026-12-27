'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { field, run, listServer } = require('./harness.js');

const domain = 'acme.example';
const range = { 'query.datetime-start': '2026-01-05T15:00:00Z', 'query.datetime-end': '2026-01-05T17:00:00Z' };
const calls = (n) => Array.from({ length: n }, (_, i) => ({ id: `call-${i}` }));

const cdrLists = {
	GetCdrs: {},
	GetDomainsByCdrs: { 'path.domain': domain },
	GetDomainsByCdrs_2: { 'path.domain': domain },
	GetDomainsByCdrs_3: { 'path.domain': domain, 'query.site': 'Main' },
	GetDomainsByUsersByCdrs: { 'path.domain': domain, 'path.user': '1001' },
};

for (const [operation, where] of Object.entries(cdrLists)) {
	test(`${operation}: returns every call by default, not the first 100`, async () => {
		const server = listServer(calls(250));
		const out = await run(operation, { ...where, ...range }, server.http);
		assert.deepEqual(out.map((c) => c.id), calls(250).map((c) => c.id));
		assert.deepEqual(server.requests.map((r) => r.qs.start), [0, 100, 200]);
	});

	test(`${operation}: asks for full records, with and without Return All`, async () => {
		for (const manual of [{}, { 'pagination.returnAll': false, 'pagination.limit': 500 }]) {
			const server = listServer(calls(3));
			await run(operation, { ...where, ...range, ...manual }, server.http);
			assert.equal(server.requests[0].qs.raw, 'yes');
			if (manual['pagination.limit']) assert.equal(server.requests[0].qs.limit, 500);
		}
	});
}

test('a list of exactly 200 ends cleanly', async () => {
	const server = listServer(calls(200));
	assert.equal((await run('GetDomainsByCdrs', { 'path.domain': domain, ...range }, server.http)).length, 200);
	assert.equal(server.requests.length, 3);
});

test('a call that lands on two pages is returned once', async () => {
	const pages = [calls(100), [{ id: 'call-99' }, { id: 'call-100' }]];
	const out = await run('GetDomainsByCdrs', { 'path.domain': domain, ...range }, () => pages.shift());
	assert.equal(out.length, 101);
	assert.equal(new Set(out.map((c) => c.id)).size, 101);
});

test('a list that breaks off partway is an error, not a short list', async () => {
	const pages = [calls(100), { code: 500, message: 'busy' }];
	await assert.rejects(
		run('GetDomainsByCdrs', { 'path.domain': domain, ...range }, () => pages.shift()),
		/stopped returning a list after 100/,
	);
});

test('a list with no Start is read in one large request', async () => {
	const server = listServer(calls(250));
	const out = await run('GetDomainsByPresenceList', { 'path.domain': domain }, server.http);
	assert.equal(out.length, 250);
	assert.equal(server.requests.length, 1);
});

// The server ignores an offset and reads the clock time as UTC.
const moment = Date.parse('2026-01-05T10:00:00-05:00');
const bounds = {
	'an offset': ['2026-01-05T10:00:00-05:00', '2026-01-05T15:00:00.000Z'],
	'an offset with milliseconds, as $now writes it': ['2026-01-05T10:00:00.000-05:00', '2026-01-05T15:00:00.000Z'],
	'a Luxon DateTime': [{ toMillis: () => moment }, '2026-01-05T15:00:00.000Z'],
	'a Date': [new Date(moment), '2026-01-05T15:00:00.000Z'],
	'UTC, sent as written': ['2026-01-05T15:00:00Z', '2026-01-05T15:00:00Z'],
	'no zone, sent as written': ['2026-01-05 15:00:00', '2026-01-05 15:00:00'],
	'a date alone, sent as written': ['2026-01-05', '2026-01-05'],
};
for (const [name, [given, sent]] of Object.entries(bounds)) {
	test(`date range with ${name}`, async () => {
		for (const operation of ['GetDomainsByCdrs', 'GetDomainsByCdrsCount']) {
			const server = listServer([]);
			await run(
				operation,
				{ 'path.domain': domain, 'query.datetime-start': given, 'query.datetime-end': given },
				server.http,
			);
			assert.equal(server.requests[0].qs['datetime-start'], sent, operation);
			assert.equal(server.requests[0].qs['datetime-end'], sent, operation);
		}
	});
}

test('every read with a date range converts an offset', async () => {
	const { operations } = require('../dist/generated/openapi.js');
	const ranged = operations.filter(
		(o) => o.method === 'GET' && o.parameters.some((p) => p.in === 'query' && p.name === 'datetime-start'),
	);
	assert.ok(ranged.length > 15, `only ${ranged.length} found`);
	for (const o of ranged) {
		const server = listServer([]);
		const values = { 'query.datetime-start': bounds['an offset'][0] };
		for (const p of o.parameters) if (p.in === 'path') values[`path.${p.name}`] = 'x';
		await run(o.id, values, server.http);
		assert.equal(server.requests[0].qs['datetime-start'], bounds['an offset'][1], o.id);
	}
});

test('each trace operation starts with its own type', () => {
	assert.equal(field('GetSipFlow', 'query', 'type').default, 'call_trace');
	assert.equal(field('GetCradle2Grave', 'query', 'type').default, 'cradle_to_grave');
	assert.equal(field('GetCallTrace', 'query', 'type').default, 'csv');
});

for (const user of ['.', '..']) {
	test(`a path value of "${user}" is refused before any request`, async () => {
		const server = listServer([]);
		await assert.rejects(
			run('GetDomainsByUsersByCdrs', { 'path.domain': domain, 'path.user': user, ...range }, server.http),
			/cannot be/,
		);
		assert.equal(server.requests.length, 0);
	});
}

test('dots inside a path value, and characters that need encoding, still work', async () => {
	const server = listServer([]);
	await run('GetDomainsByUsersByCdrs', { 'path.domain': 'a..b.example', 'path.user': '../1001', ...range }, server.http);
	assert.match(server.requests[0].url, /\/domains\/a\.\.b\.example\/users\/\.\.%2F1001\/cdrs$/);
});
