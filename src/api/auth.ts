/** Đăng nhập, đăng xuất, người đang dùng. BE: POST /auth/login, POST /auth/logout, GET /auth/me. */

import { getJson, sendJson } from "./client"
import type { Me } from "./types"

/** Lỗi 401 khi chưa đăng nhập. */
export const getMe = () => getJson<Me>("/auth/me")

/** Lỗi 401 "invalid_credentials" khi sai. */
export const login = (email: string, password: string) => sendJson<Me>("POST", "/auth/login", { email, password })

export const logout = () => sendJson<void>("POST", "/auth/logout")
