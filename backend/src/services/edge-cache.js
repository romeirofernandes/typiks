// Tiny Cache API wrapper for public JSON that is the same for everyone. Kept per
// path and `variant`, not per URL: made-up query strings must not reach the
// database. Falls through to compute() when the Cache API isn't available.
export async function cachedJson(c, { seconds, variant = '' }, compute) {
	const cache = globalThis.caches?.default;
	const key = new Request(new URL(`${c.req.path}?${variant}`, c.req.url));

	if (cache) {
		const hit = await cache.match(key);
		// Cached responses have immutable headers; copy so middleware (CORS)
		// can still add its own.
		if (hit) return new Response(hit.body, hit);
	}

	const body = await compute();
	const response = new Response(JSON.stringify(body), {
		headers: {
			'Content-Type': 'application/json',
			'Cache-Control': `public, max-age=${seconds}`,
		},
	});

	if (cache) c.executionCtx.waitUntil(cache.put(key, response.clone()));
	return response;
}
