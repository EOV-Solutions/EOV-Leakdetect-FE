import path from "node:path"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react-swc"
import { defineConfig, loadEnv } from "vite"

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "")
  // BE_URL (hoặc API_URL); mặc định uvicorn cổng 8000.
  const be = env.BE_URL || env.API_URL || "http://127.0.0.1:8000"

  return {
    resolve: {
      alias: { "@": path.resolve(__dirname, "./src") },
    },
    // Trình duyệt luôn gọi cùng origin (/v1/leakdetect, /health, /ekmap-proxy).
    // Khi chạy ở máy, Vite chuyển tiếp; khi triển khai, nginx của FE chuyển tiếp.
    plugins: [
      // Phải đứng trước react(): plugin sinh src/routeTree.gen.ts từ src/routes.
      tanstackRouter({ target: "react", autoCodeSplitting: true }),
      react(),
    ],
    server: {
      host: true,
      port: 5180,
      proxy: {
        "/v1/leakdetect": { target: be, changeOrigin: true },
        "/health": { target: be, changeOrigin: true },
        // Ảnh nền bản đồ eKMap: gắn api_key ở đây để khoá không vào bundle.
        "/ekmap-proxy": {
          target: "https://api.ekgis.vn",
          changeOrigin: true,
          rewrite: (p) => {
            const rest = p.replace(/^\/ekmap-proxy/, "")
            const sep = rest.includes("?") ? "&" : "?"
            return `${rest}${sep}api_key=${env.EKMAP_API_KEY ?? ""}`
          },
        },
      },
    },
  }
})
