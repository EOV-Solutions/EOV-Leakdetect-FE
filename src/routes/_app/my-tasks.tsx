import { createFileRoute } from "@tanstack/react-router"
import { MY_TASKS_SEARCH } from "@/core/search"
import { MyTasksScreen } from "@/screens/my-tasks/MyTasksScreen"

export const Route = createFileRoute("/_app/my-tasks")({ validateSearch: MY_TASKS_SEARCH, component: MyTasksScreen })
