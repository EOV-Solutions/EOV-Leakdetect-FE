/**
 * Lời gọi BE (cookie phiên httpOnly đi kèm). Mọi hàm trong src/api/*.ts gọi BE thật, không có dữ liệu giả.
 */

export const API = "/v1/leakdetect"

export class HttpError extends Error {
  constructor(
    public status: number,
    /** Mã lỗi BE trả trong `detail`, ví dụ "alert_updated" (hai người cùng sửa). */
    public code?: string,
    public body?: Record<string, unknown>,
  ) {
    super(`HTTP ${status}`)
  }
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let body: Record<string, unknown> | undefined
    try {
      body = await res.json()
    } catch {
      // không có thân JSON
    }
    throw new HttpError(res.status, typeof body?.detail === "string" ? body.detail : undefined, body)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export async function getJson<T>(path: string, query?: Record<string, string | number | boolean | undefined>) {
  const qs = query
    ? new URLSearchParams(
        Object.entries(query)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => [k, String(v)]),
      ).toString()
    : ""
  return handle<T>(
    await fetch(`${API}${path}${qs ? `?${qs}` : ""}`, {
      headers: { Accept: "application/json" },
      credentials: "include",
    }),
  )
}

export async function sendJson<T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown) {
  return handle<T>(
    await fetch(`${API}${path}`, {
      method,
      credentials: "include",
      headers: { Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  )
}

export async function sendForm<T>(method: "POST" | "PUT", path: string, body: FormData) {
  return handle<T>(await fetch(`${API}${path}`, { method, credentials: "include", body }))
}

/** Câu lỗi tiếng Việt do BE trả (`message`); không có thì dùng câu dự phòng. */
export function errorMessage(e: unknown, fallback: string): string {
  const m = e instanceof HttpError ? e.body?.message : undefined
  return typeof m === "string" && m ? m : fallback
}
