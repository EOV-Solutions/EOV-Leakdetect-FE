/** Form gửi hoặc sửa kết quả hiện trường (trong khung điện thoại). */

import { useNavigate } from "@tanstack/react-router"
import { useEffect, useMemo, useRef, useState } from "react"
import { errorMessage } from "@/api/client"
import { useSubmitFieldReport, useUpdateFieldReport } from "@/api/queries"
import { newClientRef } from "@/api/tasks"
import type { FieldReportInput, FieldResult, Task } from "@/api/types"
import { DateTimeInput } from "@/components/DateTimeInput"
import { Icon } from "@/components/Icon"
import { useToast } from "@/components/Toast"
import { Field } from "@/components/ui"
import { fromLocalInput, toLocalInput } from "@/core/format"
import { FIELD_CAUSE, FIELD_ITEM, FIELD_RESULT, MATERIALS } from "@/core/labels"
import { BAD_DATE, hasBadDate } from "@/screens/alerts/badDate"

export function TaskForm({ task }: { task: Task }) {
  const navigate = useNavigate()
  const toast = useToast()
  const submit = useSubmitFieldReport()
  const update = useUpdateFieldReport()
  const a = task.alert
  const old = task.active ? null : task.my_report
  const [result, setResult] = useState<FieldResult>(old?.result ?? "fixed")
  const [item, setItem] = useState(old?.item_code ?? "ONHANH")
  const [cause, setCause] = useState(old?.cause_code ?? "")
  const [dia, setDia] = useState(old?.diameter_mm?.toString() ?? "")
  const [mat, setMat] = useState(old?.material ?? "HDPE")
  const [loss, setLoss] = useState(old?.loss_lpm?.toString() ?? "")
  const [start, setStart] = useState(toLocalInput(old?.started_at))
  const [end, setEnd] = useState(toLocalInput(old?.ended_at))
  const [note, setNote] = useState(old?.note ?? "")
  const [removed, setRemoved] = useState<string[]>([])
  const kept = (old?.photos ?? []).map((p) => p.url).filter((u) => !removed.includes(u))
  const [files, setFiles] = useState<File[]>([])
  // Gửi lại y nguyên thì giữ mã cũ (BE trả bản đã nhận); đổi nội dung thì là lần gửi khác.
  const sent = useRef<{ key: string; files: File[]; ref: string } | null>(null)
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])
  useEffect(
    () => () => {
      for (const u of urls) URL.revokeObjectURL(u)
    },
    [urls],
  )
  const leak = result !== "no_leak"
  const back = () => navigate({ to: "/my-tasks", search: { id: a.alert_id } })

  const send = (e: React.MouseEvent<HTMLElement>) => {
    if (hasBadDate(e)) return toast.error(BAD_DATE)
    if (leak && !cause) return toast.error("Chưa chọn nguyên nhân")
    const input: FieldReportInput = {
      result,
      item_code: leak ? item : null,
      cause_code: leak ? cause : null,
      diameter_mm: leak && dia ? Number(dia) : null,
      material: leak ? mat : null,
      loss_lpm: leak && loss ? Number(loss) : null,
      started_at: start ? fromLocalInput(start) : null,
      ended_at: end ? fromLocalInput(end) : null,
      note,
      photos: files,
    }
    const opt = {
      onSuccess: () => {
        toast.ok("Đã gửi kết quả")
        back()
      },
      onError: (e: unknown) => toast.error(errorMessage(e, "Chưa gửi được kết quả")),
    }
    if (old) {
      update.mutate({ report_id: old.report_id, input: { ...input, remove_photo_urls: removed } }, opt)
      return
    }
    const key = JSON.stringify(input)
    if (sent.current?.key !== key || sent.current.files !== files) sent.current = { key, files, ref: newClientRef() }
    submit.mutate({ alert_id: a.alert_id, input: { ...input, client_ref: sent.current.ref } }, opt)
  }

  return (
    <div className="phb">
      <div className="phtop">
        <button type="button" className="ibtn" aria-label="Quay lại" onClick={back}>
          <Icon name="back" size={22} />
        </button>
        <b>{old ? "Sửa kết quả" : "Gửi kết quả"}</b>
        <span className="sp" />
        <small className="mute">{a.alert_no}</small>
      </div>
      <div className="fbox ff">
        <span className="f">Kết quả</span>
        <div className="fkq">
          {(Object.keys(FIELD_RESULT) as FieldResult[]).map((k) => (
            <button key={k} type="button" className={result === k ? "on" : ""} onClick={() => setResult(k)}>
              {FIELD_RESULT[k]}
            </button>
          ))}
        </div>
        {leak && (
          <>
            <Field label="Hạng mục">
              <select value={item} onChange={(e) => setItem(e.target.value)}>
                {Object.entries(FIELD_ITEM).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Nguyên nhân">
              <select value={cause} onChange={(e) => setCause(e.target.value)}>
                <option value="">Chọn nguyên nhân</option>
                {Object.entries(FIELD_CAUSE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <div className="f2">
              <Field label="Đường kính (mm)">
                <input type="number" inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value)} />
              </Field>
              <Field label="Vật liệu">
                <select value={mat} onChange={(e) => setMat(e.target.value)}>
                  {MATERIALS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Lượng nước thất thoát (l/phút)">
              <input type="number" inputMode="decimal" value={loss} onChange={(e) => setLoss(e.target.value)} />
            </Field>
          </>
        )}
        <div className="f2">
          <Field label="Bắt đầu">
            <DateTimeInput value={start} onChange={setStart} />
          </Field>
          <Field label="Kết thúc">
            <DateTimeInput value={end} onChange={setEnd} />
          </Field>
        </div>
        <Field label="Ghi chú">
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="fph">
          {kept.map((u) => (
            <span key={u} className="pth" style={{ backgroundImage: `url('${u}')` }}>
              <button type="button" className="ibtn" aria-label="Xoá ảnh" onClick={() => setRemoved([...removed, u])}>
                ✕
              </button>
            </span>
          ))}
          {urls.map((u, i) => (
            <span key={u} className="pth" style={{ backgroundImage: `url('${u}')` }}>
              <button
                type="button"
                className="ibtn"
                aria-label="Xoá ảnh"
                onClick={() => setFiles(files.filter((_, j) => j !== i))}
              >
                ✕
              </button>
            </span>
          ))}
          <label className="fcam">
            <Icon name="cam" size={26} />
            <span>Chụp ảnh</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) setFiles([...files, f])
                e.target.value = ""
              }}
            />
          </label>
        </div>
      </div>
      <div className="fact">
        <button type="button" className="pri fbig" disabled={submit.isPending || update.isPending} onClick={send}>
          Gửi kết quả
        </button>
      </div>
    </div>
  )
}
