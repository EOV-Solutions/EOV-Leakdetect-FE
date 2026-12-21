import { createFileRoute } from "@tanstack/react-router"
import { OP_LOGS_SEARCH } from "@/core/search"
import { OpLogsScreen } from "@/screens/op-logs/OpLogsScreen"

export const Route = createFileRoute("/_app/op-logs")({ validateSearch: OP_LOGS_SEARCH, component: OpLogsScreen })
