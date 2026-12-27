import { env } from 'cloudflare:test';
import m0000 from '../migrations/0000_even_oracle.sql?raw';
import m0001 from '../migrations/0001_bent_puck.sql?raw';
import m0002 from '../migrations/0002_candid_anchor.sql?raw';
import m0003 from '../migrations/0003_rated_modes.sql?raw';
import m0004 from '../migrations/0004_solid_harbor.sql?raw';
import m0005 from '../migrations/0005_profile_location.sql?raw';
import m0006 from '../migrations/0006_presence_and_room_invites.sql?raw';
import m0007 from '../migrations/0007_user_avatar_id.sql?raw';
import m0008 from '../migrations/0008_match_persistence.sql?raw';
import m0009 from '../migrations/0009_drop_avatar_id.sql?raw';
import m0010 from '../migrations/0010_foreign_keys.sql?raw';
import m0011 from '../migrations/0011_fix_unique_indexes.sql?raw';
import m0012 from '../migrations/0012_perf_indexes.sql?raw';
import m0013 from '../migrations/0013_live_races.sql?raw';
import m0014 from '../migrations/0014_daily.sql?raw';
import m0015 from '../migrations/0015_usage.sql?raw';
import m0016 from '../migrations/0016_fair_play.sql?raw';
import m0017 from '../migrations/0017_fewer_indexes.sql?raw';

const MIGRATIONS = [m0000, m0001, m0002, m0003, m0004, m0005, m0006, m0007, m0008, m0009, m0010, m0011, m0012, m0013, m0014, m0015, m0016, m0017];

// The test pool runs a local (non-remote) D1; apply the schema exactly once.
// exec() in the pool rejects multi-line statements, so each statement is
// collapsed onto a single line before execution.
export async function ensureSchema() {
	const { results } = await env.DB.prepare(
		"select name from sqlite_master where type='table' and name='users'"
	).all();
	if (results.length > 0) {
		return;
	}
	for (const sql of MIGRATIONS) {
		const statements = sql
			.replace(/^--(?!>).*$/gm, '')
			.split('--> statement-breakpoint')
			.flatMap((chunk) => chunk.split(';'))
			.map((statement) => statement.replace(/\s+/g, ' ').trim())
			.filter((statement) => statement.length > 0 && !statement.startsWith('-->'));
		for (const statement of statements) {
			await env.DB.exec(statement);
		}
	}
}
