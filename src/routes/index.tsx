import { createFileRoute, redirect } from "@tanstack/react-router"
import { homeOf, meQuery } from "@/api/queries"

export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery).catch(() => null)
    throw redirect({ to: me ? homeOf(me.role) : "/login" })
  },
})
