import { createFileRoute } from "@tanstack/react-router"
import { ADMIN_SEARCH } from "@/core/search"
import { AdminScreen } from "@/screens/admin/AdminScreen"

export const Route = createFileRoute("/_app/admin")({ validateSearch: ADMIN_SEARCH, component: AdminScreen })
