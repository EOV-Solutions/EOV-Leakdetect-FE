/**
 * Quản trị: người dùng, đội hiện trường. Vùng và đồng hồ chỉ xem (dùng listDmas, listMeters).
 * BE: GET/POST /users, PUT/DELETE /users/{id}; GET/POST /teams, PUT/DELETE /teams/{id}.
 * Lỗi: 409 "email_taken", 409 "team_name_taken", 409 "team_has_open_tasks".
 */

import { getJson, sendJson } from "./client"
import type { Team, User, UserInput, Uuid } from "./types"

export const listUsers = () => getJson<User[]>("/users")
export const createUser = (input: UserInput) => sendJson<User>("POST", "/users", input)
export const updateUser = (user_id: Uuid, input: UserInput) => sendJson<User>("PUT", `/users/${user_id}`, input)
export const deleteUser = (user_id: Uuid) => sendJson<void>("DELETE", `/users/${user_id}`)
export const listTeams = () => getJson<Team[]>("/teams")
export const createTeam = (name: string) => sendJson<Team>("POST", "/teams", { name })
export const renameTeam = (team_id: Uuid, name: string) => sendJson<Team>("PUT", `/teams/${team_id}`, { name })
export const deleteTeam = (team_id: Uuid) => sendJson<void>("DELETE", `/teams/${team_id}`)

/** Thêm, bỏ thành viên: đổi đội của người dùng. */
export const setUserTeam = (user_id: Uuid, team_id: Uuid | null) =>
  sendJson<User>("PUT", `/users/${user_id}/team`, { team_id })
