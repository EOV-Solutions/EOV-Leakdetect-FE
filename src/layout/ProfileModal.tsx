/** Hộp "Thông tin cá nhân": mở từ thẻ người dùng, góc dưới bên trái mọi màn của điều hành viên. */

import type { Me } from "@/api/types"
import { Modal } from "@/components/Modal"
import { ROLE } from "@/core/labels"

export function ProfileModal({ me, initials, onClose }: { me: Me; initials: string; onClose: () => void }) {
  const rows: [string, string | null | undefined][] = [
    ["Vai trò", ROLE[me.role]],
    ["Email", me.email],
    ["Công ty", me.company?.name],
    ["Đội", me.team_name],
  ]
  return (
    <Modal
      title="Thông tin cá nhân"
      onClose={onClose}
      actions={
        <button type="button" onClick={onClose}>
          Đóng
        </button>
      }
    >
      <div className="prof">
        <span className="uava">{initials}</span>
        <b>{me.full_name}</b>
      </div>
      <dl className="profkv">
        {rows.map(
          ([k, v]) =>
            v && (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ),
        )}
      </dl>
    </Modal>
  )
}
