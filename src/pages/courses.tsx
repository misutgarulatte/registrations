import type { Child } from "hono/jsx"
import type { Course, User } from "../repository.ts"
import {
  CALENDAR_ICON,
  CHEVRON_RIGHT_ICON,
  CLOSE_ICON,
  Icon,
  Layout,
  type Toast,
} from "./layout.tsx"

const LECTURE_TIMES = ["11:15 – 12:15", "13:30 – 15:30", "15:00 – 18:00"]

const isFull = (course: Course) => course.current >= course.capacity

const LectureTimes = () => (
  <ul class="times">
    {LECTURE_TIMES.map((time) => (
      <li>{time}</li>
    ))}
  </ul>
)

const ConfirmDialog = ({
  id,
  title,
  action,
  submitLabel,
  submitClass,
  courseId,
  children,
}: {
  id: string
  title: string
  action: string
  submitLabel: string
  submitClass: string
  courseId?: number
  children: Child
}) => (
  <dialog id={id} class="dialog" aria-labelledby={`${id}-title`}>
    <div class="dialog-body">
      <h2 id={`${id}-title`}>{title}</h2>
      <p class="confirm-text">{children}</p>
      <div class="confirm-actions">
        <button type="button" class="button button-neutral" data-close>
          아니요
        </button>
        <form method="post" action={action}>
          {courseId && <input type="hidden" name="courseId" value={courseId} />}
          <button class={`button ${submitClass}`} data-pending="처리 중…">
            {submitLabel}
          </button>
        </form>
      </div>
    </div>
  </dialog>
)

const CourseAction = ({
  course,
  registered,
}: {
  course: Course
  registered?: Course
}) => {
  if (registered?.id === course.id) {
    return (
      <button type="button" class="button button-neutral" data-open="cancel">
        신청 취소하기
      </button>
    )
  }
  if (isFull(course)) {
    return (
      <button type="button" class="button button-neutral" disabled>
        신청 마감
      </button>
    )
  }
  if (registered) {
    return (
      <button
        type="button"
        class="button button-primary"
        data-open={`change-${course.id}`}
      >
        이 강좌로 변경하기
      </button>
    )
  }
  return (
    <form method="post" action="/register">
      <input type="hidden" name="courseId" value={course.id} />
      <button class="button button-primary" data-pending="신청 중…">
        신청하기
      </button>
    </form>
  )
}

const CourseDialog = ({
  course,
  registered,
}: {
  course: Course
  registered?: Course
}) => {
  const id = `course-${course.id}`
  const details = course.details.trim()

  return (
    <dialog id={id} class="sheet" aria-labelledby={`${id}-title`}>
      <div class="sheet-body">
        <div class="sheet-header">
          <h2 id={`${id}-title`}>{course.title}</h2>
          <button type="button" class="close" aria-label="닫기" data-close>
            <Icon d={CLOSE_ICON} class="icon-lg" />
          </button>
        </div>
        <dl class="card facts">
          <div>
            <dt>강사</dt>
            <dd>{course.instructor}</dd>
            <dt>정원</dt>
            <dd>
              {course.current}/{course.capacity}명
            </dd>
          </div>
          <div>
            <dt>강의시간</dt>
            <dd>
              <LectureTimes />
            </dd>
          </div>
        </dl>
        {details && <p class="course-details">{details}</p>}
        <div class="sheet-action">
          <CourseAction course={course} registered={registered} />
        </div>
      </div>
    </dialog>
  )
}

const CourseRow = ({
  course,
  registered,
}: {
  course: Course
  registered: boolean
}) => {
  const id = `course-${course.id}`
  const status = registered ? "신청 완료" : isFull(course) ? "마감" : undefined

  return (
    <button
      type="button"
      class="course"
      aria-label={`${course.title} 상세 보기`}
      aria-describedby={status ? `${id}-status ${id}-info` : `${id}-info`}
      data-open={id}
    >
      <span class="course-text">
        <span class="course-title">
          <span>{course.title}</span>
          {status && (
            <span
              id={`${id}-status`}
              class={registered ? "badge badge-brand" : "badge"}
            >
              {status}
            </span>
          )}
        </span>
        <span id={`${id}-info`} class="course-info">
          <span>강사 {course.instructor}</span>
          <span>
            정원 {course.current}/{course.capacity}명
          </span>
        </span>
      </span>
      <Icon d={CHEVRON_RIGHT_ICON} class="icon" />
    </button>
  )
}

export const CoursesPage = ({
  user,
  courses,
  registeredCourseId,
  toast,
  showNotice,
}: {
  user: User
  courses: Course[]
  registeredCourseId: number | null
  toast?: Toast
  showNotice: boolean
}) => {
  const registered = courses.find(({ id }) => id === registeredCourseId)

  return (
    <Layout title="수강신청" toast={toast}>
      <header class="page-header">
        <form class="page-actions" method="post" action="/logout">
          <button class="logout">로그아웃</button>
        </form>
        <h1>
          {user.name}님,
          <br />
          어떤 강좌를 들을까요?
        </h1>
      </header>

      {registered && (
        <section class="current" aria-labelledby="current-course-heading">
          <h2 id="current-course-heading">내가 신청한 강좌</h2>
          <button
            type="button"
            class="card card-brand"
            data-open={`course-${registered.id}`}
          >
            <span class="current-status">신청 완료</span>
            <span class="current-title">{registered.title}</span>
            <span class="current-instructor">강사 {registered.instructor}</span>
          </button>
        </section>
      )}

      <section aria-labelledby="course-list-heading">
        <h2 id="course-list-heading">전체 강좌</h2>
        <div class="courses">
          {courses.map((course) => (
            <CourseRow course={course} registered={course === registered} />
          ))}
        </div>
      </section>

      {courses.map((course) => (
        <CourseDialog course={course} registered={registered} />
      ))}

      {registered && (
        <ConfirmDialog
          id="cancel"
          title="신청을 취소할까요?"
          action="/cancel"
          submitLabel="취소하기"
          submitClass="button-danger"
        >
          취소한 뒤에는 자리가 마감될 수 있어요.
        </ConfirmDialog>
      )}
      {registered &&
        courses
          .filter((course) => course !== registered && !isFull(course))
          .map((course) => (
            <ConfirmDialog
              id={`change-${course.id}`}
              title="강좌를 변경할까요?"
              action="/register"
              submitLabel="변경하기"
              submitClass="button-primary"
              courseId={course.id}
            >
              <strong>{registered.title}</strong> 강좌 신청을 취소하고
              <br />
              <strong>{course.title}</strong> 강좌를 신청해요.
            </ConfirmDialog>
          ))}

      {showNotice && (
        <dialog
          id="availability"
          class="dialog"
          aria-labelledby="availability-title"
          closedby="none"
          data-required
        >
          <div class="dialog-body">
            <div class="calendar">
              <Icon d={CALENDAR_ICON} class="icon-xl" width={1.8} />
            </div>
            <h2 id="availability-title">강의시간을 확인해 주세요</h2>
            <div class="card availability">
              <p>강의시간</p>
              <LectureTimes />
            </div>
            <button type="button" class="button button-primary" data-close>
              확인
            </button>
          </div>
        </dialog>
      )}
    </Layout>
  )
}
