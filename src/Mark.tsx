/** The site's mark, the same shape as public/favicon.svg. */
export function Mark() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" d="M5 54q6.75-12 13.5 0t13.5 0 13.5 0 13.5 0"/>
      <path fill="var(--mark, #8fc7dc)" d="M32 4c-5 8-10 14-10 20a10 10 0 0 0 20 0c0-6-5-12-10-20Z"/>
    </svg>
  )
}
