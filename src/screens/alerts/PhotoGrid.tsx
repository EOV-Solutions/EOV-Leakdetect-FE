/** Lưới ảnh hiện trường (.phg) và xem lớn (.phlb). */

import { useState } from "react"
import { createPortal } from "react-dom"

export function PhotoGrid({ photos }: { photos: { url: string }[] }) {
  const [big, setBig] = useState<string | null>(null)
  if (!photos.length) return null
  return (
    <>
      <div className="phg">
        {photos.map((p, i) => (
          <button key={p.url} type="button" className="phgi" aria-label={`Ảnh ${i + 1}`} onClick={() => setBig(p.url)}>
            <img src={p.url} alt="" />
          </button>
        ))}
      </div>
      {big &&
        createPortal(
          <div
            className="phlb"
            role="dialog"
            aria-modal="true"
            aria-label="Ảnh"
            onClick={() => setBig(null)}
            onKeyDown={(e) => e.key === "Escape" && setBig(null)}
          >
            <img src={big} alt="" />
            <button type="button" className="ibtn" aria-label="Đóng" onClick={() => setBig(null)}>
              ✕
            </button>
          </div>,
          document.body,
        )}
    </>
  )
}
