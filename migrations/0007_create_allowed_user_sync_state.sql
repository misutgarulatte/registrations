CREATE TABLE allowed_user_sync_state (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	source_row_count INTEGER NOT NULL CHECK (source_row_count >= 0),
	updated_at INTEGER NOT NULL
);
