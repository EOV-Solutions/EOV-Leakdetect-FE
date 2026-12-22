import https from "node:https"
import path from "node:path"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react-swc"
import { defineConfig, loadEnv, type Plugin } from "vite"

/**
 * /ekmap-proxy/* → https://api.ekgis.vn/* (gắn api_key ở máy chủ, khoá không vào bundle).
 * Không dùng proxy sẵn của Vite vì eKMap trả "Cache-Control: private, max-age=60" và
 * proxy đó không ghi đè được header: trình duyệt tải lại ảnh nền mỗi phút, bản đồ giật.
 * Ở đây trả "public, max-age=86400" như nginx khi triển khai.
 */
function ekmapProxy(apiKey: string): Plugin {
  return {
    name: "ekmap-proxy",
    configureServer(server) {
      server.middlewares.use("/ekmap-proxy", (req, res) => {
        const raw = req.url || "/"
        const path = raw.includes("api_key=") ? raw : `${raw}${raw.includes("?") ? "&" : "?"}api_key=${apiKey}`
        const up = https.request(
          {
            hostname: "api.ekgis.vn",
            path,
            method: req.method || "GET",
            headers: {
              Host: "api.ekgis.vn",
              Accept: req.headers.accept || "*/*",
              "Accept-Encoding": req.headers["accept-encoding"] || "gzip, deflate",
            },
          },
          (r) => {
            res.statusCode = r.statusCode || 200
            for (const h of ["content-type", "content-encoding", "content-length"]) {
              const v = r.headers[h]
              if (v !== undefined) res.setHeader(h, v)
            }
            if (res.statusCode === 200)
              res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=3600")
            r.pipe(res)
          },
        )
        up.on("error", () => {
          if (!res.headersSent) res.statusCode = 502
          res.end()
        })
        up.end()
      })
    },
  }
}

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
      ekmapProxy(env.EKMAP_API_KEY ?? ""),
    ],
    server: {
      host: true,
      port: 5173,
      proxy: {
        "/v1/leakdetect": { target: be, changeOrigin: true },
        "/health": { target: be, changeOrigin: true },
      },
    },
  }
})
