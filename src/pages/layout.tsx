import { raw } from "hono/html"
import type { Child } from "hono/jsx"

export type Toast = { tone: "success" | "error"; message: string }

const FONT_URL =
  "https://cdn.jsdelivr.net/gh/wanteddev/wanted-sans@v1.0.3/packages/wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.min.css"

export const Icon = ({
  d,
  class: className,
  width = 2,
}: {
  d: string
  class: string
  width?: number
}) => (
  <svg viewBox="0 0 24 24" class={className} aria-hidden="true">
    <path
      d={d}
      fill="none"
      stroke="currentColor"
      stroke-width={width}
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
)

export const CLOSE_ICON = "m6 6 12 12M18 6 6 18"
export const CHEVRON_DOWN_ICON = "m7 9.5 5 5 5-5"
export const CHEVRON_RIGHT_ICON = "m9 5 7 7-7 7"
export const CALENDAR_ICON =
  "M7 3v3m10-3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"

export const Layout = ({
  title,
  centered,
  toast,
  children,
}: {
  title: string
  centered?: boolean
  toast?: Toast
  children: Child
}) => (
  <>
    {raw("<!doctype html>")}
    <html lang="ko">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="text-scale" content="scale" />
        <title>{title}</title>
        <link rel="icon" href="/favicon.svg" />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin="" />
        <link rel="stylesheet" href={FONT_URL} />
        <link rel="stylesheet" href="/style.css" />
        <script src="/app.js" defer></script>
      </head>
      <body>
        <main class={centered ? "page page-centered" : "page"}>{children}</main>
        {toast && (
          <div
            class={`toast toast-${toast.tone}`}
            role={toast.tone === "error" ? "alert" : "status"}
          >
            <span>{toast.message}</span>
            <button type="button" aria-label="알림 닫기" data-dismiss>
              <Icon d={CLOSE_ICON} class="icon-sm" />
            </button>
          </div>
        )}
      </body>
    </html>
  </>
)
