import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';
import { logger } from '../services/logger.js';

const FIREBASE_JWKS_URL = new URL(
	'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
);

// A worker that just started has no keys yet. Cloudflare keeps them close by for a while, so it need not go to Google.
const jwks = createRemoteJWKSet(FIREBASE_JWKS_URL, {
	[customFetch]: (url, options) => fetch(url, { ...options, cf: { cacheEverything: true, cacheTtl: 600 } }),
});

export async function verifyFirebaseIdToken(idToken, { projectId }) {
	if (!projectId) {
		throw new Error('Missing FIREBASE_PROJECT_ID');
	}

	const issuer = `https://securetoken.google.com/${projectId}`;
	const { payload } = await jwtVerify(idToken, jwks, {
		issuer,
		audience: projectId,
	});

	if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
		throw new Error('Invalid Firebase token subject');
	}

	return { uid: payload.sub }; // the token says more about them; we do not want it
}

/** Only for people who are signed in. Also keeps any one of them from writing faster than a person could. */
export function requireFirebaseAuth() {
	return async (c, next) => {
		const authHeader = c.req.header('authorization') || '';
		const match = authHeader.match(/^Bearer\s+(.+)$/i);
		if (!match) {
			return c.json({ error: 'Missing Authorization: Bearer <token>' }, 401);
		}

		try {
			const claims = await verifyFirebaseIdToken(match[1], {
				projectId: c.env.FIREBASE_PROJECT_ID,
			});
			c.set('auth', claims);
		} catch (error) {
			// never the error itself: it carries the whole token, with the person's address in it
			logger.warn('Checking a sign-in failed', { code: error?.code ?? error?.name });
			return c.json({ error: 'Unauthorized' }, 401);
		}
		if (c.req.method !== 'GET') {
			const { success } = (await c.env.WRITES?.limit({ key: c.get('auth').uid })) ?? { success: true };
			if (!success) return c.json({ error: 'That was a lot at once. Wait a minute and try again.' }, 429);
		}
		return next();
	};
}
