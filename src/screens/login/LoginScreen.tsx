/** Gói C (làm đẹp). Đăng nhập tối thiểu, đã chạy được với dữ liệu giả. */

import { useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { type FormEvent, useState } from "react"
import { login } from "@/api/auth"
import { HttpError } from "@/api/client"
import { homeOf, qk } from "@/api/queries"
import { useToast } from "@/components/Toast"
import { Field } from "@/components/ui"
import { Brand } from "@/layout/Brand"
import "./login.css"

export function LoginScreen() {
  const [email, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const qc = useQueryClient()
  const navigate = useNavigate()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      toast.error("Nhập email và mật khẩu")
      return
    }
    setBusy(true)
    try {
      const me = await login(email.trim(), password)
      qc.clear()
      qc.setQueryData(qk.me, me)
      navigate({ to: homeOf(me.role), replace: true })
    } catch (err) {
      toast.error(
        err instanceof HttpError && err.status === 401
          ? "Email hoặc mật khẩu không đúng"
          : "Không kết nối được máy chủ",
      )
      setPassword("")
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <form onSubmit={submit} noValidate>
        <Brand />
        <h2>Đăng nhập</h2>
        <Field label="Email">
          <input
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setUsername(e.target.value)}
          />
        </Field>
        <Field label="Mật khẩu">
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <button type="submit" className="pri" disabled={busy}>
          Đăng nhập
        </button>
      </form>
    </main>
  )
}
