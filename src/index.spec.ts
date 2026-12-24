import { env } from "cloudflare:workers"
import { beforeAll, describe, expect, it } from "vitest"
import app from "./index.tsx"

const { DB } = env

const post = (
  path: string,
  form: Record<string, string>,
  headers: Record<string, string> = {},
) =>
  app.request(
    path,
    {
      method: "POST",
      body: new URLSearchParams(form),
      headers: { origin: "http://localhost", ...headers },
    },
    env,
  )

const login = async () => {
  const response = await post("/login", {
    campus: "카이스트",
    year: "23",
    name: "김가을",
  })
  return response.headers.get("set-cookie")!.split(";")[0]
}

beforeAll(async () => {
  await DB.batch([
    DB.prepare(
      "INSERT INTO users (id, campus, year, name) VALUES (42, '카이스트', '23', '김가을')",
    ),
    DB.prepare(
      "INSERT INTO courses (id, title, instructor, capacity, details) VALUES (10, '웹 <개발>', '이교수', 2, '')",
    ),
    DB.prepare(
      "INSERT INTO registrations (user_id, course_id, registered_at) VALUES (42, 10, 1782950400000)",
    ),
  ])
})

describe("login", () => {
  it("trims the name and starts a session", async () => {
    const response = await post("/login", {
      campus: "카이스트",
      year: "23",
      name: "  김가을\n",
    })

    expect(response.status).toBe(303)
    expect(response.headers.get("location")).toBe("/")
    const [cookie, notice] = response.headers.getSetCookie()
    expect(notice).toBe("notice=1; Path=/; SameSite=Lax")
    expect(cookie).toMatch(
      /^sid=.+; Path=\/; Expires=.+; HttpOnly; SameSite=Lax$/,
    )

    const page = await app.request(
      "/",
      { headers: { cookie: cookie.split(";")[0] } },
      env,
    )
    const html = await page.text()
    expect(html).toMatch(/^<!doctype html><html/)
    expect(html).toContain("김가을님")
    expect(html).toContain("웹 &lt;개발&gt;")
  })
})

describe("registering", () => {
  it("only reports a change when the course differs", async () => {
    const cookie = await login()
    const response = await post("/register", { courseId: "10" }, { cookie })

    expect(response.status).toBe(303)
    expect(response.headers.get("set-cookie")).toContain("toast=registered")
  })
})

describe("lecture time notice", () => {
  it("shows only while the notice cookie from login remains", async () => {
    const cookie = await login()
    const getPage = async (cookies: string) => {
      const response = await app.request(
        "/",
        { headers: { cookie: cookies } },
        env,
      )
      return response.text()
    }

    expect(await getPage(`${cookie}; notice=1`)).toContain('id="availability"')
    expect(await getPage(cookie)).not.toContain('id="availability"')
  })
})

describe("sessions", () => {
  it("does not let browsers store pages", async () => {
    const response = await app.request(
      "/",
      { headers: { cookie: await login() } },
      env,
    )

    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("no-store")
  })

  it("sends visitors without a session to login", async () => {
    for (const response of [
      await app.request("/", {}, env),
      await app.request("/unknown", {}, env),
      await post("/register", { courseId: "10" }),
      await post("/cancel", {}, { cookie: "sid=expired" }),
    ]) {
      expect(response.status).toBe(303)
      expect(response.headers.get("location")).toBe("/login")
      expect(response.headers.get("set-cookie")).toBeNull()
    }
  })

  it("rejects forms posted from another site", async () => {
    const cookie = await login()
    const response = await post(
      "/cancel",
      {},
      { cookie, origin: "https://evil.example" },
    )

    expect(response.status).toBe(403)
    await expect(
      DB.prepare(
        "SELECT course_id FROM registrations WHERE user_id = 42",
      ).first("course_id"),
    ).resolves.toBe(10)
  })
})

describe("admin registrations API", () => {
  const get = (headers = {}) =>
    app.request("/api/admin/registrations", { headers }, env)

  it("rejects requests without the admin token", async () => {
    const response = await get()

    expect(response.status).toBe(401)
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(response.headers.get("www-authenticate")).toBe("Bearer")
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
  })

  it("returns registrations for a valid token without a session", async () => {
    const response = await get({ authorization: "Bearer secret" })

    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("no-store")
    await expect(response.json()).resolves.toEqual([
      {
        campus: "카이스트",
        year: "23",
        userName: "김가을",
        courseName: "웹 <개발>",
        courseInstructor: "이교수",
        registeredAt: "2026-07-02T00:00:00.000Z",
      },
    ])
  })
})

describe("admin users API", () => {
  const send = (body: string, token: string) =>
    app.request(
      "/api/admin/users",
      {
        method: "POST",
        body,
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
      },
      env,
    )

  it("rejects requests without the admin token", async () => {
    const response = await send("[]", "wrong")

    expect(response.status).toBe(401)
  })

  it("rejects a body that isn't a JSON array", async () => {
    for (const body of ["", "{}"]) {
      const response = await send(body, "secret")
      expect(response.status).toBe(400)
    }
  })

  it("adds the posted users without a session", async () => {
    const response = await send(
      JSON.stringify([
        { campus: "한남대학교", year: "26", name: "신규 사용자" },
        null,
      ]),
      "secret",
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      sourceRows: 2,
      skippedRows: 1,
      addedUsers: 1,
    })
  })
})
