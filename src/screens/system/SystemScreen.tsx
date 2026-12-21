/** Quản trị hệ thống `/system` (system_admin): công ty và người dùng của công ty. */

import { useState } from "react"
import { errorMessage } from "@/api/client"
import {
  useCreateCompany,
  useCreateSysUser,
  useSysCompanies,
  useSysUsers,
  useUpdateCompany,
  useUpdateSysUser,
} from "@/api/queries"
import type { Role, SysCompany, SysCompanyInput, SysUser } from "@/api/types"
import { Icon, IconButton } from "@/components/Icon"
import { Modal } from "@/components/Modal"
import { Tag } from "@/components/Tag"
import { useToast } from "@/components/Toast"
import { Avatar, Empty, Field, QueryState } from "@/components/ui"
import { fDateTime } from "@/core/format"
import { ROLE } from "@/core/labels"

type Dlg = { k: "company"; c: SysCompany | null } | { k: "user"; u: SysUser | null }

const ROLES: Role[] = ["operator", "field"]
const yesNo = (on: boolean) => <Tag color={on ? "var(--ok)" : "var(--mute)"}>{on ? "Hoạt động" : "Khoá"}</Tag>

export function SystemScreen() {
  const companies = useSysCompanies()
  const [sel, setSel] = useState<string | null>(null)
  const [dlg, setDlg] = useState<Dlg | null>(null)
  const current = companies.data?.find((c) => c.company_id === sel) ?? companies.data?.[0] ?? null
  const users = useSysUsers(current?.company_id ?? null)

  return (
    <div className="adwrap">
      <div className="adtop">
        <b>Công ty</b>
        <span className="sp" />
        <button type="button" className="pri adbtn" onClick={() => setDlg({ k: "company", c: null })}>
          <Icon name="plus" size={16} />
          Thêm công ty
        </button>
      </div>
      <QueryState q={companies} empty={<Empty>Chưa có công ty</Empty>}>
        {(rows) => (
          <div className="card adcard">
            <div className="tscroll">
              <table className="adtb">
                <thead>
                  <tr>
                    <th>Tên</th>
                    <th>Mã</th>
                    <th className="n">Người dùng</th>
                    <th>Trạng thái</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr
                      key={c.company_id}
                      onClick={() => setSel(c.company_id)}
                      style={{
                        cursor: "pointer",
                        background: c.company_id === current?.company_id ? "var(--hover, #eef4ff)" : undefined,
                      }}
                    >
                      <td>
                        <b>{c.name}</b>
                      </td>
                      <td>{c.code}</td>
                      <td className="n">{c.user_count}</td>
                      <td>{yesNo(c.is_active)}</td>
                      <td className="adact">
                        <span className="adbt">
                          <IconButton icon="edit" label="Sửa" onClick={() => setDlg({ k: "company", c })} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </QueryState>

      {current && (
        <>
          <div className="adtop" style={{ marginTop: 20 }}>
            <b>Người dùng: {current.name}</b>
            <span className="sp" />
            <button type="button" className="pri adbtn" onClick={() => setDlg({ k: "user", u: null })}>
              <Icon name="plus" size={16} />
              Thêm người dùng
            </button>
          </div>
          <QueryState q={users} empty={<Empty>Chưa có người dùng</Empty>}>
            {(rows) => (
              <div className="card adcard">
                <div className="tscroll">
                  <table className="adtb">
                    <thead>
                      <tr>
                        <th>Tên</th>
                        <th>Email</th>
                        <th>Vai trò</th>
                        <th>Đăng nhập cuối</th>
                        <th>Trạng thái</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((u) => (
                        <tr key={u.user_id}>
                          <td>
                            <span className="adn">
                              <Avatar name={u.full_name} />
                              <b>{u.full_name}</b>
                            </span>
                          </td>
                          <td>{u.email}</td>
                          <td>
                            <Tag color={u.role === "operator" ? "var(--pipe)" : "var(--ok)"}>{ROLE[u.role]}</Tag>
                          </td>
                          <td className="nw">{fDateTime(u.last_login_at)}</td>
                          <td>{yesNo(u.is_active)}</td>
                          <td className="adact">
                            <span className="adbt">
                              <IconButton icon="edit" label="Sửa" onClick={() => setDlg({ k: "user", u })} />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </QueryState>
        </>
      )}

      {dlg?.k === "company" && (
        <CompanyDialog
          c={dlg.c}
          onClose={() => setDlg(null)}
          onSaved={(id) => {
            if (id) setSel(id)
          }}
        />
      )}
      {dlg?.k === "user" && current && (
        <UserDialog companyId={current.company_id} u={dlg.u} onClose={() => setDlg(null)} />
      )}
    </div>
  )
}

function CompanyDialog({
  c,
  onClose,
  onSaved,
}: {
  c: SysCompany | null
  onClose: () => void
  onSaved: (id: string) => void
}) {
  const toast = useToast()
  const create = useCreateCompany()
  const update = useUpdateCompany()
  const [f, setF] = useState({
    name: c?.name ?? "",
    code: c?.code ?? "",
    alert_prefix: c?.alert_prefix ?? "C",
    ekmap_base_url: c?.ekmap_base_url ?? "https://api.ekgis.vn/iot/v1",
    ekmap_project_id: c?.ekmap_project_id ?? "",
    ekmap_api_key_env: c?.ekmap_api_key_env ?? "",
    params: JSON.stringify(c?.ekmap_params ?? {}, null, 2),
    ekmap_time_is_local: c?.ekmap_time_is_local ?? true,
    is_active: c?.is_active ?? true,
  })
  const set = (k: keyof typeof f, v: string | boolean) => setF({ ...f, [k]: v })

  const save = async () => {
    if (!f.name.trim() || !f.code.trim()) return toast.error("Nhập tên và mã công ty")
    let params: SysCompanyInput["ekmap_params"]
    try {
      params = JSON.parse(f.params || "{}")
    } catch {
      return toast.error("Tham số không phải JSON hợp lệ")
    }
    const input: SysCompanyInput = {
      name: f.name.trim(),
      code: f.code.trim(),
      alert_prefix: f.alert_prefix.trim(),
      ekmap_base_url: f.ekmap_base_url.trim(),
      ekmap_project_id: f.ekmap_project_id.trim() || null,
      ekmap_api_key_env: f.ekmap_api_key_env.trim() || null,
      ekmap_params: params,
      ekmap_time_is_local: f.ekmap_time_is_local,
      is_active: f.is_active,
    }
    try {
      const saved = c ? await update.mutateAsync({ id: c.company_id, input }) : await create.mutateAsync(input)
      toast.ok(c ? "Đã lưu công ty" : "Đã thêm công ty")
      onSaved((saved as SysCompany).company_id)
      onClose()
    } catch (e) {
      toast.error(errorMessage(e, "Chưa lưu được công ty"))
    }
  }

  return (
    <Modal
      title={c ? "Sửa công ty" : "Thêm công ty"}
      onClose={onClose}
      width={560}
      actions={
        <>
          <button type="button" onClick={onClose}>
            Huỷ
          </button>
          <button type="button" className="pri" disabled={create.isPending || update.isPending} onClick={save}>
            {c ? "Lưu" : "Thêm"}
          </button>
        </>
      }
    >
      <div className="dlgf">
        <Field label="Tên">
          <input value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Mã">
          <input value={f.code} autoCapitalize="none" onChange={(e) => set("code", e.target.value)} />
        </Field>
        <Field label="Tiền tố cảnh báo">
          <input value={f.alert_prefix} onChange={(e) => set("alert_prefix", e.target.value.toUpperCase())} />
        </Field>
        <Field label="eKMap: địa chỉ">
          <input value={f.ekmap_base_url} onChange={(e) => set("ekmap_base_url", e.target.value)} />
        </Field>
        <Field label="eKMap: mã dự án">
          <input value={f.ekmap_project_id} onChange={(e) => set("ekmap_project_id", e.target.value)} />
        </Field>
        <Field label="eKMap: tên biến khoá">
          <input value={f.ekmap_api_key_env} onChange={(e) => set("ekmap_api_key_env", e.target.value)} />
        </Field>
        <Field label="eKMap: tham số (JSON)">
          <textarea
            rows={7}
            spellCheck={false}
            value={f.params}
            onChange={(e) => set("params", e.target.value)}
            style={{ fontFamily: "monospace" }}
          />
        </Field>
        <label className="row" style={{ gap: 8 }}>
          <input
            type="checkbox"
            checked={f.ekmap_time_is_local}
            onChange={(e) => set("ekmap_time_is_local", e.target.checked)}
          />
          Giờ địa phương
        </label>
        <label className="row" style={{ gap: 8 }}>
          <input type="checkbox" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} />
          Hoạt động
        </label>
      </div>
    </Modal>
  )
}

function UserDialog({ companyId, u, onClose }: { companyId: string; u: SysUser | null; onClose: () => void }) {
  const toast = useToast()
  const create = useCreateSysUser()
  const update = useUpdateSysUser()
  const [f, setF] = useState({
    email: u?.email ?? "",
    full_name: u?.full_name ?? "",
    role: (u?.role ?? "operator") as Role,
    is_active: u?.is_active ?? true,
    password: "",
  })

  const save = async () => {
    if (!f.full_name.trim() || (!u && !f.email.trim())) return toast.error("Nhập email và họ tên")
    if (!u && !f.password) return toast.error("Nhập mật khẩu")
    try {
      if (u)
        await update.mutateAsync({
          company_id: companyId,
          user_id: u.user_id,
          input: {
            full_name: f.full_name.trim(),
            role: f.role,
            is_active: f.is_active,
            ...(f.password ? { password: f.password } : {}),
          },
        })
      else
        await create.mutateAsync({
          company_id: companyId,
          input: { email: f.email.trim(), password: f.password, full_name: f.full_name.trim(), role: f.role },
        })
      toast.ok(u ? "Đã lưu người dùng" : "Đã thêm người dùng")
      onClose()
    } catch (e) {
      toast.error(errorMessage(e, "Chưa lưu được người dùng"))
    }
  }

  return (
    <Modal
      title={u ? "Sửa người dùng" : "Thêm người dùng"}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose}>
            Huỷ
          </button>
          <button type="button" className="pri" disabled={create.isPending || update.isPending} onClick={save}>
            {u ? "Lưu" : "Thêm"}
          </button>
        </>
      }
    >
      <div className="dlgf">
        <Field label="Email">
          <input
            value={f.email}
            disabled={!!u}
            autoCapitalize="none"
            onChange={(e) => setF({ ...f, email: e.target.value })}
          />
        </Field>
        <Field label="Họ tên">
          <input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
        </Field>
        <Field label={u ? "Đặt lại mật khẩu" : "Mật khẩu"}>
          <input
            type="password"
            autoComplete="new-password"
            value={f.password}
            onChange={(e) => setF({ ...f, password: e.target.value })}
          />
        </Field>
        <Field label="Vai trò">
          <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE[r]}
              </option>
            ))}
          </select>
        </Field>
        {u && (
          <label className="row" style={{ gap: 8 }}>
            <input
              type="checkbox"
              checked={f.is_active}
              onChange={(e) => setF({ ...f, is_active: e.target.checked })}
            />
            Hoạt động
          </label>
        )}
      </div>
    </Modal>
  )
}
