import { env } from "cloudflare:workers"
import { beforeEach, describe, expect, it } from "vitest"
import { addUsers } from "./add-users"

const { DB } = env

const toRows = (rows: unknown[][]) =>
  rows.map(([name, campus, year]) => ({ name, campus, year }))

const storedUsers = async () => {
  const { results } = await DB.prepare(
    "SELECT campus, year, name FROM users ORDER BY id",
  ).all()
  return results
}

describe("adding users", () => {
  beforeEach(async () => {
    await DB.batch([
      DB.prepare("DELETE FROM users"),
      DB.prepare(
        "INSERT INTO users (campus, year, name) VALUES ('충남대학교', '22', '기존 사용자')",
      ),
    ])
  })

  it("adds trimmed, distinct users without touching existing ones", async () => {
    const result = await addUsers(
      DB,
      toRows([
        ["기존 사용자", "충남대학교", "22"],
        [" O'Brien ", "우송대학교", "20 이상"],
        ["O'Brien", "우송대학교", "20 이상"],
      ]),
    )

    expect(result).toEqual({ sourceRows: 3, skippedRows: 0, addedUsers: 1 })
    await expect(storedUsers()).resolves.toEqual([
      { campus: "충남대학교", year: "22", name: "기존 사용자" },
      { campus: "우송대학교", year: "20 이상", name: "O'Brien" },
    ])
  })

  it("skips incomplete rows but imports the rest", async () => {
    const result = await addUsers(
      DB,
      toRows([
        [null, "한남대학교", "26"],
        ["  ", "한남대학교", "26"],
        ["캠퍼스 없음", null, "26"],
        ["학번 없음", "한남대학교", null],
        ["신규 사용자", "한남대학교", 26],
      ]),
    )

    expect(result).toEqual({ sourceRows: 5, skippedRows: 4, addedUsers: 1 })
    await expect(storedUsers()).resolves.toEqual([
      { campus: "충남대학교", year: "22", name: "기존 사용자" },
      { campus: "한남대학교", year: "26", name: "신규 사용자" },
    ])
  })
})
