import { createFileRoute } from "@tanstack/react-router"
import { OverviewScreen } from "@/screens/overview/OverviewScreen"

export const Route = createFileRoute("/_app/overview")({
  component: OverviewScreen,
})
