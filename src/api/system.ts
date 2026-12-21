/** Quản trị hệ thống (chỉ system_admin). BE: /system/companies, /system/companies/{id}/users. Không có dữ liệu giả. */

import { getJson, sendJson } from "./client"
import type { SysCompany, SysCompanyInput, SysUser, SysUserInput, Uuid } from "./types"

export const listCompanies = () => getJson<SysCompany[]>("/system/companies")

export const createCompany = (input: SysCompanyInput) => sendJson<SysCompany>("POST", "/system/companies", input)

export const updateCompany = (id: Uuid, input: Partial<SysCompanyInput>) =>
  sendJson<SysCompany>("PATCH", `/system/companies/${id}`, input)

export const listUsers = (company_id: Uuid) => getJson<SysUser[]>(`/system/companies/${company_id}/users`)

export const createUser = (company_id: Uuid, input: SysUserInput) =>
  sendJson<SysUser>("POST", `/system/companies/${company_id}/users`, input)

export const updateUser = (
  company_id: Uuid,
  user_id: Uuid,
  input: { full_name?: string; role?: "operator" | "field"; is_active?: boolean; password?: string },
) => sendJson<SysUser>("PATCH", `/system/companies/${company_id}/users/${user_id}`, input)
