import { createFileRoute } from "@tanstack/react-router"
import { OVERVIEW_SEARCH } from "@/core/search"
import { OverviewScreen } from "@/screens/overview/OverviewScreen"

export const Route = createFileRoute("/_app/overview")({
  validateSearch: OVERVIEW_SEARCH,
  component: OverviewScreen,
})
