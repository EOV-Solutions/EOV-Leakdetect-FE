export function Logo() {
  return (
    <span className="logo" aria-hidden="true">
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <path d="M10 2.5C7 7 5 9.6 5 12.3a5 5 0 0 0 10 0C15 9.6 13 7 10 2.5z" fill="#fff" />
        <path
          d="M7.6 12.6a2.5 2.5 0 0 0 2.4 2.2"
          fill="none"
          stroke="#2563eb"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}

export function Brand({ sub }: { sub?: string }) {
  return (
    <div className="brand">
      <Logo />
      <div>
        <b>
          Leak<em>Detect</em>
        </b>
        {sub && <span>{sub}</span>}
      </div>
    </div>
  )
}
