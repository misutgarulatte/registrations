import { Hono } from "hono"
import type { Context } from "hono"
import { deleteCookie, getCookie, setCookie } from "hono/cookie"
import { csrf } from "hono/csrf"
import { HTTPException } from "hono/http-exception"
import { addUsers } from "./add-users.ts"
import { CoursesPage } from "./pages/courses.tsx"
import { ErrorPage } from "./pages/error.tsx"
import type { Toast } from "./pages/layout.tsx"
import { LoginPage } from "./pages/login.tsx"
import {
  CourseCapacityExceededError,
  CourseNotFoundError,
  createSession,
  deleteExpiredSessions,
  deleteSession,
  findSessionUser,
  findUser,
  getCampuses,
  getCourses,
  getRegisteredCourseId,
  getRegistrationExport,
  getYears,
  registerCourse,
  unregisterCourse,
  type User,
} from "./repository.ts"

type AppEnv = { Bindings: Env; Variables: { user: User } }

const COOKIE = {
  path: "/",
  httpOnly: true,
  sameSite: "Lax",
  secure: !import.meta.env.DEV,
} as const

// Shown once on the course list after a form redirects back to it.
const TOASTS: Record<string, Toast> = {
  registered: { tone: "success", message: "신청이 완료됐어요" },
  changed: { tone: "success", message: "신청 강좌를 변경했어요" },
  cancelled: { tone: "success", message: "신청을 취소했어요" },
  full: { tone: "error", message: "마감된 강좌예요" },
  missing: { tone: "error", message: "존재하지 않는 강좌예요" },
}

const redirectWithToast = (c: Context<AppEnv>, toast: string) => {
  setCookie(c, "toast", toast, { ...COOKIE, maxAge: 60 })
  return c.redirect("/", 303)
}

const renderLogin = async (
  c: Context<AppEnv>,
  props: Pick<Parameters<typeof LoginPage>[0], "values" | "toast"> = {},
  status: 200 | 400 = 200,
) => {
  const [campuses, years] = await Promise.all([
    getCampuses(c.env.DB),
    getYears(c.env.DB),
  ])
  return c.html(
    <LoginPage campuses={campuses} years={years} {...props} />,
    status,
  )
}

const app = new Hono<AppEnv>()

app.use(csrf())

app.use("/api/admin/*", async (c, next) => {
  c.header("cache-control", "no-store")

  const token = c.env.ADMIN_API_TOKEN
  if (!token || c.req.header("authorization") !== `Bearer ${token}`) {
    c.header("www-authenticate", "Bearer")
    return c.json({ error: "unauthorized" }, 401)
  }

  await next()
})

app.get("/api/admin/registrations", async (c) => {
  const registrations = await getRegistrationExport(c.env.DB)
  return c.json(
    registrations.map((registration) => ({
      ...registration,
      registeredAt: new Date(registration.registeredAt).toISOString(),
    })),
  )
})

app.post("/api/admin/users", async (c) => {
  const rows = await c.req.json().catch(() => null)
  if (!Array.isArray(rows)) {
    return c.json({ error: "expected a JSON array" }, 400)
  }

  return c.json(await addUsers(c.env.DB, rows))
})

// Everything below needs a session, except the login page.
app.use(async (c, next) => {
  // Keep the back button from showing a signed-out user's page or stale seats.
  c.header("cache-control", "no-store")

  const sid = getCookie(c, "sid")
  const user = sid ? await findSessionUser(c.env.DB, sid) : null
  const onLogin = c.req.path === "/login"

  if (!user && !onLogin) return c.redirect("/login", 303)
  if (user && onLogin) return c.redirect("/", 303)
  if (user) c.set("user", user)

  await next()
})

app.get("/login", (c) => renderLogin(c))

app.post("/login", async (c) => {
  const form = await c.req.parseBody()
  const values = {
    campus: String(form.campus ?? ""),
    year: String(form.year ?? ""),
    name: String(form.name ?? "").trim(),
  }

  const user = await findUser(c.env.DB, values.campus, values.year, values.name)
  if (!user) {
    return renderLogin(
      c,
      { values, toast: { tone: "error", message: "사용자를 찾을 수 없어요" } },
      400,
    )
  }

  const [session] = await Promise.all([
    createSession(c.env.DB, user.id),
    deleteExpiredSessions(c.env.DB),
  ])
  setCookie(c, "sid", session.id, { ...COOKIE, expires: session.expiresAt })
  // Shows the lecture time notice until app.js clears this on confirmation.
  setCookie(c, "notice", "1", { path: "/", sameSite: "Lax" })
  return c.redirect("/", 303)
})

app.get("/", async (c) => {
  const user = c.get("user")
  const [courses, registeredCourseId] = await Promise.all([
    getCourses(c.env.DB),
    getRegisteredCourseId(c.env.DB, user.id),
  ])
  const toast = deleteCookie(c, "toast", COOKIE)

  return c.html(
    <CoursesPage
      user={user}
      courses={courses}
      registeredCourseId={registeredCourseId}
      toast={toast ? TOASTS[toast] : undefined}
      showNotice={getCookie(c, "notice") !== undefined}
    />,
  )
})

app.post("/register", async (c) => {
  const form = await c.req.parseBody()
  const courseId = Number(form.courseId)

  try {
    const previousCourseId = await registerCourse(
      c.env.DB,
      c.get("user").id,
      courseId,
    )
    const changed = previousCourseId !== null && previousCourseId !== courseId
    return redirectWithToast(c, changed ? "changed" : "registered")
  } catch (error) {
    if (error instanceof CourseNotFoundError) {
      return redirectWithToast(c, "missing")
    }
    if (error instanceof CourseCapacityExceededError) {
      return redirectWithToast(c, "full")
    }
    throw error
  }
})

app.post("/cancel", async (c) => {
  await unregisterCourse(c.env.DB, c.get("user").id)
  return redirectWithToast(c, "cancelled")
})

app.post("/logout", async (c) => {
  await deleteSession(c.env.DB, getCookie(c, "sid")!)
  deleteCookie(c, "sid", COOKIE)
  return c.redirect("/login", 303)
})

app.notFound((c) =>
  c.html(
    <ErrorPage
      title="페이지를 찾을 수 없어요"
      message="주소를 다시 확인해 주세요."
    />,
    404,
  ),
)

app.onError((error, c) => {
  if (error instanceof HTTPException) return error.getResponse()

  console.error(error)
  return c.html(
    <ErrorPage
      title="문제가 발생했어요"
      message="잠시 후 다시 시도해 주세요."
    />,
    500,
  )
})

export default app
