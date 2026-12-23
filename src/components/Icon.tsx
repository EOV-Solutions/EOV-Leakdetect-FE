/**
 * Biểu tượng nét, lấy từ demo 17/12 (SC, IC, FI, IKE…). Nhãn tiếng Việt đặt ở aria-label/title của nút, không ở đây.
 *
 *   <Icon name="map" />            <IconButton icon="close" label="Đóng" onClick={…} />
 */

import type { ButtonHTMLAttributes } from "react"

/** Hình: chuỗi = path d; c = hình tròn [cx, cy, r]; r = chữ nhật [x, y, w, h, rx]. */
type Shape = string | { c: [number, number, number] } | { r: [number, number, number, number, number] }
type Def = { vb: 20 | 24; s: Shape[] }

const ICONS = {
  /* menu (viewBox 20) */
  overview: { vb: 20, s: ["M3 3h6v6H3z M11 3h6v4h-6z M11 9h6v8h-6z M3 11h6v6H3z"] },
  map: { vb: 20, s: ["M3 5l5-2 4 2 5-2v12l-5 2-4-2-5 2z M8 3v12 M12 5v12"] },
  alert: { vb: 20, s: ["M10 2l8 14H2z M10 8v3 M10 13.5v.5"] },
  jobs: { vb: 20, s: ["M4 4h12v13H4z M7 8l1.5 1.5L11 7 M7 13h6"] },
  opLog: { vb: 20, s: ["M4 3h12v14H4z M7 7h6 M7 10h6 M7 13h4"] },
  admin: { vb: 20, s: ["M3 5h7 M14 5h3 M12 3v4 M3 10h2 M9 10h8 M7 8v4 M3 15h9 M16 15h1 M14 13v4"] },
  /* thao tác (viewBox 20) */
  search: { vb: 20, s: [{ c: [9, 9, 6] }, "M14 14l4 4"] },
  bell: { vb: 20, s: ["M5 14V9a5 5 0 0 1 10 0v5l1.5 2h-13z M8 18h4"] },
  chevLeft: { vb: 20, s: ["M12 4l-6 6 6 6"] },
  maximize: { vb: 20, s: ["M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5"] },
  minimize: { vb: 20, s: ["M8 3v5H3M12 3v5h5M12 17v-5h5M8 17v-5H3"] },
  download: { vb: 20, s: ["M10 3v10M6 9l4 4 4-4M4 17h12"] },
  chevsLeft: { vb: 20, s: ["M10 5l-5 5 5 5M15.5 5l-5 5 5 5"] },
  chevRight: { vb: 20, s: ["M8 4l6 6-6 6"] },
  close: { vb: 20, s: ["M5 5l10 10M15 5L5 15"] },
  edit: { vb: 20, s: ["M13.5 3.5l3 3L7 16H4v-3z"] },
  trash: { vb: 20, s: ["M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10"] },
  check: { vb: 20, s: ["M4 10.5l4 4 8-9"] },
  plus: { vb: 20, s: ["M10 4v12M4 10h12"] },
  minus: { vb: 20, s: ["M4 10h12"] },
  layers: { vb: 24, s: ["M12 3.5l9 4.7-9 4.7-9-4.7z", "M3.5 12.4l8.5 4.4 8.5-4.4", "M3.5 16.4l8.5 4.4 8.5-4.4"] },
  chevDown: { vb: 20, s: ["M4 8l6 6 6-6"] },
  logout: { vb: 20, s: ["M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M13 7l3 3-3 3M16 10H8"] },
  eye: { vb: 20, s: ["M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z", { c: [10, 10, 2.5] }] },
  eyeOff: {
    vb: 20,
    s: [
      "M3 3l14 14M8.6 5a8 8 0 0 1 1.4-.1c5 0 8 5.1 8 5.1a13 13 0 0 1-2 2.6M5.4 6.2C3.2 7.7 2 10 2 10s3 5.5 8 5.5a7.6 7.6 0 0 0 3.6-.9M8.2 8.3a2.5 2.5 0 0 0 3.5 3.5",
    ],
  },
  /* khối thông tin (viewBox 24) */
  clock: { vb: 24, s: [{ c: [12, 12, 8.5] }, "M12 7.5V12l3 2"] },
  flag: { vb: 24, s: ["M6 21V4", "M6 4h11l-2.5 4L17 12H6"] },
  team: {
    vb: 24,
    s: [
      { c: [9, 8.5, 3] },
      "M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6",
      { c: [17, 9.5, 2.3] },
      "M16 14.6c2.3.1 4 1.5 4.5 4.4",
    ],
  },
  cal: { vb: 24, s: [{ r: [4, 5.5, 16, 14.5, 2.5] }, "M4 10h16M8.5 3.5v4M15.5 3.5v4"] },
  user: { vb: 24, s: [{ c: [12, 8, 3.8] }, "M4.5 20.5c0-4 3.3-6.5 7.5-6.5s7.5 2.5 7.5 6.5"] },
  company: { vb: 24, s: ["M5 20.5V4.5h9v16", "M14 10h5v10.5", "M3 20.5h18", "M8 8.5h3M8 12h3M8 15.5h3"] },
  back: { vb: 24, s: ["M15 5l-7 7 7 7"] },
  cam: { vb: 24, s: ["M4 8h3l2-2.5h6L17 8h3v11H4z", { c: [12, 13, 3.6] }] },
  pin: { vb: 24, s: ["M12 21s-6.5-6.3-6.5-11a6.5 6.5 0 0 1 13 0c0 4.7-6.5 11-6.5 11z", { c: [12, 10, 2.3] }] },
  /* loại nhật ký vận hành (viewBox 24) */
  flushing: {
    vb: 24,
    s: [
      "M12 3.5c3.2 4.2 5.6 7.2 5.6 10.2a5.6 5.6 0 0 1-11.2 0C6.4 10.7 8.8 7.7 12 3.5z",
      "M9.5 14.5a2.6 2.6 0 0 0 2.5 2.4",
    ],
  },
  shutoff: { vb: 24, s: [{ c: [12, 12, 8.5] }, "M6 6l12 12"] },
  valve: { vb: 24, s: ["M3.5 12h17", "M12 12V5.5", "M8.5 5.5h7", { r: [8, 9, 8, 6, 1.5] }] },
  repair: { vb: 24, s: ["M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"] },
  pump_change: { vb: 24, s: [{ c: [12, 12, 7.5] }, "M12 7.5v9M7.5 12h9"] },
  construction: { vb: 24, s: ["M3 20h18", "M5 20l5-14h4l5 14", "M7.5 13h9"] },
  arrow: { vb: 20, s: ["M4 10h12M11.5 5.5L16 10l-4.5 4.5"] },
  gauge: { vb: 24, s: ["M5.6 18.2a8.5 8.5 0 1 1 12.8 0", "M12 14l3.6-4.6", { c: [12, 14, 1.2] }] },
  other: { vb: 24, s: [{ c: [6.5, 12, 1.2] }, { c: [12, 12, 1.2] }, { c: [17.5, 12, 1.2] }] },
} satisfies Record<string, Def>

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 18, strokeWidth = 1.8 }: { name: IconName; size?: number; strokeWidth?: number }) {
  const d: Def = ICONS[name]
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${d.vb} ${d.vb}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {d.s.map((s, i) =>
        typeof s === "string" ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: danh sách hình cố định
          <path key={i} d={s} />
        ) : "c" in s ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: danh sách hình cố định
          <circle key={i} cx={s.c[0]} cy={s.c[1]} r={s.c[2]} />
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: danh sách hình cố định
          <rect key={i} x={s.r[0]} y={s.r[1]} width={s.r[2]} height={s.r[3]} rx={s.r[4]} />
        ),
      )}
    </svg>
  )
}

/** Nút chỉ có biểu tượng (lớp .ibtn của demo). Bắt buộc có nhãn. */
export function IconButton({
  icon,
  label,
  size = 18,
  className,
  ...rest
}: { icon: IconName; label: string; size?: number } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`ibtn${className ? ` ${className}` : ""}`}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon name={icon} size={size} />
    </button>
  )
}
