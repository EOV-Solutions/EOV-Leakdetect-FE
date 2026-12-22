import type { MouseEvent } from "react"

/**
 * Khung chứa nút vừa bấm còn ô ngày gõ sai (viền đỏ) hay không. DateInput không báo onChange khi gõ sai,
 * nên form vẫn giữ giá trị cũ: phải chặn, không thì gửi đi ngày người dùng không định gửi.
 */
export const hasBadDate = (e: MouseEvent<HTMLElement>) =>
  !!e.currentTarget.closest(".card, .phb")?.querySelector(".dti.bad")
export const BAD_DATE = "Ngày giờ không hợp lệ"
