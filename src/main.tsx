import "@fontsource/overpass/400.css"
import "@fontsource/overpass/600.css"
import "@fontsource/overpass/700.css"
import "@fontsource/overpass/800.css"
import "maplibre-gl/dist/maplibre-gl.css"
import "./styles/demo.css"
import "./styles/app.css"

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { createRouter, RouterProvider } from "@tanstack/react-router"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { HttpError } from "./api/client"
import { ToastProvider } from "./components/Toast"
import { routeTree } from "./routeTree.gen"

/** Phiên hết hạn (401): về màn đăng nhập. */
function onAuthError(e: unknown) {
  if (e instanceof HttpError && e.status === 401 && window.location.pathname !== "/login") {
    queryClient.clear()
    router.navigate({ to: "/login" })
  }
}

const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: (n, e) => !(e instanceof HttpError && e.status < 500) && n < 1, refetchOnWindowFocus: false },
  },
  queryCache: new QueryCache({ onError: onAuthError }),
  mutationCache: new MutationCache({ onError: onAuthError }),
})

const router = createRouter({ routeTree, context: { queryClient } })

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
)
