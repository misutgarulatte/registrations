import { CHEVRON_DOWN_ICON, Icon, Layout, type Toast } from "./layout.tsx"

const Select = ({
  name,
  label,
  placeholder,
  options,
  value,
}: {
  name: string
  label: string
  placeholder: string
  options: string[]
  value?: string
}) => (
  <label class="label" for={name}>
    {label}
    <span class="select">
      <select class="field" name={name} id={name} required>
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option value={option} selected={option === value}>
            {option}
          </option>
        ))}
      </select>
      <Icon d={CHEVRON_DOWN_ICON} class="icon" />
    </span>
  </label>
)

export const LoginPage = ({
  campuses,
  years,
  values,
  toast,
}: {
  campuses: string[]
  years: string[]
  values?: { campus: string; year: string; name: string }
  toast?: Toast
}) => (
  <Layout title="로그인 | 수강신청" centered toast={toast}>
    <h1>
      수강신청
      <br />
      하러가기
    </h1>

    <form class="stack spaced" method="post" action="/login">
      <Select
        name="campus"
        label="캠퍼스"
        placeholder="캠퍼스를 선택하세요"
        options={campuses}
        value={values?.campus}
      />
      <Select
        name="year"
        label="학번"
        placeholder="학번을 선택하세요"
        options={years}
        value={values?.year}
      />
      <label class="label" for="name">
        이름
        <input
          class="field"
          type="text"
          name="name"
          id="name"
          value={values?.name}
          placeholder="이름을 입력하세요"
          autocomplete="name"
          spellcheck={false}
          autocorrect="off"
          required
        />
      </label>
      <button class="button button-primary spaced" data-pending="로그인 중…">
        로그인하기
      </button>
    </form>
  </Layout>
)
