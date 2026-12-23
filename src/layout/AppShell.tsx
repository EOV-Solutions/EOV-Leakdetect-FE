/** Khung web của điều hành viên (như demo): thanh chức năng trái, thanh trên, vùng màn. */

import { Outlet, useRouterState } from "@tanstack/react-router"
import { useLayoutEffect, useRef, useState } from "react"
import type { Me } from "@/api/types"
import { SCREENS, type ScreenPath } from "@/core/nav"
import { Rail } from "./Rail"
import { TopBar } from "./TopBar"

/** Thanh trái rộng 242px, thu gọn còn 70px; thời gian và nhịp trùng với nav.rail trong demo.css. */
const RAIL_SHIFT = 242 - 70
const RAIL_MOTION = { duration: 280, easing: "cubic-bezier(.4,0,.2,1)" }

export function AppShell({ me }: { me: Me }) {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const [min, setMin] = useState(false)
  const app = useRef<HTMLDivElement>(null)
  const last = useRef(min)
  // Phần bên phải đổi kích thước một lần rồi trượt theo thanh trái, không phải vẽ lại từng khung hình.
  useLayoutEffect(() => {
    if (last.current === min) return
    last.current = min
    if (!matchMedia("(min-width:821px) and (prefers-reduced-motion:no-preference)").matches) return
    const from = `translateX(${min ? RAIL_SHIFT : -RAIL_SHIFT}px)`
    for (const el of app.current?.querySelectorAll(":scope > .top, :scope > main") ?? [])
      el.animate([{ transform: from }, { transform: "none" }], RAIL_MOTION)
  }, [min])
  const key = (Object.keys(SCREENS) as ScreenPath[]).find((p) => path.startsWith(p))
  return (
    <div ref={app} className={`app${min ? " rail-min" : ""}`}>
      <Rail me={me} min={min} onToggle={() => setMin(!min)} />
      <TopBar title={key ? SCREENS[key].title : ""} company={me.company?.name} />
      <main className={`view${key === "/map" ? " flush" : ""}`}>
        <Outlet />
      </main>
    </div>
  )
}
