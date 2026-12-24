DROP TRIGGER registrations_capacity_insert;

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
