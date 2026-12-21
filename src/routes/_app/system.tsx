import { createFileRoute } from "@tanstack/react-router"
import { SystemScreen } from "@/screens/system/SystemScreen"

export const Route = createFileRoute("/_app/system")({ component: SystemScreen })
