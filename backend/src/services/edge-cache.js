import { logger } from './logger.js';

// Tiny Cache API wrapper for public JSON that is the same for everyone. Kept per
// path and `variant`, not per URL: made-up query strings must not reach the
// database. Falls through to compute() when the Cache API isn't available.
//
// After `seconds` it is old, but for `grace` seconds more whoever asks still gets
// it at once, and it is worked out again behind their back.
const MADE = 'X-Made-At';

export async function cachedJson(c, { seconds, grace = 0, variant = '' }, compute) {
	const cache = globalThis.caches?.default;
	const key = new Request(new URL(`${c.req.path}?${variant}`, c.req.url));

	const make = async () => {
		const body = JSON.stringify(await compute());
		const answer = (maxAge) =>
			new Response(body, {
				headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${maxAge}`, [MADE]: String(Date.now()) },
			});
		if (cache) c.executionCtx.waitUntil(cache.put(key, answer(seconds + grace)));
		return answer(seconds);
	};

	const hit = await cache?.match(key);
	if (!hit) return make();
	const left = seconds - (Date.now() - Number(hit.headers.get(MADE))) / 1000;
	if (left <= 0) c.executionCtx.waitUntil(make().catch((error) => logger.error('Refreshing a cached answer failed', { error: error?.message })));
	// Cached responses have immutable headers; copy so middleware (CORS) can still add its own.
	const response = new Response(hit.body, hit);
	response.headers.set('Cache-Control', `public, max-age=${Math.max(0, Math.floor(left))}`);
	return response;
}
