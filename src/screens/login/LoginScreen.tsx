/** Trang đăng nhập /login. */

import "@fontsource/be-vietnam-pro/400.css"
import "@fontsource/be-vietnam-pro/500.css"
import "@fontsource/be-vietnam-pro/600.css"
import "@fontsource/be-vietnam-pro/700.css"

import { useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { type FormEvent, useState } from "react"
import { login } from "@/api/auth"
import { HttpError } from "@/api/client"
import { homeOf, qk } from "@/api/queries"
import { IconButton } from "@/components/Icon"
import { useToast } from "@/components/Toast"
import { Field } from "@/components/ui"
import { Logo } from "@/layout/Brand"
import "./login.css"
import { PipeArt } from "./PipeArt"

export function LoginScreen() {
  const [email, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [show, setShow] = useState(false)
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
      <section className="lhero">
        <PipeArt />
        <p className="lname">EOV LeakDetect</p>
      </section>
      <section className="lform">
        <form onSubmit={submit} noValidate>
          <Logo />
          <h1>Đăng nhập</h1>
          <Field label="Email">
            <input
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setUsername(e.target.value)}
            />
          </Field>
          <Field label="Mật khẩu">
            <span className="lpw">
              <input
                type={show ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <IconButton
                type="button"
                icon={show ? "eyeOff" : "eye"}
                label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                onClick={() => setShow(!show)}
              />
            </span>
          </Field>
          <button type="submit" className="pri" disabled={busy}>
            Đăng nhập
          </button>
        </form>
      </section>
    </main>
  )
}
