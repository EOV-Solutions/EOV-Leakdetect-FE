/** Khung web của điều hành viên (như demo): thanh chức năng trái, thanh trên, vùng màn. */

import { Outlet, useRouterState } from "@tanstack/react-router"
import { useState } from "react"
import type { Me } from "@/api/types"
import { SCREENS, type ScreenPath } from "@/core/nav"
import { Rail } from "./Rail"
import { TopBar } from "./TopBar"

export function AppShell({ me }: { me: Me }) {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const [min, setMin] = useState(false)
  const key = (Object.keys(SCREENS) as ScreenPath[]).find((p) => path.startsWith(p))
  return (
    <div className={`app${min ? " rail-min" : ""}`}>
      <Rail me={me} onToggle={() => setMin(!min)} />
      <TopBar title={key ? SCREENS[key].title : ""} />
      <main className={`view${key === "/map" ? " flush" : ""}`}>
        <Outlet />
      </main>
    </div>
  )
}
