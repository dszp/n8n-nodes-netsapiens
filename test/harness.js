'use strict';
// Runs the built node (dist/) the way n8n does, with the parameter defaults a user would see.
// Run `npm run build` first.
const { NetSapiens } = require('../dist/nodes/NetSapiens/NetSapiens.node.js');

const node = new NetSapiens();
const properties = node.description.properties;

function resourceOf(operation) {
	const picker = properties.find(
		(p) => p.name === 'operation' && p.options.some((o) => o.value === operation),
	);
	if (!picker) throw new Error(`No such operation: ${operation}`);
	return picker.displayOptions.show.resource[0];
}

/** The field a user sees for this operation. Throws if there is none, so a renamed field fails loudly. */
function field(operation, group, name) {
	const full = `${operation}__${group}__${name}`;
	const found = properties.find((p) => p.name === full);
	if (!found) throw new Error(`No such field: ${full}`);
	return found;
}

/**
 * Run one operation. `values` maps `path.domain`, `query.limit` or `pagination.returnAll` to a value.
 * `http` receives n8n's request options and returns the response body.
 */
async function run(operation, values, http, credentials = { server: 'pbx.example.com', bearerToken: 'test' }) {
	const resource = resourceOf(operation);
	const set = {};
	for (const [key, value] of Object.entries(values)) {
		const dot = key.indexOf('.');
		set[field(operation, key.slice(0, dot), key.slice(dot + 1)).name] = value;
	}

	const context = {
		getInputData: () => [{ json: {} }],
		getNode: () => ({ name: 'NetSapiens', type: 'netSapiens', typeVersion: 1, parameters: {} }),
		continueOnFail: () => false,
		getCredentials: async () => ({ authType: 'apiKey', baseUrl: '', ...credentials }),
		helpers: { httpRequest: async (options) => http(options) },
		getNodeParameter: (name, _item, fallback) => {
			if (name === 'resource') return resource;
			if (name === 'operation') return operation;
			if (name in set) return set[name];
			const shown = properties.find(
				(p) =>
					p.name === name &&
					(!p.displayOptions?.show?.operation || p.displayOptions.show.operation.includes(operation)),
			);
			return shown?.default ?? fallback;
		},
	};
	const [items] = await node.execute.call(context);
	return items.map((item) => item.json);
}

/** A stand-in server for one list. Records each request and honors `start` and `limit`. */
function listServer(rows) {
	const requests = [];
	const http = (options) => {
		requests.push(options);
		const start = Number(options.qs?.start ?? 0);
		return rows.slice(start, start + Number(options.qs?.limit ?? 100));
	};
	return { http, requests };
}

module.exports = { properties, field, run, listServer };
