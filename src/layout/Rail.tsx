/** Thanh chức năng bên trái (web, điều hành viên): menu theo nhóm, số cảnh báo đang mở, thẻ người dùng. */

import { Link, useRouterState } from "@tanstack/react-router"
import { useState } from "react"
import { useAlerts } from "@/api/queries"
import type { Me } from "@/api/types"
import { Icon } from "@/components/Icon"
import { ROLE } from "@/core/labels"
import { OPERATOR_NAV, SCREENS } from "@/core/nav"
import { Brand } from "./Brand"
import { ProfileModal } from "./ProfileModal"
import { useLogout } from "./useLogout"

export function Rail({ me, min, onToggle }: { me: Me; min: boolean; onToggle: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const open = useAlerts({ filter: "open" }).data?.length ?? 0
  const [menu, setMenu] = useState(false)
  const [profile, setProfile] = useState(false)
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
        <Brand />
        <button
          type="button"
          className="rtog"
          aria-label={min ? "Mở rộng thanh chức năng" : "Thu gọn thanh chức năng"}
          title={min ? "Mở rộng thanh chức năng" : undefined}
          aria-expanded={!min}
          onClick={onToggle}
        >
          <Icon name="chevsLeft" size={18} />
        </button>
      </div>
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
        <div className={`umenu${menu ? " show" : ""}`}>
          <button
            type="button"
            className="umi"
            onClick={() => {
              setMenu(false)
              setProfile(true)
            }}
          >
            <span className="uic">
              <Icon name="user" size={18} />
            </span>
            Thông tin cá nhân
          </button>
          <button type="button" className="umi out" onClick={logout}>
            <span className="uic">
              <Icon name="logout" size={18} />
            </span>
            Đăng xuất
          </button>
        </div>
        <button
          type="button"
          className="uhead"
          aria-label={me.full_name}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <span className="uava">
            {initials}
            <span className="udot" />
          </span>
          <span className="uname">
            <b>{me.full_name}</b>
            <span>{ROLE[me.role]}</span>
          </span>
          <span className="uchev">
            <Icon name="chevLeft" size={14} strokeWidth={2} />
          </span>
        </button>
      </div>
      {profile && <ProfileModal me={me} initials={initials} onClose={() => setProfile(false)} />}
    </nav>
  )
}
