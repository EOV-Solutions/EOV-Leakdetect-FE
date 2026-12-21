/** Khung của quản trị hệ thống: thanh trên có tài khoản, đăng xuất. */

import { Outlet } from "@tanstack/react-router"
import type { Me } from "@/api/types"
import { IconButton } from "@/components/Icon"
import { Brand } from "./Brand"
import { useLogout } from "./useLogout"

export function SystemShell({ me }: { me: Me }) {
  const logout = useLogout()
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <header className="row" style={{ padding: "10px 20px", gap: 12, borderBottom: "1px solid var(--line2)" }}>
        <Brand />
        <span className="sp" />
        <b>{me.email}</b>
        <IconButton icon="logout" label="Đăng xuất" onClick={logout} />
      </header>
      <main style={{ padding: 20 }}>
        <Outlet />
      </main>
    </div>
  )
}
