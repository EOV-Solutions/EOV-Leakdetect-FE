import { useNavigate, useSearch } from "@tanstack/react-router"
import { useState } from "react"
import { HttpError } from "@/api/client"
import {
  useCreateTeam,
  useCreateUser,
  useDeleteTeam,
  useDeleteUser,
  useDmas,
  useMeters,
  useRenameTeam,
  useSetUserTeam,
  useTeams,
  useUpdateUser,
  useUsers,
} from "@/api/queries"
import type { Role, Team, User } from "@/api/types"
import { Icon, IconButton } from "@/components/Icon"
import { Confirm, Modal } from "@/components/Modal"
import { DmaStatusTag, MeterSendingTag, Tag } from "@/components/Tag"
import { useToast } from "@/components/Toast"
import { Avatar, Empty, Field, PillTabs, QueryState } from "@/components/ui"
import { fDate, fDateTime } from "@/core/format"
import { ROLE, signLabel } from "@/core/labels"
import type { AdminTab } from "@/core/search"

type Dlg =
  | { k: "user"; user: User | null }
  | { k: "delUser"; user: User }
  | { k: "team"; team: Team | null }
  | { k: "delTeam"; team: Team }
  | { k: "member"; team: Team }

export function AdminScreen() {
  const { tab = "dmas" } = useSearch({ from: "/_app/admin" })
  const navigate = useNavigate()
  const dmas = useDmas()
  const meters = useMeters()
  const users = useUsers()
  const teams = useTeams()
  const [dlg, setDlg] = useState<Dlg | null>(null)
  const [q, setQ] = useState("")
  const [group, setGroup] = useState<string>("all")
  const go = (t: AdminTab) => navigate({ to: "/admin", search: { tab: t }, replace: true })
  const has = (...s: (string | null | undefined)[]) =>
    !q.trim() || s.join(" ").toLowerCase().includes(q.trim().toLowerCase())
  const selTeam = teams.data?.find((t) => t.team_id === group) ?? null

  return (
    <div className="adwrap">
      <div className="adtop">
        <PillTabs
          value={tab}
          onChange={go}
          items={[
            { key: "dmas", label: "Vùng", count: dmas.data?.length },
            { key: "meters", label: "Đồng hồ tổng", count: meters.data?.length },
            { key: "users", label: "Người dùng", count: users.data?.length },
            { key: "teams", label: "Đội hiện trường", count: teams.data?.length },
          ]}
        />
        <span className="sp" />
        {tab !== "teams" && (
          <label className="adq">
            <Icon name="search" size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm" />
          </label>
        )}
        {tab === "users" && (
          <>
            {selTeam && (
              <button type="button" className="adbtn" onClick={() => setDlg({ k: "member", team: selTeam })}>
                <Icon name="plus" size={16} />
                Thêm thành viên
              </button>
            )}
            <button type="button" className="pri adbtn" onClick={() => setDlg({ k: "user", user: null })}>
              <Icon name="plus" size={16} />
              Thêm người dùng
            </button>
          </>
        )}
        {tab === "teams" && (
          <button type="button" className="pri adbtn" onClick={() => setDlg({ k: "team", team: null })}>
            <Icon name="plus" size={16} />
            Tạo đội
          </button>
        )}
      </div>

      {tab === "dmas" && (
        <QueryState q={dmas}>
          {(rows) => (
            <div className="card adcard">
              <div className="tscroll">
                <table className="adtb">
                  <thead>
                    <tr>
                      <th>Vùng</th>
                      <th className="n">Đồng hồ</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows
                      .filter((d) => has(d.name))
                      .map((d) => (
                        <tr key={d.dma_id}>
                          <td>
                            <b className="nw">{d.name}</b>
                          </td>
                          <td className="n">{d.meter_count}</td>
                          <td>
                            <DmaStatusTag status={d.map_status} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </QueryState>
      )}

      {tab === "meters" && (
        <QueryState q={meters}>
          {(rows) => (
            <div className="card adcard">
              <div className="tscroll">
                <table className="adtb">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Tên</th>
                      <th>DMA</th>
                      <th>Tình trạng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows
                      .filter((m) => has(m.meter_code, m.name, ...m.links.map((l) => l.dma_name)))
                      .map((m) => (
                        <tr key={m.meter_code}>
                          <td className="nw">{m.meter_code}</td>
                          <td>
                            <b>{m.name}</b>
                          </td>
                          <td>
                            {m.links.map((l) => (
                              <div key={l.dma_id + l.valid_from} className="nw">
                                {l.dma_name} · {signLabel(l.sign)} · {fDate(l.valid_from)} –{" "}
                                {l.valid_to ? fDate(l.valid_to) : "nay"}
                              </div>
                            ))}
                          </td>
                          <td>
                            <MeterSendingTag sending={m.sending} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </QueryState>
      )}

      {tab === "users" && (
        <QueryState q={users}>
          {(rows) => {
            const ts = teams.data ?? []
            const pass = (u: User) =>
              group === "all" ||
              (group === "operator"
                ? u.role === "operator"
                : group === "none"
                  ? u.role === "field" && !u.team_id
                  : u.team_id === group)
            const groups: { k: string; t: string; n: number }[] = [
              { k: "all", t: "Tất cả", n: rows.length },
              { k: "operator", t: ROLE.operator, n: rows.filter((u) => u.role === "operator").length },
              ...ts.map((t) => ({ k: t.team_id, t: t.name, n: rows.filter((u) => u.team_id === t.team_id).length })),
              { k: "none", t: "Chưa có đội", n: rows.filter((u) => u.role === "field" && !u.team_id).length },
            ]
            return (
              <>
                <div className="ugrid">
                  {groups
                    .filter((g) => g.k !== "none" || g.n > 0)
                    .map((g) => (
                      <button
                        key={g.k}
                        type="button"
                        className={`ugc${group === g.k ? " on" : ""}`}
                        onClick={() => setGroup(g.k)}
                        style={{ textAlign: "left" }}
                      >
                        <b className="ugt">{g.t}</b>
                        <span className="ugn">{g.n} người</span>
                      </button>
                    ))}
                </div>
                <div className="card adcard">
                  <div className="tscroll">
                    <table className="adtb">
                      <thead>
                        <tr>
                          <th>Tên</th>
                          <th>Email</th>
                          <th>Vai trò</th>
                          <th>Đội</th>
                          <th>Đăng nhập cuối</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {rows
                          .filter(pass)
                          .filter((u) => has(u.full_name, u.email, u.team_name))
                          .map((u) => (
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
                              <td>{u.team_name ?? "--"}</td>
                              <td className="nw">{fDateTime(u.last_login_at)}</td>
                              <td className="adact">
                                <span className="adbt">
                                  {selTeam && u.team_id === selTeam.team_id && <RemoveMember user={u} />}
                                  <IconButton icon="edit" label="Sửa" onClick={() => setDlg({ k: "user", user: u })} />
                                  <IconButton
                                    icon="trash"
                                    label="Xoá"
                                    className="idel"
                                    onClick={() => setDlg({ k: "delUser", user: u })}
                                  />
                                </span>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                    {rows.filter(pass).length === 0 && <Empty>Chưa có người dùng</Empty>}
                  </div>
                </div>
              </>
            )
          }}
        </QueryState>
      )}

      {tab === "teams" && (
        <QueryState q={teams} empty={<Empty>Chưa có đội</Empty>}>
          {(rows) => (
            <div className="adteams">
              {rows.map((t) => {
                const members = (users.data ?? []).filter((u) => u.team_id === t.team_id)
                return (
                  <div className="card adteam" key={t.team_id}>
                    <h3>
                      {t.name}
                      <span className="sp" />
                      <IconButton icon="edit" label="Đổi tên" onClick={() => setDlg({ k: "team", team: t })} />
                      <IconButton
                        icon="trash"
                        label="Xoá đội"
                        className="idel"
                        onClick={() => setDlg({ k: "delTeam", team: t })}
                      />
                    </h3>
                    <div className="ugl">
                      <span style={{ "--c": "var(--pipe)" } as React.CSSProperties}>
                        <i />
                        Đang làm <b>{t.open_task_count}</b>
                      </span>
                      <span style={{ "--c": "var(--ok)" } as React.CSSProperties}>
                        <i />
                        Đã xử lý <b>{t.done_count}</b>
                      </span>
                      <span style={{ "--c": "var(--red)" } as React.CSSProperties}>
                        <i />
                        Quá hạn <b>{t.overdue_count}</b>
                      </span>
                    </div>
                    <div>
                      {members.map((u) => (
                        <div key={u.user_id} className="adn" style={{ display: "flex", padding: "4px 0" }}>
                          <Avatar name={u.full_name} />
                          <span>{u.full_name}</span>
                          <span className="sp" />
                          <RemoveMember user={u} />
                        </div>
                      ))}
                      {members.length === 0 && <Empty>Chưa có thành viên</Empty>}
                    </div>
                    <button type="button" className="adbtn" onClick={() => setDlg({ k: "member", team: t })}>
                      <Icon name="plus" size={16} />
                      Thêm thành viên
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </QueryState>
      )}

      {dlg?.k === "user" && (
        <UserDialog
          user={dlg.user}
          teams={teams.data ?? []}
          defaultTeam={selTeam?.team_id ?? null}
          onClose={() => setDlg(null)}
        />
      )}
      {dlg?.k === "delUser" && <DelUser user={dlg.user} onClose={() => setDlg(null)} />}
      {dlg?.k === "team" && <TeamDialog team={dlg.team} onClose={() => setDlg(null)} />}
      {dlg?.k === "delTeam" && <DelTeam team={dlg.team} onClose={() => setDlg(null)} />}
      {dlg?.k === "member" && <MemberDialog team={dlg.team} users={users.data ?? []} onClose={() => setDlg(null)} />}
    </div>
  )
}

function RemoveMember({ user }: { user: User }) {
  const set = useSetUserTeam()
  const toast = useToast()
  return (
    <IconButton
      icon="close"
      label="Bỏ khỏi đội"
      onClick={() =>
        set.mutate(
          { user_id: user.user_id, team_id: null },
          { onSuccess: () => toast.ok("Đã bỏ khỏi đội"), onError: () => toast.error("Chưa bỏ được khỏi đội") },
        )
      }
    />
  )
}

function UserDialog({
  user,
  teams,
  defaultTeam,
  onClose,
}: {
  user: User | null
  teams: Team[]
  defaultTeam: string | null
  onClose: () => void
}) {
  const toast = useToast()
  const create = useCreateUser()
  const update = useUpdateUser()
  const [f, setF] = useState({
    full_name: user?.full_name ?? "",
    email: user?.email ?? "",
    password: "",
    role: (user?.role ?? "field") as Role,
    team_id: user ? user.team_id : defaultTeam,
  })
  const save = async () => {
    if (!f.full_name.trim() || !f.email.trim()) return toast.error("Nhập tên và email")
    if (!user && !f.password) return toast.error("Nhập mật khẩu")
    const input = {
      full_name: f.full_name.trim(),
      email: f.email.trim(),
      role: f.role,
      team_id: f.role === "field" ? f.team_id : null,
      ...(f.password ? { password: f.password } : {}),
    }
    try {
      if (user) await update.mutateAsync({ id: user.user_id, input })
      else await create.mutateAsync(input)
      toast.ok(user ? "Đã lưu người dùng" : "Đã thêm người dùng")
      onClose()
    } catch (e) {
      toast.error(e instanceof HttpError && e.code === "email_taken" ? "Email đã có" : "Chưa lưu được người dùng")
    }
  }
  return (
    <Modal
      title={user ? "Sửa người dùng" : "Thêm người dùng"}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose}>
            Huỷ
          </button>
          <button type="button" className="pri" disabled={create.isPending || update.isPending} onClick={save}>
            {user ? "Lưu" : "Thêm"}
          </button>
        </>
      }
    >
      <div className="dlgf">
        <Field label="Tên">
          <input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
        </Field>
        <Field label="Email">
          <input value={f.email} autoCapitalize="none" onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label="Mật khẩu">
          <input
            type="password"
            autoComplete="new-password"
            value={f.password}
            onChange={(e) => setF({ ...f, password: e.target.value })}
          />
        </Field>
        <Field label="Vai trò">
          <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
            {(["operator", "field"] as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE[r]}
              </option>
            ))}
          </select>
        </Field>
        {f.role === "field" && (
          <Field label="Đội">
            <select value={f.team_id ?? ""} onChange={(e) => setF({ ...f, team_id: e.target.value || null })}>
              <option value="">Không</option>
              {teams.map((t) => (
                <option key={t.team_id} value={t.team_id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
    </Modal>
  )
}

function DelUser({ user, onClose }: { user: User; onClose: () => void }) {
  const del = useDeleteUser()
  const toast = useToast()
  return (
    <Confirm
      title="Xoá người dùng"
      message={
        <>
          Xoá <b>{user.full_name}</b>?
        </>
      }
      okLabel="Xoá"
      danger
      busy={del.isPending}
      onClose={onClose}
      onOk={() =>
        del.mutate(user.user_id, {
          onSuccess: () => {
            toast.ok("Đã xoá người dùng")
            onClose()
          },
          onError: () => toast.error("Chưa xoá được người dùng"),
        })
      }
    />
  )
}

function TeamDialog({ team, onClose }: { team: Team | null; onClose: () => void }) {
  const [name, setName] = useState(team?.name ?? "")
  const create = useCreateTeam()
  const rename = useRenameTeam()
  const toast = useToast()
  const save = async () => {
    if (!name.trim()) return toast.error("Nhập tên đội")
    try {
      if (team) await rename.mutateAsync({ id: team.team_id, name: name.trim() })
      else await create.mutateAsync(name.trim())
      toast.ok(team ? "Đã đổi tên đội" : "Đã tạo đội")
      onClose()
    } catch (e) {
      toast.error(e instanceof HttpError && e.code === "team_name_taken" ? "Tên đội đã có" : "Chưa lưu được đội")
    }
  }
  return (
    <Modal
      title={team ? "Đổi tên đội" : "Tạo đội"}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose}>
            Huỷ
          </button>
          <button type="button" className="pri" disabled={create.isPending || rename.isPending} onClick={save}>
            {team ? "Lưu" : "Tạo"}
          </button>
        </>
      }
    >
      <div className="dlgf">
        <Field label="Tên đội">
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

function DelTeam({ team, onClose }: { team: Team; onClose: () => void }) {
  const del = useDeleteTeam()
  const toast = useToast()
  return (
    <Confirm
      title="Xoá đội"
      message={
        <>
          Xoá <b>{team.name}</b>?
        </>
      }
      okLabel="Xoá"
      danger
      busy={del.isPending}
      onClose={onClose}
      onOk={() =>
        del.mutate(team.team_id, {
          onSuccess: () => {
            toast.ok("Đã xoá đội")
            onClose()
          },
          onError: (e) => {
            toast.error(
              e instanceof HttpError && e.code === "team_has_open_tasks"
                ? "Đội còn việc đang làm, chưa xoá được"
                : "Chưa xoá được đội",
            )
            onClose()
          },
        })
      }
    />
  )
}

function MemberDialog({ team, users, onClose }: { team: Team; users: User[]; onClose: () => void }) {
  const [id, setId] = useState("")
  const set = useSetUserTeam()
  const toast = useToast()
  const free = users.filter((u) => u.role === "field" && u.team_id !== team.team_id)
  return (
    <Modal
      title={`Thêm thành viên vào ${team.name}`}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose}>
            Huỷ
          </button>
          <button
            type="button"
            className="pri"
            disabled={!id || set.isPending}
            onClick={() =>
              set.mutate(
                { user_id: id, team_id: team.team_id },
                {
                  onSuccess: () => {
                    toast.ok("Đã thêm thành viên")
                    onClose()
                  },
                  onError: () => toast.error("Chưa thêm được thành viên"),
                },
              )
            }
          >
            Thêm
          </button>
        </>
      }
    >
      <div className="dlgf">
        <Field label="Người dùng">
          <select value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">Chọn người dùng</option>
            {free.map((u) => (
              <option key={u.user_id} value={u.user_id}>
                {u.full_name}
                {u.team_name ? ` (${u.team_name})` : ""}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </Modal>
  )
}
