import { useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { logout } from "@/api/auth"

export function useLogout() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  return async () => {
    await logout()
    qc.clear()
    navigate({ to: "/login" })
  }
}
