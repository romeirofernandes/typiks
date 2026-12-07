-- Uniqueness should only apply to pending rows, otherwise re-sending a friend
-- request or a second room invite after a rejection blows up with a 500.
DROP INDEX IF EXISTS friend_requests_sender_receiver_unique;
CREATE UNIQUE INDEX friend_requests_pending_unique
    ON friend_requests (sender_id, receiver_id) WHERE status = 'pending';

DROP INDEX IF EXISTS room_invites_unique_pending;
CREATE UNIQUE INDEX room_invites_unique_pending
    ON room_invites (room_code, inviter_id, invitee_id) WHERE status = 'pending';
