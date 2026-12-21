import { createFileRoute } from "@tanstack/react-router"
import { ALERTS_SEARCH } from "@/core/search"
import { AlertsScreen } from "@/screens/alerts/AlertsScreen"

export const Route = createFileRoute("/_app/alerts")({ validateSearch: ALERTS_SEARCH, component: AlertsScreen })
