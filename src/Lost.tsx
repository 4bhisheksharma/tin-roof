/** The nought in 404. */
export function Zero() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <clipPath id="pane">
        <circle cx="100" cy="100" r="88" />
      </clipPath>
      <circle cx="100" cy="100" r="92" fill="#24404e" />
      <g clipPath="url(#pane)">
        <circle className="lamplight" cx="100" cy="120" r="130" fill="url(#lamp)" />
        <radialGradient id="lamp">
          <stop offset="0.05" stopColor="#ffe9bd" />
          <stop offset="0.5" stopColor="#f6c274" />
          <stop offset="1" stopColor="#b76a2c" />
        </radialGradient>
        <path className="streaks" d="M30-40v26M52 4v34M78-20v22M96 30v36M122-30v30M146 14v28M168-10v34M40 84v28M66 110v34M88 130v20M116 96v32M138 126v30M160 90v24M30 160v34M52 204v34M78 180v22M122 170v30M146 214v28M168 190v34" stroke="#cfe6ee" strokeWidth="5" strokeLinecap="round" opacity="0.65" />
      </g>
      <path d="M100 10V190M10 100H190" stroke="#f3f1e4" strokeWidth="7" />
      <circle cx="100" cy="100" r="92" fill="none" stroke="#f3f1e4" strokeWidth="14" />
    </svg>
  )
}

/** What lies behind it. */
export function Scene() {
  return (
    <svg viewBox="0 0 1440 120" preserveAspectRatio="xMidYMax slice" style={{ height: '5.5rem' }}>
      <path d="M0 16H1440V120H0Z" fill="#8a4b32" />
      <path d="M18 0V120M54 0V120M90 0V120M126 0V120M162 0V120M198 0V120M234 0V120M270 0V120M306 0V120M342 0V120M378 0V120M414 0V120M450 0V120M486 0V120M522 0V120M558 0V120M594 0V120M630 0V120M666 0V120M702 0V120M738 0V120M774 0V120M810 0V120M846 0V120M882 0V120M918 0V120M954 0V120M990 0V120M1026 0V120M1062 0V120M1098 0V120M1134 0V120M1170 0V120M1206 0V120M1242 0V120M1278 0V120M1314 0V120M1350 0V120M1386 0V120M1422 0V120" stroke="#5f2f1f" strokeWidth="9" opacity="0.6" />
      <path d="M0 16H1440" stroke="#c77a55" strokeWidth="8" />
    </svg>
  )
}
