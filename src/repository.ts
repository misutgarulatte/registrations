export type User = {
  id: number
  campus: string
  year: string
  name: string
}

export type Course = {
  id: number
  title: string
  instructor: string
  capacity: number
  current: number
  details: string
}

type RegistrationExport = {
  campus: string
  year: string
  userName: string
  courseName: string
  courseInstructor: string
  registeredAt: number
}

export class CourseNotFoundError extends Error {}
export class CourseCapacityExceededError extends Error {}

const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000

export const getCampuses = async (db: D1Database): Promise<string[]> => {
  const { results } = await db
    .prepare("SELECT DISTINCT campus FROM users ORDER BY campus")
    .all<{ campus: string }>()

  return results.map(({ campus }) => campus)
}

export const getYears = async (db: D1Database): Promise<string[]> => {
  const { results } = await db
    .prepare("SELECT DISTINCT year FROM users ORDER BY year")
    .all<{ year: string }>()

  return results.map(({ year }) => year)
}

export const getCourses = async (db: D1Database): Promise<Course[]> => {
  const { results } = await db
    .prepare(
      `SELECT courses.id,
              courses.title,
              courses.instructor,
              courses.capacity,
              courses.details,
              COUNT(registrations.user_id) AS current
       FROM courses
       LEFT JOIN registrations ON registrations.course_id = courses.id
       GROUP BY courses.id
       ORDER BY courses.id`,
    )
    .all<Course>()

  return results
}

export const getRegistrationExport = async (
  db: D1Database,
): Promise<RegistrationExport[]> => {
  const { results } = await db
    .prepare(
      `SELECT users.campus,
              users.year,
              users.name AS userName,
              courses.title AS courseName,
              courses.instructor AS courseInstructor,
              registrations.registered_at AS registeredAt
       FROM registrations
       JOIN users ON users.id = registrations.user_id
       JOIN courses ON courses.id = registrations.course_id
       ORDER BY registrations.registered_at, users.id`,
    )
    .all<RegistrationExport>()

  return results
}

export const getRegisteredCourseId = async (
  db: D1Database,
  userId: number,
): Promise<number | null> =>
  db
    .prepare("SELECT course_id FROM registrations WHERE user_id = ?")
    .bind(userId)
    .first<number>("course_id")

/** Registers or switches course, returning the previously registered course. */
export const registerCourse = async (
  db: D1Database,
  userId: number,
  courseId: number,
  now = new Date(),
): Promise<number | null> => {
  let previous: D1Result<{ course_id: number }>
  let result: D1Result

  try {
    ;[previous, result] = await db.batch<{ course_id: number }>([
      db
        .prepare("SELECT course_id FROM registrations WHERE user_id = ?")
        .bind(userId),
      db
        .prepare(
          `INSERT INTO registrations (user_id, course_id, registered_at)
           SELECT ?, id, ? FROM courses WHERE id = ?
           ON CONFLICT(user_id) DO UPDATE SET
             course_id = excluded.course_id,
             registered_at = IIF(
               course_id = excluded.course_id,
               registered_at,
               excluded.registered_at
             )`,
        )
        .bind(userId, now.getTime(), courseId),
    ])
  } catch (error) {
    if (String(error).includes("course capacity exceeded")) {
      throw new CourseCapacityExceededError()
    }
    throw error
  }

  if (result.meta.changes === 0) {
    throw new CourseNotFoundError()
  }

  return previous.results[0]?.course_id ?? null
}

export const unregisterCourse = async (
  db: D1Database,
  userId: number,
): Promise<void> => {
  await db
    .prepare("DELETE FROM registrations WHERE user_id = ?")
    .bind(userId)
    .run()
}

export const findUser = async (
  db: D1Database,
  campus: string,
  year: string,
  name: string,
): Promise<User | null> =>
  db
    .prepare(
      "SELECT id, campus, year, name FROM users WHERE campus = ? AND year = ? AND name = ?",
    )
    .bind(campus, year, name)
    .first<User>()

export const createSession = async (
  db: D1Database,
  userId: number,
  now = new Date(),
) => {
  const session = {
    id: crypto.randomUUID(),
    expiresAt: new Date(now.getTime() + SESSION_LIFETIME_MS),
  }

  await db
    .prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(session.id, userId, session.expiresAt.getTime())
    .run()

  return session
}

export const findSessionUser = async (
  db: D1Database,
  sessionId: string,
  now = new Date(),
): Promise<User | null> =>
  db
    .prepare(
      `SELECT users.id, users.campus, users.year, users.name
       FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.id = ? AND sessions.expires_at > ?`,
    )
    .bind(sessionId, now.getTime())
    .first<User>()

export const deleteSession = async (
  db: D1Database,
  sessionId: string,
): Promise<void> => {
  await db.prepare("DELETE FROM sessions WHERE id = ?").bind(sessionId).run()
}

export const deleteExpiredSessions = async (
  db: D1Database,
  now = new Date(),
): Promise<void> => {
  await db
    .prepare("DELETE FROM sessions WHERE expires_at <= ?")
    .bind(now.getTime())
    .run()
}
