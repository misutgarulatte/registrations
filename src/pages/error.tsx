import { Layout } from "./layout.tsx"

export const ErrorPage = ({
  title,
  message,
}: {
  title: string
  message: string
}) => (
  <Layout title="오류 | 수강신청" centered>
    <h1>{title}</h1>
    <p class="muted">{message}</p>
    <a class="button button-primary spaced" href="/">
      처음으로 돌아가기
    </a>
  </Layout>
)
