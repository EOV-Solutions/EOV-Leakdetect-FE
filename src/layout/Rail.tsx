/** Thanh chức năng bên trái (web, điều hành viên): menu theo nhóm, số cảnh báo đang mở, thẻ người dùng. */

import { Link, useRouterState } from "@tanstack/react-router"
import { useState } from "react"
import { useAlerts } from "@/api/queries"
import type { Me } from "@/api/types"
import { Icon } from "@/components/Icon"
import { ROLE } from "@/core/labels"
import { OPERATOR_NAV, SCREENS } from "@/core/nav"
import { Brand } from "./Brand"
import { useLogout } from "./useLogout"

export function Rail({ me, onToggle }: { me: Me; onToggle: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const open = useAlerts({ filter: "open" }).data?.length ?? 0
  const [menu, setMenu] = useState(false)
  const logout = useLogout()
  const initials = me.full_name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(-2)
    .join("")
    .toUpperCase()

  return (
    <nav className="rail" aria-label="Chức năng">
      <div className="rhead">
        <Brand sub={me.company?.name} />
      </div>
      <button type="button" className="rtog" aria-label="Thu gọn thanh chức năng" onClick={onToggle}>
        <Icon name="chevLeft" size={14} strokeWidth={2} />
      </button>
      <div className="rlist">
        {OPERATOR_NAV.map((g) => (
          <div key={g.group} style={{ display: "contents" }}>
            <div className="grp">{g.group}</div>
            {g.items.map((p) => (
              <Link key={p} to={p} className={path.startsWith(p) ? "on" : ""} title={SCREENS[p].title}>
                <Icon name={SCREENS[p].icon} />
                <span className="lbl">{SCREENS[p].title}</span>
                {p === "/alerts" && open > 0 && <span className="cnt">{open}</span>}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="rfoot">
        {menu && (
          <div className="umenu">
            <button type="button" className="umi" onClick={logout}>
              <Icon name="logout" />
              Đăng xuất
            </button>
          </div>
        )}
        <button type="button" className="uhead" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          <span className="uava">
            {initials}
            <span className="udot" />
          </span>
          <span className="uname">
            <b>{me.full_name}</b>
            <span>{ROLE[me.role]}</span>
          </span>
          <span className="uchev">▴</span>
        </button>
      </div>
    </nav>
  )
}
