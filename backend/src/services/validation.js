export function normalizeUsername(value) {
	if (typeof value !== 'string') return null;
	const username = value.trim().toLowerCase();
	return /^[a-z0-9._-]{3,24}$/.test(username) ? username : null;
}

export function normalizeRoomCode(value) {
	if (typeof value !== 'string') return null;
	const code = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
	return code.length === 6 ? code : null;
}
