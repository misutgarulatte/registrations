CREATE TABLE registrations (
	user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
	course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
	registered_at INTEGER NOT NULL
);

CREATE INDEX registrations_course_id_idx ON registrations (course_id);

-- Reject new registrations for a full course. Users who are already registered are
-- let through because this also fires for upserts, before ON CONFLICT is resolved.
-- The registrations_capacity_update trigger checks those that switch course.
CREATE TRIGGER registrations_capacity_insert
BEFORE INSERT ON registrations
FOR EACH ROW
WHEN NOT EXISTS (
	SELECT 1
	FROM registrations
	WHERE user_id = NEW.user_id
) AND (
	SELECT COUNT(*)
	FROM registrations
	WHERE course_id = NEW.course_id
) >= (
	SELECT capacity
	FROM courses
	WHERE id = NEW.course_id
)
BEGIN
	SELECT RAISE(ABORT, 'course capacity exceeded');
END;

-- Reject switching to a full course.
CREATE TRIGGER registrations_capacity_update
BEFORE UPDATE OF course_id ON registrations
FOR EACH ROW
WHEN OLD.course_id != NEW.course_id AND (
	SELECT COUNT(*)
	FROM registrations
	WHERE course_id = NEW.course_id
) >= (
	SELECT capacity
	FROM courses
	WHERE id = NEW.course_id
)
BEGIN
	SELECT RAISE(ABORT, 'course capacity exceeded');
END;
