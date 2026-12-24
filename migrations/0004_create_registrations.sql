CREATE TABLE registrations (
	user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
	course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
	registered_at INTEGER NOT NULL
);

CREATE INDEX registrations_course_id_idx ON registrations (course_id);

CREATE TRIGGER registrations_capacity_insert
BEFORE INSERT ON registrations
FOR EACH ROW
WHEN (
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
