/**
 * Nối các hàm API với TanStack Query. Màn chỉ dùng các hook ở đây (hoặc các hàm trong src/api/*.ts khi cần gọi một lần).
 *
 *   const { data, isPending, error } = useAlerts({ filter: "open" })
 *   const assign = useAssignAlert()
 *   assign.mutate({ id, input }, { onSuccess: () => toast.ok("Đã giao") })
 */

import {
  keepPreviousData,
  type QueryClient,
  type QueryKey,
  queryOptions,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import * as admin from "./admin"
import * as alerts from "./alerts"
import * as auth from "./auth"
import { HttpError } from "./client"
import * as dmas from "./dmas"
import * as map from "./map"
import * as meters from "./meters"
import * as notifications from "./notifications"
import * as opLogs from "./opLogs"
import * as overview from "./overview"
import * as series from "./series"
import * as system from "./system"
import * as tasks from "./tasks"
import type {
  AlertListFilter,
  AssignInput,
  CloseInput,
  ConclusionInput,
  FieldReportCreate,
  FieldReportUpdate,
  IsoTime,
  MeRole,
  OpLogInput,
  OpLogQuery,
  OpLogUpdate,
  PeriodQuery,
  PriorityInput,
  Reading,
  ReadingStats,
  SeriesQuery,
  SysCompanyInput,
  SysUserInput,
  UserInput,
  Uuid,
} from "./types"

/** Khoá truy vấn. Sau khi ghi, làm mới theo tiền tố (ví dụ ["alerts"]). */
export const qk = {
  me: ["me"] as const,
  dmas: ["dmas"] as const,
  dma: (id: Uuid) => ["dmas", id] as const,
  dmaBalance: (id: Uuid, from: IsoTime, to: IsoTime) => ["dma-balance", id, from, to] as const,
  meters: (dma_id?: Uuid) => ["meters", { dma_id }] as const,
  meter: (code: string) => ["meter", code] as const,
  readings: (code: string, from: IsoTime, to: IsoTime) => ["readings", code, from, to] as const,
  readingStats: (code: string, from: IsoTime, to: IsoTime) => ["readings-stats", code, from, to] as const,
  rawReadings: (code: string, from: IsoTime, to: IsoTime, offset: number, limit: number) =>
    ["readings-raw", code, from, to, offset, limit] as const,
  series: (q: SeriesQuery) => ["series", q] as const,
  periods: (q: PeriodQuery) => ["series", "periods", q] as const,
  mapGeo: ["map-geo"] as const,
  alerts: (filter: AlertListFilter, dma_id?: Uuid) => ["alerts", "list", filter, dma_id] as const,
  alert: (id: Uuid) => ["alerts", "detail", id] as const,
  myTasks: ["my-tasks"] as const,
  opLogs: (q: OpLogQuery) => ["op-logs", q] as const,
  users: ["users"] as const,
  teams: ["teams"] as const,
  overview: ["overview"] as const,
  dmaNights: ["network", "nights"] as const,
  dmaDays: ["network", "days"] as const,
  meterPressure: ["network", "pressure"] as const,
  notifications: ["notifications"] as const,
}

/* ---------- đọc ---------- */

export const meQuery = queryOptions({ queryKey: qk.me, queryFn: auth.getMe, staleTime: Number.POSITIVE_INFINITY })

export const useMe = () => useQuery(meQuery)
export const useDmas = () => useQuery({ queryKey: qk.dmas, queryFn: dmas.listDmas })
export const useDma = (id: Uuid | undefined) =>
  useQuery({ queryKey: qk.dma(id ?? ""), queryFn: () => dmas.getDma(id!), enabled: !!id })
/** Đổi khoảng xem: giữ hình cũ tới khi có số mới (nơi dùng đặt key theo vùng). */
export const useDmaBalance = (id: Uuid, from: IsoTime, to: IsoTime) =>
  useQuery({
    queryKey: qk.dmaBalance(id, from, to),
    queryFn: () => dmas.getDmaBalance(id, from, to),
    placeholderData: keepPreviousData,
  })
export const useMeters = (dma_id?: Uuid) =>
  useQuery({ queryKey: qk.meters(dma_id), queryFn: () => meters.listMeters({ dma_id }) })
export const useMeter = (code: string | undefined) =>
  useQuery({ queryKey: qk.meter(code ?? ""), queryFn: () => meters.getMeter(code!), enabled: !!code })
export const useReadings = (code: string | undefined, from: IsoTime, to: IsoTime) =>
  useQuery({
    queryKey: qk.readings(code ?? "", from, to),
    queryFn: () => meters.getReadings(code!, from, to),
    enabled: !!code,
    placeholderData: keepPreviousData,
  })
export const useReadingStats = (code: string | undefined, from: IsoTime, to: IsoTime) =>
  useQuery({
    queryKey: qk.readingStats(code ?? "", from, to),
    queryFn: () => meters.getReadingStats(code!, from, to),
    enabled: !!code,
    placeholderData: keepPreviousData,
  })
/** Số đo và số liệu của nhiều đồng hồ trong cùng khoảng, theo thứ tự `codes`; dùng chung bộ nhớ với khung đồng hồ. */
export const useReadingsOf = (codes: string[], from: IsoTime, to: IsoTime) => {
  const rows = useQueries({
    queries: codes.map((c) => ({
      queryKey: qk.readings(c, from, to),
      queryFn: () => meters.getReadings(c, from, to),
      placeholderData: keepPreviousData<Reading[]>,
    })),
  })
  const stats = useQueries({
    queries: codes.map((c) => ({
      queryKey: qk.readingStats(c, from, to),
      queryFn: () => meters.getReadingStats(c, from, to),
      placeholderData: keepPreviousData<ReadingStats>,
    })),
  })
  const all = [...rows, ...stats]
  return {
    rows: rows.map((q) => q.data ?? []),
    stats: stats.map((q) => q.data),
    isPending: all.some((q) => q.isPending),
    isError: all.some((q) => q.isError),
    isPlaceholderData: all.some((q) => q.isPlaceholderData),
  }
}
export const useRawReadings = (code: string | undefined, from: IsoTime, to: IsoTime, offset: number, limit: number) =>
  useQuery({
    queryKey: qk.rawReadings(code ?? "", from, to, offset, limit),
    queryFn: () => meters.getRawReadings(code!, from, to, offset, limit),
    enabled: !!code,
    placeholderData: keepPreviousData,
  })
/** Chuỗi phân tích; truyền meter_code hoặc dma_id. */
export const useSeries = (q: SeriesQuery | null) =>
  useQuery({
    queryKey: qk.series(q ?? ({} as SeriesQuery)),
    queryFn: () => series.getSeries(q!),
    enabled: !!q,
    // Đổi khoảng xem: giữ hình cũ tới khi có số mới. Đổi vùng, đồng hồ thì không.
    placeholderData: (prev) =>
      prev && q && prev.grain === q.grain && (q.dma_id ? prev.dma_id === q.dma_id : prev.meter_code === q.meter_code)
        ? prev
        : undefined,
  })
/** Đổi ngày: giữ bảng cũ tới khi có số mới (nơi dùng đặt key theo vùng, đồng hồ). */
export const usePeriods = (q: PeriodQuery) =>
  useQuery({ queryKey: qk.periods(q), queryFn: () => series.getPeriods(q), placeholderData: keepPreviousData })
export const useMapGeo = () => useQuery({ queryKey: qk.mapGeo, queryFn: map.getMapGeo })
export const useAlerts = (q: { filter?: AlertListFilter; dma_id?: Uuid } = {}) =>
  useQuery({ queryKey: qk.alerts(q.filter ?? "open", q.dma_id), queryFn: () => alerts.listAlerts(q) })
export const useAlert = (id: Uuid | undefined) =>
  useQuery({ queryKey: qk.alert(id ?? ""), queryFn: () => alerts.getAlert(id!), enabled: !!id })
export const useMyTasks = () => useQuery({ queryKey: qk.myTasks, queryFn: tasks.listMyTasks })
export const useOpLogs = (q: OpLogQuery = {}) =>
  useQuery({ queryKey: qk.opLogs(q), queryFn: () => opLogs.listOpLogs(q) })
export const useUsers = () => useQuery({ queryKey: qk.users, queryFn: admin.listUsers })
export const useTeams = () => useQuery({ queryKey: qk.teams, queryFn: admin.listTeams })
export const useOverview = () => useQuery({ queryKey: qk.overview, queryFn: overview.getOverview })
/** Số đo mới về mỗi 5 phút. */
const EVERY_5_MIN = 5 * 60_000
export const useDmaNights = () =>
  useQuery({ queryKey: qk.dmaNights, queryFn: overview.getDmaNights, refetchInterval: EVERY_5_MIN })
export const useDmaDays = () =>
  useQuery({ queryKey: qk.dmaDays, queryFn: overview.getDmaDays, refetchInterval: EVERY_5_MIN })
export const useMeterPressure = () =>
  useQuery({ queryKey: qk.meterPressure, queryFn: overview.getMeterPressure, refetchInterval: EVERY_5_MIN })
export const useNotifications = () =>
  useQuery({ queryKey: qk.notifications, queryFn: notifications.listNotifications, refetchInterval: 60_000 })

/**
 * Gọi trước một lần, ngay sau đăng nhập, dữ liệu mở đầu của mọi màn thuộc vai này: bấm sang màn là có số ngay.
 * Vào màn thì hook ở trên vẫn gọi ngầm lại (staleTime 0), nên số cũ chỉ hiện tới khi có số mới.
 * Màn mới có truy vấn mở đầu thì thêm vào đây, cùng khoá với hook.
 */
export function prefetchScreens(qc: QueryClient, role: MeRole) {
  const geo = { queryKey: qk.mapGeo, queryFn: map.getMapGeo }
  const allMeters = { queryKey: qk.meters(), queryFn: () => meters.listMeters({}) }
  const list: { queryKey: QueryKey; queryFn: () => Promise<unknown> }[] =
    role === "operator"
      ? [
          { queryKey: qk.overview, queryFn: overview.getOverview },
          geo,
          { queryKey: qk.dmas, queryFn: dmas.listDmas },
          { queryKey: qk.dmaNights, queryFn: overview.getDmaNights },
          { queryKey: qk.dmaDays, queryFn: overview.getDmaDays },
          { queryKey: qk.meterPressure, queryFn: overview.getMeterPressure },
          allMeters,
          { queryKey: qk.alerts("open"), queryFn: () => alerts.listAlerts({ filter: "open" }) },
          { queryKey: qk.alerts("all"), queryFn: () => alerts.listAlerts({ filter: "all" }) },
          { queryKey: qk.opLogs({}), queryFn: () => opLogs.listOpLogs({}) },
          {
            queryKey: qk.opLogs({ include_cancelled: true }),
            queryFn: () => opLogs.listOpLogs({ include_cancelled: true }),
          },
          { queryKey: qk.teams, queryFn: admin.listTeams },
          { queryKey: qk.users, queryFn: admin.listUsers },
        ]
      : role === "field"
        ? [{ queryKey: qk.myTasks, queryFn: tasks.listMyTasks }, geo, allMeters]
        : []
  for (const q of list) qc.prefetchQuery(q)
}

/* ---------- ghi ---------- */

/** Sau khi ghi cảnh báo: làm mới cảnh báo, DMA, việc, tổng quan, thông báo. */
function useAlertWrite<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient()
  const refresh = () => {
    for (const k of [["alerts"], qk.dmas, qk.myTasks, qk.overview, qk.notifications, qk.teams])
      qc.invalidateQueries({ queryKey: k })
  }
  return useMutation({ mutationFn: fn, onSuccess: refresh, onError: (e) => isStale(e) && refresh() })
}

/** Dữ liệu đang xem đã cũ (người khác vừa đổi): tải lại để người dùng thấy bản mới. */
const isStale = (e: unknown) => e instanceof HttpError && [403, 404, 409].includes(e.status)

export const useAssignAlert = () =>
  useAlertWrite((v: { id: Uuid; input: AssignInput }) => alerts.assignAlert(v.id, v.input))
export const useSetPriority = () =>
  useAlertWrite((v: { id: Uuid; input: PriorityInput }) => alerts.setPriority(v.id, v.input))
export const useSaveConclusion = () =>
  useAlertWrite((v: { id: Uuid; input: ConclusionInput }) => alerts.saveConclusion(v.id, v.input))
export const useCloseAlert = () =>
  useAlertWrite((v: { id: Uuid; input: CloseInput }) => alerts.closeAlert(v.id, v.input))
export const useSubmitFieldReport = () =>
  useAlertWrite((v: { alert_id: Uuid; input: FieldReportCreate }) => tasks.submitFieldReport(v.alert_id, v.input))
export const useUpdateFieldReport = () =>
  useAlertWrite((v: { report_id: Uuid; input: FieldReportUpdate }) => tasks.updateFieldReport(v.report_id, v.input))

function useOpLogWrite<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient()
  const refresh = () => {
    for (const k of [["op-logs"], ["alerts"], ["series"]]) qc.invalidateQueries({ queryKey: k })
  }
  return useMutation({ mutationFn: fn, onSuccess: refresh, onError: (e) => isStale(e) && refresh() })
}

export const useCreateOpLog = () => useOpLogWrite((input: OpLogInput) => opLogs.createOpLog(input))
export const useUpdateOpLog = () =>
  useOpLogWrite((v: { id: Uuid; input: OpLogUpdate }) => opLogs.updateOpLog(v.id, v.input))
export const useCancelOpLog = () =>
  useOpLogWrite((v: { id: Uuid; reason: string }) => opLogs.cancelOpLog(v.id, v.reason))

function useAdminWrite<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const k of [qk.users, qk.teams]) qc.invalidateQueries({ queryKey: k })
    },
  })
}

export const useCreateUser = () => useAdminWrite((input: UserInput) => admin.createUser(input))
export const useUpdateUser = () => useAdminWrite((v: { id: Uuid; input: UserInput }) => admin.updateUser(v.id, v.input))
export const useDeleteUser = () => useAdminWrite((id: Uuid) => admin.deleteUser(id))
export const useCreateTeam = () => useAdminWrite((name: string) => admin.createTeam(name))
export const useRenameTeam = () => useAdminWrite((v: { id: Uuid; name: string }) => admin.renameTeam(v.id, v.name))
export const useDeleteTeam = () => useAdminWrite((id: Uuid) => admin.deleteTeam(id))
export const useSetUserTeam = () =>
  useAdminWrite((v: { user_id: Uuid; team_id: Uuid | null }) => admin.setUserTeam(v.user_id, v.team_id))

export function useMarkAllRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: notifications.markAllRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notifications }),
  })
}

/** Trang mở đầu theo vai. */
export const homeOf = (role: MeRole) =>
  role === "field" ? "/my-tasks" : role === "system_admin" ? "/system" : "/overview"

/* ---------- quản trị hệ thống ---------- */

const sysKey = { companies: ["sys", "companies"] as const, users: (id: Uuid) => ["sys", "users", id] as const }

export const useSysCompanies = () => useQuery({ queryKey: sysKey.companies, queryFn: system.listCompanies })
export const useSysUsers = (company_id: Uuid | null) =>
  useQuery({
    queryKey: sysKey.users(company_id ?? ""),
    queryFn: () => system.listUsers(company_id!),
    enabled: !!company_id,
  })

function useSysWrite<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: ["sys"] }) })
}

export const useCreateCompany = () => useSysWrite((input: SysCompanyInput) => system.createCompany(input))
export const useUpdateCompany = () =>
  useSysWrite((v: { id: Uuid; input: Partial<SysCompanyInput> }) => system.updateCompany(v.id, v.input))
export const useCreateSysUser = () =>
  useSysWrite((v: { company_id: Uuid; input: SysUserInput }) => system.createUser(v.company_id, v.input))
export const useUpdateSysUser = () =>
  useSysWrite(
    (v: {
      company_id: Uuid
      user_id: Uuid
      input: { full_name?: string; role?: "operator" | "field"; is_active?: boolean; password?: string }
    }) => system.updateUser(v.company_id, v.user_id, v.input),
  )
