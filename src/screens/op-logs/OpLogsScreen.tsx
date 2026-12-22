import { useNavigate, useSearch } from "@tanstack/react-router"
import { type CSSProperties, useState } from "react"
import { errorMessage } from "@/api/client"
import { useCancelOpLog, useCreateOpLog, useDmas, useMeters, useOpLogs, useUpdateOpLog } from "@/api/queries"
import type { OpLog, OpLogInput, OpType } from "@/api/types"
import { DateTimeInput } from "@/components/DateTimeInput"
import { Icon, IconButton } from "@/components/Icon"
import { Modal } from "@/components/Modal"
import { Tag } from "@/components/Tag"
import { useToast } from "@/components/Toast"
import { Card, Empty, Field, Kpis, QueryState } from "@/components/ui"
import { fDateTime, fDuration, fromLocalInput, toLocalInput } from "@/core/format"
import { OP_TYPE } from "@/core/labels"
import { BAD_DATE, hasBadDate } from "@/screens/alerts/badDate"

const TYPES = Object.keys(OP_TYPE) as OpType[]

type Draft = {
  id: string | null
  version: number
  op_type: OpType
  start: string
  end: string
  dma_ids: string[]
  meter_codes: string[]
  note: string
}

const emptyDraft = (): Draft => ({
  id: null,
  version: 0,
  op_type: "flushing",
  start: toLocalInput(new Date().toISOString()),
  end: "",
  dma_ids: [],
  meter_codes: [],
  note: "",
})

export function OpLogsScreen() {
  const search = useSearch({ from: "/_app/op-logs" })
  const navigate = useNavigate()
  const q = useOpLogs({ include_cancelled: true })
  const dmas = useDmas()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [cancelling, setCancelling] = useState<OpLog | null>(null)

  const setSearch = (patch: Partial<typeof search>) =>
    navigate({ to: "/op-logs", search: { ...search, ...patch }, replace: true })

  return (
    <div className="opwrap">
      <QueryState q={q}>
        {(all) => {
          const live = all.filter((o) => !o.cancelled)
          const now = Date.now()
          const running = (o: OpLog) => new Date(o.start_at).getTime() <= now && now <= new Date(o.end_at).getTime()
          const dmaNames = new Map<string, string>()
          for (const o of live) for (const d of o.dmas) dmaNames.set(d.dma_id, d.name)
          const list = all
            .filter((o) => (search.cancelled ? true : !o.cancelled))
            .filter((o) => !search.type || o.op_type === search.type)
            .filter((o) => !search.dma || o.dmas.some((d) => d.dma_id === search.dma))
          const cancelledCount = all.length - live.length
          return (
            <>
              <div className="card ophead">
                <Kpis
                  items={[
                    {
                      label: "Đang diễn ra",
                      value: live.filter(running).length,
                      color: live.some(running) ? "var(--ok)" : undefined,
                    },
                    {
                      label: "7 ngày qua",
                      value: live.filter((o) => now - new Date(o.start_at).getTime() < 7 * 864e5).length,
                    },
                    { label: "Tổng", value: live.length },
                    { label: "DMA có nhật ký", value: dmaNames.size },
                  ]}
                />
                <div className="row opfl">
                  <div className="chipsx">
                    <button
                      type="button"
                      className={`cx${!search.type ? " on" : ""}`}
                      onClick={() => setSearch({ type: undefined })}
                    >
                      Tất cả<b>{live.length}</b>
                    </button>
                    {TYPES.filter((k) => live.some((o) => o.op_type === k)).map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={`cx${search.type === k ? " on" : ""}`}
                        style={{ "--c": OP_TYPE[k].color } as CSSProperties}
                        onClick={() => setSearch({ type: k })}
                      >
                        <i />
                        {OP_TYPE[k].label}
                        <b>{live.filter((o) => o.op_type === k).length}</b>
                      </button>
                    ))}
                    {cancelledCount > 0 && (
                      <button
                        type="button"
                        className={`cx${search.cancelled ? " on" : ""}`}
                        onClick={() => setSearch({ cancelled: search.cancelled ? undefined : true })}
                      >
                        Đã huỷ<b>{cancelledCount}</b>
                      </button>
                    )}
                  </div>
                  <span className="sp" />
                  <button type="button" className="pri adbtn" onClick={() => setDraft(emptyDraft())}>
                    <Icon name="plus" size={16} />
                    Thêm nhật ký
                  </button>
                  <select
                    aria-label="DMA"
                    value={search.dma ?? ""}
                    onChange={(e) => setSearch({ dma: e.target.value || undefined })}
                  >
                    <option value="">Tất cả DMA</option>
                    {[...dmaNames]
                      .sort((a, b) => a[1].localeCompare(b[1], "vi"))
                      .map(([id, n]) => (
                        <option key={id} value={id}>
                          {n}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              {draft && (
                <QueryState q={dmas}>
                  {(ds) => <OpForm key={draft.id} draft={draft} setDraft={setDraft} dmaList={ds} />}
                </QueryState>
              )}
              <Card>
                {list.length === 0 ? (
                  <Empty>Không có nhật ký</Empty>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table className="optb">
                      <thead>
                        <tr>
                          <th>Loại</th>
                          <th>Bắt đầu</th>
                          <th>Kết thúc</th>
                          <th>Thời lượng</th>
                          <th>DMA</th>
                          <th>Đồng hồ tổng</th>
                          <th>Ghi chú</th>
                          <th>Người ghi</th>
                          <th />
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((o) => (
                          <tr key={o.op_log_id} style={o.cancelled ? { opacity: 0.6 } : undefined}>
                            <td>
                              <span className="opty" style={{ "--c": OP_TYPE[o.op_type].color } as CSSProperties}>
                                <i />
                                {OP_TYPE[o.op_type].label}
                              </span>
                            </td>
                            <td className="nw">{fDateTime(o.start_at)}</td>
                            <td className="nw">{fDateTime(o.end_at)}</td>
                            <td className="nw">{fDuration(o.start_at, o.end_at)}</td>
                            <td>
                              {o.dmas.map((d) => (
                                <span className="pk" key={d.dma_id}>
                                  {d.name}
                                </span>
                              ))}
                            </td>
                            <td>
                              {o.meter_codes.length
                                ? o.meter_codes.map((c) => (
                                    <span className="pk pm" key={c}>
                                      {c}
                                    </span>
                                  ))
                                : "--"}
                            </td>
                            <td>{o.note || "--"}</td>
                            <td className="nw">{o.recorded_by}</td>
                            <td className="nw">
                              {o.cancelled ? (
                                <Tag color="var(--gap)" title={o.cancel_reason ?? undefined}>
                                  Đã huỷ{o.cancel_reason ? `: ${o.cancel_reason}` : ""}
                                </Tag>
                              ) : (
                                running(o) && <Tag color="var(--ok)">Đang diễn ra</Tag>
                              )}
                              {o.overlap_alerts.map((a) => (
                                <button
                                  key={a.alert_id}
                                  type="button"
                                  className="tag t-leak"
                                  onClick={() => navigate({ to: "/alerts", search: { id: a.alert_id } })}
                                >
                                  Trùng {a.alert_no}
                                </button>
                              ))}
                            </td>
                            <td className="adact">
                              {!o.cancelled && !o.locked && (
                                <span className="adbt">
                                  <IconButton
                                    icon="edit"
                                    label="Sửa"
                                    onClick={() =>
                                      setDraft({
                                        id: o.op_log_id,
                                        version: o.version,
                                        op_type: o.op_type,
                                        start: toLocalInput(o.start_at),
                                        end: toLocalInput(o.end_at),
                                        dma_ids: o.dmas.map((d) => d.dma_id),
                                        meter_codes: o.meter_codes,
                                        note: o.note,
                                      })
                                    }
                                  />
                                  <IconButton
                                    icon="close"
                                    label="Huỷ nhật ký"
                                    className="idel"
                                    onClick={() => setCancelling(o)}
                                  />
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )
        }}
      </QueryState>
      {cancelling && <CancelDialog log={cancelling} onClose={() => setCancelling(null)} />}
    </div>
  )
}

function OpForm({
  draft,
  setDraft,
  dmaList,
}: {
  draft: Draft
  setDraft: (d: Draft | null) => void
  dmaList: { dma_id: string; name: string }[]
}) {
  const toast = useToast()
  const create = useCreateOpLog()
  const update = useUpdateOpLog()
  const meters = useMeters()
  const set = (p: Partial<Draft>) => setDraft({ ...draft, ...p })
  const chosen = dmaList.filter((d) => draft.dma_ids.includes(d.dma_id))
  const left = dmaList
    .filter((d) => !draft.dma_ids.includes(d.dma_id))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"))
  const mm = (meters.data ?? []).filter((m) => m.links.some((l) => draft.dma_ids.includes(l.dma_id)))
  const busy = create.isPending || update.isPending

  const save = async (e: React.MouseEvent<HTMLElement>) => {
    if (hasBadDate(e)) return toast.error(BAD_DATE)
    if (!draft.start || !draft.end) return toast.error("Nhập giờ bắt đầu và giờ kết thúc")
    if (draft.end <= draft.start) return toast.error("Giờ kết thúc phải sau giờ bắt đầu")
    if (!draft.dma_ids.length) return toast.error("Chọn ít nhất một DMA")
    const input: OpLogInput = {
      op_type: draft.op_type,
      start_at: fromLocalInput(draft.start),
      end_at: fromLocalInput(draft.end),
      dma_ids: draft.dma_ids,
      meter_codes: draft.meter_codes.filter((c) => mm.some((m) => m.meter_code === c)),
      note: draft.note.trim(),
    }
    try {
      if (draft.id) await update.mutateAsync({ id: draft.id, input: { ...input, version: draft.version } })
      else await create.mutateAsync(input)
      toast.ok(draft.id ? "Đã lưu nhật ký" : "Đã thêm nhật ký")
      setDraft(null)
    } catch (e) {
      toast.error(errorMessage(e, "Chưa lưu được nhật ký"))
    }
  }

  return (
    <div className="card opform">
      <h3>
        {draft.id ? "Sửa nhật ký" : "Thêm nhật ký"}
        <span className="sp" />
        <IconButton icon="close" label="Đóng" onClick={() => setDraft(null)} />
      </h3>
      <div className="opg">
        <Field label="Loại thao tác">
          <select value={draft.op_type} onChange={(e) => set({ op_type: e.target.value as OpType })}>
            {TYPES.map((k) => (
              <option key={k} value={k}>
                {OP_TYPE[k].label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Bắt đầu">
          <DateTimeInput required value={draft.start} onChange={(start) => set({ start })} />
        </Field>
        <Field label="Kết thúc">
          <DateTimeInput required value={draft.end} onChange={(end) => set({ end })} />
        </Field>
      </div>
      <Field label="DMA">
        <div className="pick">
          {chosen.map((d) => (
            <span className="pk" key={d.dma_id}>
              {d.name}
              <button
                type="button"
                aria-label="Bỏ"
                onClick={() => set({ dma_ids: draft.dma_ids.filter((x) => x !== d.dma_id) })}
              >
                ✕
              </button>
            </span>
          ))}
          <select
            value=""
            aria-label="Thêm DMA"
            onChange={(e) => e.target.value && set({ dma_ids: [...draft.dma_ids, e.target.value] })}
          >
            <option value="">Thêm DMA</option>
            {left.map((d) => (
              <option key={d.dma_id} value={d.dma_id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </Field>
      {meters.isError && (
        <Field label="Đồng hồ tổng">
          <div className="empty">Không tải được dữ liệu</div>
        </Field>
      )}
      {mm.length > 0 && (
        <Field label="Đồng hồ tổng">
          <div className="pick">
            {mm.map((m) => {
              const on = draft.meter_codes.includes(m.meter_code)
              return (
                <button
                  key={m.meter_code}
                  type="button"
                  className={`pk tg${on ? " on" : ""}`}
                  onClick={() =>
                    set({
                      meter_codes: on
                        ? draft.meter_codes.filter((c) => c !== m.meter_code)
                        : [...draft.meter_codes, m.meter_code],
                    })
                  }
                >
                  {m.name}
                </button>
              )
            })}
          </div>
        </Field>
      )}
      <Field label="Ghi chú">
        <input value={draft.note} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      <div className="row">
        <span className="sp" />
        <button type="button" onClick={() => setDraft(null)}>
          Huỷ
        </button>
        <button type="button" className="pri" disabled={busy} onClick={save}>
          Lưu
        </button>
      </div>
    </div>
  )
}

function CancelDialog({ log, onClose }: { log: OpLog; onClose: () => void }) {
  const [reason, setReason] = useState("")
  const cancel = useCancelOpLog()
  const toast = useToast()
  const ok = async () => {
    if (!reason.trim()) return toast.error("Nhập lý do huỷ")
    try {
      await cancel.mutateAsync({ id: log.op_log_id, reason: reason.trim() })
      toast.ok("Đã huỷ nhật ký")
      onClose()
    } catch (e) {
      toast.error(errorMessage(e, "Chưa huỷ được nhật ký"))
    }
  }
  return (
    <Modal
      title="Huỷ nhật ký"
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose}>
            Đóng
          </button>
          <button type="button" className="dng" disabled={cancel.isPending} onClick={ok}>
            Huỷ nhật ký
          </button>
        </>
      }
    >
      <div className="dlgf">
        <Field label="Lý do">
          <input value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
