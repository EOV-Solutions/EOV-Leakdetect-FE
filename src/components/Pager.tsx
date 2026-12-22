/** Phân trang dưới bảng: số trang 1 2 3 … và số dòng mỗi trang. page đếm từ 0. */

import { f0 } from "@/core/format"
import { IconButton } from "./Icon"
import { Seg } from "./ui"

/** Các trang cần hiện, tối đa 7 ô; null là chỗ "…". */
function pageSlots(page: number, count: number): (number | null)[] {
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
  if (count <= 7) return run(0, count - 1)
  if (page < 4) return [...run(0, 4), null, count - 1]
  if (page > count - 5) return [0, null, ...run(count - 5, count - 1)]
  return [0, null, page - 1, page, page + 1, null, count - 1]
}

export function Pager({
  page,
  size,
  sizes,
  total,
  onPage,
  onSize,
}: {
  page: number
  size: number
  sizes: number[]
  total: number
  onPage: (page: number) => void
  onSize: (size: number) => void
}) {
  const count = Math.max(1, Math.ceil(total / size))
  return (
    <div className="pager">
      <span className="psize">
        Số dòng
        <Seg value={String(size)} onChange={(v) => onSize(Number(v))} items={sizes.map((s) => [String(s), s])} />
      </span>
      {count > 1 && (
        <nav aria-label="Trang">
          <IconButton icon="chevLeft" label="Trang trước" disabled={page === 0} onClick={() => onPage(page - 1)} />
          {pageSlots(page, count).map((p, i) =>
            p === null ? (
              <i key={i === 1 ? "truoc" : "sau"}>…</i>
            ) : (
              <button
                key={p}
                type="button"
                className={p === page ? "on" : ""}
                aria-current={p === page ? "page" : undefined}
                onClick={() => onPage(p)}
              >
                {f0(p + 1)}
              </button>
            ),
          )}
          <IconButton
            icon="chevRight"
            label="Trang sau"
            disabled={page >= count - 1}
            onClick={() => onPage(page + 1)}
          />
        </nav>
      )}
    </div>
  )
}
