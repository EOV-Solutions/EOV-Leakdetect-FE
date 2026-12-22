/** Thao tác của điều hành viên trên một cảnh báo: giao, ưu tiên, kết luận, đóng. */

import { useState } from "react"
import { errorMessage, HttpError } from "@/api/client"
import { useAssignAlert, useCloseAlert, useSaveConclusion, useSetPriority, useTeams } from "@/api/queries"
import type { AlertDetail, CloseReason, ConclusionCode, Priority } from "@/api/types"
import { DateInput } from "@/components/DateTimeInput"
import { Confirm } from "@/components/Modal"
import { useToast } from "@/components/Toast"
import { Card, Field, QueryState, Seg } from "@/components/ui"
import { CLOSE_REASON, CONCLUSION, PRIORITY } from "@/core/labels"
import { BAD_DATE, hasBadDate } from "./badDate"

function useFail() {
  const toast = useToast()
  return (e: unknown, fallback: string) => toast.error(errorMessage(e, fallback))
}

const plusDays = (n: number) => new Date(Date.now() + n * 86400e3 + 7 * 3600e3).toISOString().slice(0, 10)

export function AssignCard({ a }: { a: AlertDetail }) {
  const teams = useTeams()
  const assign = useAssignAlert()
  const toast = useToast()
  const fail = useFail()
  const again = a.state !== "unassigned"
  const [team, setTeam] = useState(a.team_id ?? "")
  const [due, setDue] = useState(a.due_date && a.due_date >= plusDays(0) ? a.due_date : plusDays(3))
  // Đội đang làm mà giữ nguyên đội: chỉ đổi hạn.
  const extend = a.state === "assigned" && team === a.team_id
  const label = extend ? "Đổi hạn" : again ? "Giao lại" : "Giao"
  const send = (e: React.MouseEvent<HTMLElement>) => {
    if (hasBadDate(e)) return toast.error(BAD_DATE)
    if (!team) return toast.error("Chưa chọn đội nhận xử lý")
    if (!due) return toast.error("Chưa chọn hạn xử lý")
    assign.mutate(
      { id: a.alert_id, input: { team_id: team, due_date: due, updated_at: a.updated_at } },
      {
        onSuccess: () =>
          toast.ok(
            extend
              ? "Đã đổi hạn"
              : `${again ? "Đã giao lại" : "Đã giao"} ${teams.data?.find((t) => t.team_id === team)?.name ?? ""}`,
          ),
        onError: (e) => fail(e, extend ? "Chưa đổi được hạn" : "Chưa giao được"),
      },
    )
  }
  return (
    <Card title={again ? "Giao lại" : "Giao xử lý"}>
      <QueryState q={teams}>
        {(list) => (
          <div className="stk">
            <Field label="Đội nhận xử lý">
              <select value={team} onChange={(e) => setTeam(e.target.value)}>
                <option value="">Chọn đội</option>
                {list.map((t) => (
                  <option key={t.team_id} value={t.team_id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Hạn xử lý">
              <DateInput required min={plusDays(0)} value={due} onChange={setDue} />
            </Field>
            <button type="button" className="pri" disabled={assign.isPending} onClick={send}>
              {label}
            </button>
          </div>
        )}
      </QueryState>
    </Card>
  )
}

export function PriorityCard({ a }: { a: AlertDetail }) {
  const set = useSetPriority()
  const toast = useToast()
  const fail = useFail()
  return (
    <Card title="Ưu tiên">
      <Seg<Priority>
        value={a.priority}
        onChange={(p) =>
          set.mutate(
            { id: a.alert_id, input: { priority: p, updated_at: a.updated_at } },
            {
              onSuccess: () => toast.ok(`Ưu tiên ${PRIORITY[p].label.toLowerCase()}`),
              onError: (e) => fail(e, "Chưa đổi được ưu tiên"),
            },
          )
        }
        items={(Object.keys(PRIORITY) as Priority[]).map((p) => [p, PRIORITY[p].label])}
      />
    </Card>
  )
}

export function ConclusionCard({ a }: { a: AlertDetail }) {
  const save = useSaveConclusion()
  const toast = useToast()
  const fail = useFail()
  const [code, setCode] = useState<ConclusionCode>(a.conclusion?.code ?? "confirmed_leak")
  const [note, setNote] = useState(a.conclusion?.note ?? "")
  return (
    <Card title="Kết luận">
      <div className="stk">
        <Field label="Kết luận">
          <select value={code} onChange={(e) => setCode(e.target.value as ConclusionCode)}>
            {(Object.keys(CONCLUSION) as ConclusionCode[]).map((k) => (
              <option key={k} value={k}>
                {CONCLUSION[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Ghi chú">
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <button
          type="button"
          className="pri"
          disabled={save.isPending}
          onClick={() =>
            save.mutate(
              { id: a.alert_id, input: { code, note, updated_at: a.updated_at } },
              { onSuccess: () => toast.ok("Đã lưu kết luận"), onError: (e) => fail(e, "Chưa lưu được kết luận") },
            )
          }
        >
          Lưu kết luận
        </button>
      </div>
    </Card>
  )
}

export function CloseCard({ a, onCancel }: { a: AlertDetail; onCancel: () => void }) {
  const close = useCloseAlert()
  const toast = useToast()
  const fail = useFail()
  const [reason, setReason] = useState<CloseReason | "">(a.flags.includes("close_suggested") ? "REPAIRED" : "")
  const [note, setNote] = useState("")
  const [ask, setAsk] = useState(false)
  const send = (confirm_ai_open: boolean) => {
    if (!reason) return toast.error("Chưa chọn lý do đóng")
    close.mutate(
      { id: a.alert_id, input: { reason, note, confirm_ai_open, updated_at: a.updated_at } },
      {
        onSuccess: () => {
          setAsk(false)
          toast.ok("Đã đóng cảnh báo")
        },
        onError: (e) => {
          if (e instanceof HttpError && e.code === "ai_still_open") setAsk(true)
          else {
            setAsk(false)
            fail(e, "Chưa đóng được cảnh báo")
          }
        },
      },
    )
  }
  return (
    <Card title="Đóng cảnh báo">
      <div className="stk">
        <Field label="Lý do đóng">
          <select value={reason} onChange={(e) => setReason(e.target.value as CloseReason)}>
            <option value="">Chọn lý do</option>
            {(Object.keys(CLOSE_REASON) as CloseReason[]).map((k) => (
              <option key={k} value={k}>
                {CLOSE_REASON[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Ghi chú">
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="row">
          <span className="sp" />
          <button type="button" onClick={onCancel}>
            Huỷ
          </button>
          <button type="button" className="pri" disabled={close.isPending} onClick={() => send(false)}>
            Đóng cảnh báo
          </button>
        </div>
      </div>
      {ask && (
        <Confirm
          title="Đóng cảnh báo"
          message="Vẫn còn lần nghi rò rỉ đang diễn ra."
          okLabel="Vẫn đóng"
          busy={close.isPending}
          onOk={() => send(true)}
          onClose={() => setAsk(false)}
        />
      )}
    </Card>
  )
}
