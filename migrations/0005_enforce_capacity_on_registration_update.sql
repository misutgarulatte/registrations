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
