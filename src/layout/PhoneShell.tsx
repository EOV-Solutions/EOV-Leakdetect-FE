/**
 * Khung điện thoại của hiện trường (như demo): nội dung cuộn + thanh dưới (Việc của tôi, Bản đồ).
 * Màn hiện trường tự đặt <PhoneHeader /> ở đầu nội dung.
 */

import { Link, Outlet, useRouterState } from "@tanstack/react-router"
import { useMyTasks } from "@/api/queries"
import type { Me } from "@/api/types"
import { Icon, IconButton } from "@/components/Icon"
import { Avatar } from "@/components/ui"
import { FIELD_NAV, SCREENS } from "@/core/nav"
import { useLogout } from "./useLogout"

export function PhoneShell() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const active = useMyTasks().data?.filter((t) => t.active).length ?? 0
  return (
    <div className="phroot">
      <div className="ph">
        <div className="phs">
          <Outlet />
        </div>
        <nav className="phn">
          {FIELD_NAV.map((p) => (
            <Link key={p} to={p} className={path.startsWith(p) ? "on" : ""}>
              <Icon name={SCREENS[p].icon} size={22} />
              <span>{SCREENS[p].title}</span>
              {p === "/my-tasks" && active > 0 && <b>{active}</b>}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  )
}

/** Đầu màn điện thoại: người dùng, đội, nút đăng xuất. */
export function PhoneHeader({ me }: { me: Me }) {
  const logout = useLogout()
  return (
    <div className="phh">
      <Avatar name={me.full_name} />
      <span className="t">
        <b>{me.full_name}</b>
        <small>{me.team_name ?? ""}</small>
      </span>
      <span className="sp" />
      <IconButton icon="logout" label="Đăng xuất" onClick={logout} />
    </div>
  )
}
