// Tiny Cache API wrapper for public, viewer-independent JSON. Keyed by URL only
// (auth headers are ignored on purpose, the payload is the same for everyone).
// Falls through to compute() when the Cache API isn't available.
export async function cachedJson(c, ttlSeconds, compute) {
	const cache = globalThis.caches?.default;
	const key = new Request(new URL(c.req.url).toString(), { method: 'GET' });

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
			'Cache-Control': `public, max-age=${ttlSeconds}`,
		},
	});

	if (cache) c.executionCtx.waitUntil(cache.put(key, response.clone()));
	return response;
}
