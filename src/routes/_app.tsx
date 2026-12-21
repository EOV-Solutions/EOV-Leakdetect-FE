import { createFileRoute, redirect } from "@tanstack/react-router"
import { HttpError } from "@/api/client"
import { homeOf, meQuery, useMe } from "@/api/queries"
import type { Me } from "@/api/types"
import { ALLOWED } from "@/core/nav"
import { AppShell } from "@/layout/AppShell"
import { PhoneShell } from "@/layout/PhoneShell"
import { SystemShell } from "@/layout/SystemShell"

/** Mọi màn sau đăng nhập: chưa đăng nhập thì về /login; vai nào chỉ vào màn của vai đó. */
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => {
    let me: Me
    try {
      me = await context.queryClient.ensureQueryData(meQuery)
    } catch (e) {
      if (e instanceof HttpError && e.status === 401) throw redirect({ to: "/login" })
      throw e
    }
    if (!ALLOWED[me.role].some((p) => location.pathname.startsWith(p))) throw redirect({ to: homeOf(me.role) })
    return { me }
  },
  component: Shell,
})

function Shell() {
  const me = useMe().data
  if (!me) return null
  if (me.role === "system_admin") return <SystemShell me={me} />
  return me.role === "field" ? <PhoneShell /> : <AppShell me={me} />
}
