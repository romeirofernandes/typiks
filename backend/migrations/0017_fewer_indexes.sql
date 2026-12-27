-- D1 counts every index a row is in as one more row written, and a day has 100,000 of them. Nothing reads these.
DROP INDEX IF EXISTS users_rating_idx;
DROP INDEX IF EXISTS player_stats_best_idx;

-- (user_id, created_at) finds a pair's races of today just as well, and a race cannot be saved twice because of its id
DROP INDEX IF EXISTS ranked_game_logs_pair_idx;
DROP INDEX IF EXISTS ranked_game_logs_game_user_unique;
DROP INDEX IF EXISTS ranked_game_logs_user_mode_idx;
DROP INDEX IF EXISTS ranked_game_logs_mode_seconds_idx;

DROP INDEX IF EXISTS matches_room_code_idx;
DROP INDEX IF EXISTS matches_created_at_idx;
DROP INDEX IF EXISTS matches_status_idx;

-- the primary key starts with match_id, and (user_id, created_at) with user_id
DROP INDEX IF EXISTS match_participants_match_id_idx;
DROP INDEX IF EXISTS match_participants_user_id_idx;
