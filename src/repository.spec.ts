import { env } from "cloudflare:workers"
import { beforeAll, describe, expect, it } from "vitest"
import {
  CourseCapacityExceededError,
  CourseNotFoundError,
  createSession,
  deleteExpiredSessions,
  deleteSession,
  findSessionUser,
  findUser,
  getCourses,
  getRegistrationExport,
  getRegisteredCourseId,
  registerCourse,
  unregisterCourse,
} from "./repository"

const { DB } = env

const insertUser = DB.prepare(
  "INSERT INTO users (campus, year, name) VALUES (?, ?, ?)",
)
const insertCourse = DB.prepare(
  "INSERT INTO courses (id, title, instructor, capacity, details) VALUES (?, ?, ?, ?, ?)",
)

describe("repository", () => {
  beforeAll(async () => {
    await DB.batch([
      insertUser.bind("카이스트", "23", "김가을"),
      insertUser.bind("충남대학교", "25", "안유진"),
      insertUser.bind("목원대학교", "24", "나오이레이"),
      insertUser.bind("한남대학교", "25", "장원영"),
      insertUser.bind("카이스트", "25", "김지원"),
      insertUser.bind("한남대학교", "26", "이현서"),
    ])
  })

  it("returns courses in ID order with their registration counts", async () => {
    await DB.batch([
      insertCourse.bind(
        20,
        "자료구조",
        "김교수",
        30,
        "트리와 그래프를 배웁니다.",
      ),
      insertCourse.bind(
        10,
        "웹 개발",
        "이교수",
        2,
        "SvelteKit으로 웹 앱을 만듭니다.",
      ),
      DB.prepare(
        "INSERT INTO registrations (user_id, course_id, registered_at) VALUES (?, ?, ?)",
      ).bind(1, 10, 0),
      DB.prepare(
        "INSERT INTO registrations (user_id, course_id, registered_at) VALUES (?, ?, ?)",
      ).bind(2, 10, 0),
    ])

    await expect(getCourses(DB)).resolves.toEqual([
      {
        id: 10,
        title: "웹 개발",
        instructor: "이교수",
        capacity: 2,
        current: 2,
        details: "SvelteKit으로 웹 앱을 만듭니다.",
      },
      {
        id: 20,
        title: "자료구조",
        instructor: "김교수",
        capacity: 30,
        current: 0,
        details: "트리와 그래프를 배웁니다.",
      },
    ])
  })

  it("returns registrations joined with user and course details", async () => {
    await expect(getRegistrationExport(DB)).resolves.toEqual([
      {
        campus: "카이스트",
        year: "23",
        userName: "김가을",
        courseName: "웹 개발",
        courseInstructor: "이교수",
        registeredAt: 0,
      },
      {
        campus: "충남대학교",
        year: "25",
        userName: "안유진",
        courseName: "웹 개발",
        courseInstructor: "이교수",
        registeredAt: 0,
      },
    ])
  })

  it("registers a user and allows switching courses", async () => {
    await DB.batch([
      insertCourse.bind(30, "운영체제", "박교수", 2, "운영체제 소개"),
      insertCourse.bind(40, "네트워크", "최교수", 2, "네트워크 소개"),
    ])

    await expect(
      registerCourse(DB, 3, 30, new Date("2026-07-02T00:00:00Z")),
    ).resolves.toBeNull()
    await expect(getRegisteredCourseId(DB, 3)).resolves.toBe(30)

    await expect(
      registerCourse(DB, 3, 40, new Date("2026-07-02T01:00:00Z")),
    ).resolves.toBe(30)
    await expect(getRegisteredCourseId(DB, 3)).resolves.toBe(40)
  })

  it("does not leave the current course when switching to a full course", async () => {
    await insertCourse.bind(50, "인공지능", "한교수", 1, "인공지능 소개").run()
    await registerCourse(DB, 4, 50)

    await expect(registerCourse(DB, 3, 50)).rejects.toBeInstanceOf(
      CourseCapacityExceededError,
    )
    await expect(getRegisteredCourseId(DB, 3)).resolves.toBe(40)
  })

  it("keeps the original time when repeating a registration for a full course", async () => {
    const registeredAt = () =>
      DB.prepare(
        "SELECT registered_at FROM registrations WHERE user_id = 4",
      ).first("registered_at")
    const before = await registeredAt()

    await expect(
      registerCourse(DB, 4, 50, new Date("2030-01-01T00:00:00Z")),
    ).resolves.toBe(50)
    await expect(registeredAt()).resolves.toBe(before)
    await expect(getRegisteredCourseId(DB, 4)).resolves.toBe(50)
  })

  it("rejects an unknown course without changing the current registration", async () => {
    await expect(registerCourse(DB, 3, 999_999)).rejects.toBeInstanceOf(
      CourseNotFoundError,
    )
    await expect(getRegisteredCourseId(DB, 3)).resolves.toBe(40)
  })

  it("cancels a user's registration", async () => {
    await unregisterCourse(DB, 3)

    await expect(getRegisteredCourseId(DB, 3)).resolves.toBeNull()
  })

  it("creates a one-week session and finds its user", async () => {
    const user = await findUser(DB, "카이스트", "23", "김가을")
    const now = new Date("2026-07-02T00:00:00.000Z")

    const session = await createSession(DB, user!.id, now)

    expect(session.id).toEqual(expect.any(String))
    expect(session.expiresAt).toEqual(new Date("2026-07-09T00:00:00.000Z"))
    await expect(
      findSessionUser(DB, session.id, new Date("2026-07-08T23:59:59.999Z")),
    ).resolves.toEqual(user)
  })

  it("does not find a user through an expired session", async () => {
    const user = await findUser(DB, "카이스트", "23", "김가을")
    const session = await createSession(
      DB,
      user!.id,
      new Date("2026-07-02T00:00:00.000Z"),
    )

    await expect(
      findSessionUser(DB, session.id, new Date("2026-07-09T00:00:00.000Z")),
    ).resolves.toBeNull()
  })

  it("deletes a session by id", async () => {
    const user = await findUser(DB, "카이스트", "23", "김가을")
    const session = await createSession(DB, user!.id)

    await deleteSession(DB, session.id)

    await expect(findSessionUser(DB, session.id)).resolves.toBeNull()
  })

  it("deletes expired sessions while retaining active sessions", async () => {
    const user = await findUser(DB, "카이스트", "23", "김가을")
    const now = new Date("2026-07-02T00:00:00.000Z")
    const expired = await createSession(
      DB,
      user!.id,
      new Date("2026-06-24T00:00:00.000Z"),
    )
    const active = await createSession(DB, user!.id, now)

    await deleteExpiredSessions(DB, now)

    await expect(findSessionUser(DB, expired.id, now)).resolves.toBeNull()
    await expect(findSessionUser(DB, active.id, now)).resolves.toEqual(user)
    await expect(
      DB.prepare("SELECT id FROM sessions WHERE id = ?")
        .bind(expired.id)
        .first(),
    ).resolves.toBeNull()
  })
})
