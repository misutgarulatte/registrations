type UserRow = { campus?: unknown; year?: unknown; name?: unknown } | null

const toText = (value: unknown) => String(value ?? "").trim()

/**
 * Adds users that aren't stored yet, skipping incomplete rows; never removes any.
 * Campus and year are free-form categories, and each new one becomes a login option.
 */
export const addUsers = async (db: D1Database, rows: UserRow[]) => {
  const users = rows
    .map((row) => ({
      campus: toText(row?.campus),
      year: toText(row?.year),
      name: toText(row?.name),
    }))
    .filter((user) => user.campus && user.year && user.name)

  const inserted = await db
    .prepare(
      `INSERT INTO users (campus, year, name)
       SELECT value ->> 'campus', value ->> 'year', value ->> 'name'
       FROM json_each(?)
       WHERE true
       ON CONFLICT (campus, year, name) DO NOTHING`,
    )
    .bind(JSON.stringify(users))
    .run()

  return {
    sourceRows: rows.length,
    skippedRows: rows.length - users.length,
    addedUsers: inserted.meta.changes,
  }
}
