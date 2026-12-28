import {
  expect,
  test,
  type Browser,
  type Locator,
  type Page,
} from "@playwright/test"

type User = { campus: string; year: string; name: string }

const users = {
  browse: { campus: "카이스트", year: "21", name: "김가을" },
  register: { campus: "충남대학교", year: "22", name: "안유진" },
  change: { campus: "목원대학교", year: "23", name: "나오이레이" },
  cancel: { campus: "한남대학교", year: "23", name: "장원영" },
  invalidAction: { campus: "우송대학교", year: "23", name: "김지원" },
  fillCourse: [
    { campus: "배재대학교", year: "26", name: "이현서" },
    { campus: "카이스트", year: "22", name: "김가을" },
    { campus: "한밭대학교", year: "23", name: "안유진" },
  ],
  seeFullCourse: { campus: "대전대학교", year: "24", name: "나오이레이" },
  raceFillCourse: [
    { campus: "대덕대학교", year: "24", name: "장원영" },
    { campus: "충남대학교", year: "24", name: "김지원" },
  ],
  raceForCourse: [
    { campus: "목원대학교", year: "25", name: "이현서" },
    { campus: "카이스트", year: "23", name: "김가을" },
  ],
} satisfies Record<string, User | User[]>

async function submitLogin(page: Page, user: User) {
  await page.goto("/login")
  await page.getByLabel("캠퍼스").selectOption(user.campus)
  await page.getByLabel("학번").selectOption(user.year)
  await page.getByLabel("이름").fill(user.name)
  await page.getByRole("button", { name: "로그인하기" }).click()
}

async function login(page: Page, user: User) {
  await submitLogin(page, user)
  await expect(page).toHaveURL("/")
  await page
    .getByRole("dialog", { name: "강의시간을 확인해 주세요" })
    .getByRole("button", { name: "확인" })
    .click()
}

const currentCourse = (page: Page) =>
  page.getByRole("region", { name: "내가 신청한 강좌" })

async function openCourse(page: Page, course: string) {
  await page.getByRole("button", { name: `${course} 상세 보기` }).click()
}

async function register(page: Page, course: string) {
  await openCourse(page, course)
  await page.getByRole("button", { name: "신청하기", exact: true }).click()
  await expect(page.getByRole("status")).toContainText("신청이 완료됐어요")
}

async function registerAll(browser: Browser, users: User[], course: string) {
  for (const user of users) {
    const context = await browser.newContext()
    const page = await context.newPage()
    await login(page, user)
    await register(page, course)
    await context.close()
  }
}

async function countAcross(pages: Page[], locate: (page: Page) => Locator) {
  const counts = await Promise.all(pages.map((page) => locate(page).count()))
  return counts.reduce((total, count) => total + count, 0)
}

test("unauthenticated users are redirected to login", async ({ page }) => {
  await page.goto("/")

  await expect(page).toHaveURL("/login")
  await expect(page).toHaveTitle("로그인 | 수강신청")
})

test("login form exposes seeded choices and enforces required fields", async ({
  page,
}) => {
  await page.goto("/login")

  await expect(page.getByLabel("캠퍼스")).toContainText("카이스트")
  await expect(page.getByLabel("학번")).toContainText("26")
  await page.getByRole("button", { name: "로그인하기" }).click()

  await expect(page).toHaveURL("/login")
  await expect(page.getByLabel("캠퍼스")).toBeFocused()
  await expect(page.locator("#campus:invalid")).toBeVisible()
})

test("unknown login shows an error and preserves submitted values", async ({
  page,
}) => {
  await submitLogin(page, {
    campus: "카이스트",
    year: "23",
    name: "없는 사용자",
  })

  await expect(page.getByRole("alert")).toHaveText(/사용자를 찾을 수 없어요/)
  await expect(page.getByLabel("캠퍼스")).toHaveValue("카이스트")
  await expect(page.getByLabel("학번")).toHaveValue("23")
  await expect(page.getByLabel("이름")).toHaveValue("없는 사용자")
})

test("login displays courses and prevents returning to login", async ({
  page,
}) => {
  await login(page, users.browse)

  await expect(page.getByRole("heading", { name: /김가을님/ })).toBeVisible()
  await expect(page.getByRole("heading", { name: "전체 강좌" })).toBeVisible()
  await expect(page.getByRole("button", { name: /상세 보기/ })).toHaveCount(10)

  await page.goto("/login")
  await expect(page).toHaveURL("/")
})

test("logging out ends the session", async ({ page }) => {
  await login(page, users.browse)
  await page.getByRole("button", { name: "로그아웃" }).click()
  await expect(page).toHaveURL("/login")

  await page.goto("/")
  await expect(page).toHaveURL("/login")
})

test("course details can be opened and dismissed without changing registration", async ({
  page,
}) => {
  await login(page, users.browse)
  await openCourse(page, "웹 접근성")

  const dialog = page.getByRole("dialog", { name: "웹 접근성" })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText("안유진")
  await expect(dialog).toContainText("시맨틱 마크업")
  await dialog.getByRole("button", { name: "닫기" }).click()
  await expect(dialog).not.toBeVisible()
  await expect(currentCourse(page)).toHaveCount(0)
})

test("an available course can be registered", async ({ page }) => {
  await login(page, users.register)
  await register(page, "Cloudflare Workers")

  await expect(currentCourse(page)).toContainText("Cloudflare Workers")
  await expect(
    page.getByRole("button", { name: "Cloudflare Workers 상세 보기" }),
  ).toContainText("신청 완료")
})

test("an existing registration can be changed after confirmation", async ({
  page,
}) => {
  await login(page, users.change)
  await register(page, "데이터베이스 설계")

  await openCourse(page, "테스트 자동화")
  await page.getByRole("button", { name: "이 강좌로 변경하기" }).click()
  const confirmation = page.getByRole("dialog", { name: "강좌를 변경할까요?" })
  await expect(confirmation).toContainText("데이터베이스 설계")
  await expect(confirmation).toContainText("테스트 자동화")
  await confirmation.getByRole("button", { name: "변경하기" }).click()

  await expect(
    page.getByRole("status").filter({ hasText: "신청 강좌를 변경했어요" }),
  ).toBeVisible()
  await expect(currentCourse(page)).toContainText("테스트 자동화")
})

test("a registration can be kept or cancelled from the confirmation dialog", async ({
  page,
}) => {
  await login(page, users.cancel)
  await register(page, "Git 협업 워크플로")

  await openCourse(page, "Git 협업 워크플로")
  await page.getByRole("button", { name: "신청 취소하기" }).click()
  const confirmation = page.getByRole("dialog", { name: "신청을 취소할까요?" })
  await confirmation.getByRole("button", { name: "아니요" }).click()
  await expect(confirmation).not.toBeVisible()
  await expect(currentCourse(page)).toBeVisible()

  await openCourse(page, "Git 협업 워크플로")
  await page.getByRole("button", { name: "신청 취소하기" }).click()
  await page
    .getByRole("dialog", { name: "신청을 취소할까요?" })
    .getByRole("button", { name: "취소하기" })
    .click()

  await expect(
    page.getByRole("status").filter({ hasText: "신청을 취소했어요" }),
  ).toBeVisible()
  await expect(currentCourse(page)).toHaveCount(0)
})

test("a course that fills up is shown as closed and cannot be submitted", async ({
  browser,
  page,
}) => {
  await registerAll(browser, users.fillCourse, "SvelteKit 입문")

  await login(page, users.seeFullCourse)
  await expect(
    page.getByRole("button", { name: "SvelteKit 입문 상세 보기" }),
  ).toContainText("마감")
  await openCourse(page, "SvelteKit 입문")

  await expect(page.getByRole("dialog").getByText("8/8명")).toBeVisible()
  await expect(page.getByRole("button", { name: "신청 마감" })).toBeDisabled()
})

test("two users racing for the last seat get one success and one capacity error", async ({
  browser,
}) => {
  await registerAll(browser, users.raceFillCourse, "웹 접근성")

  const contexts = await Promise.all(
    users.raceForCourse.map(() => browser.newContext()),
  )
  const pages = await Promise.all(contexts.map((context) => context.newPage()))

  await Promise.all(
    pages.map(async (participant, index) => {
      await login(participant, users.raceForCourse[index])
      await openCourse(participant, "웹 접근성")
      await expect(
        participant.getByRole("dialog").getByText("7/8명"),
      ).toBeVisible()
    }),
  )

  let arrivals = 0
  const { promise: bothRequestsArrived, resolve: releaseRequests } =
    Promise.withResolvers<void>()

  await Promise.all(
    pages.map((participant) =>
      participant.route("**/register", async (route) => {
        arrivals += 1
        if (arrivals === 2) releaseRequests()
        await bothRequestsArrived
        await route.continue()
      }),
    ),
  )

  await Promise.all(
    pages.map((participant) =>
      participant
        .getByRole("button", { name: "신청하기", exact: true })
        .click(),
    ),
  )

  await expect
    .poll(async () => ({
      successes: await countAcross(pages, (participant) =>
        participant
          .getByRole("status")
          .filter({ hasText: "신청이 완료됐어요" }),
      ),
      failures: await countAcross(pages, (participant) =>
        participant.getByRole("alert").filter({ hasText: "마감된 강좌예요" }),
      ),
    }))
    .toEqual({ successes: 1, failures: 1 })

  await Promise.all(pages.map((participant) => participant.reload()))
  const registrations = await countAcross(pages, (participant) =>
    participant
      .getByRole("button", { name: "웹 접근성 상세 보기" })
      .filter({ hasText: "신청 완료" }),
  )
  expect(registrations).toBe(1)

  await Promise.all(contexts.map((context) => context.close()))
})

test("register action rejects malformed and missing course IDs", async ({
  page,
}) => {
  await login(page, users.invalidAction)

  const postCourse = (courseId: string) =>
    page.evaluate(async (value) => {
      const response = await fetch("/register", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ courseId: value }),
      })
      return response.text()
    }, courseId)

  const malformed = await postCourse("not-a-number")
  expect(malformed).toContain("존재하지 않는 강좌예요")

  const missing = await postCourse("99999")
  expect(missing).toContain("존재하지 않는 강좌예요")

  await page.reload()
  await expect(currentCourse(page)).toHaveCount(0)
})

test("unknown pages show an error with a way back", async ({ page }) => {
  await login(page, users.browse)
  await page.goto("/unknown")

  await expect(
    page.getByRole("heading", { name: "페이지를 찾을 수 없어요" }),
  ).toBeVisible()
  await page.getByRole("link", { name: "처음으로 돌아가기" }).click()
  await expect(page).toHaveURL("/")
})

test("an expired session cannot register and is sent to login", async ({
  page,
}) => {
  await login(page, users.browse)
  await openCourse(page, "API 설계")
  await page.context().clearCookies()
  await page.getByRole("button", { name: "신청하기", exact: true }).click()

  await expect(page).toHaveURL("/login")
  await expect(page.getByRole("status")).toHaveCount(0)
})

test("the lecture time notice must be confirmed once per login", async ({
  page,
}) => {
  await submitLogin(page, users.browse)

  const notice = page.getByRole("dialog", { name: "강의시간을 확인해 주세요" })
  await expect(notice).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(notice).toBeVisible()
  await page.reload()
  await expect(notice).toBeVisible()

  await notice.getByRole("button", { name: "확인" }).click()
  await expect(notice).not.toBeVisible()
  await page.reload()
  await expect(page.getByRole("main")).toBeVisible()
  await expect(notice).not.toBeVisible()
})
