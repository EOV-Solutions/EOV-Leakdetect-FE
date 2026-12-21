import { createFileRoute } from "@tanstack/react-router"
import { MAP_SEARCH } from "@/core/search"
import { MapScreen } from "@/screens/map/MapScreen"
import { MobileMapScreen } from "@/screens/map/MobileMapScreen"

export const Route = createFileRoute("/_app/map")({
  validateSearch: MAP_SEARCH,
  component: () => (Route.useRouteContext().me.role === "field" ? <MobileMapScreen /> : <MapScreen />),
})
