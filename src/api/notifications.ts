/** Thông báo trong app. BE: GET /notifications, POST /notifications/read-all. */

import { getJson, sendJson } from "./client"
import type { AppNotification } from "./types"

export const listNotifications = () => getJson<AppNotification[]>("/notifications")
export const markAllRead = () => sendJson<void>("POST", "/notifications/read-all")
