export function Logo() {
  return <img className="logo" src="/favicon-32.png" width={32} height={32} alt="" />
}

export function Brand() {
  return (
    <div className="brand">
      <Logo />
      <b>
        Leak<em>Detect</em>
      </b>
    </div>
  )
}
