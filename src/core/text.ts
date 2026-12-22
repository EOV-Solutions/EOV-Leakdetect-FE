/** Chữ thường, bỏ dấu, để tìm: "Thôn Thọ Đa" → "thon tho da". */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim()

/** `text` có chứa `query` không, không phân biệt dấu và hoa thường. */
export const matches = (text: string, query: string) => fold(text).includes(fold(query))
