import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@fontsource-variable/inter";
import "@fontsource-variable/red-hat-mono";
import "./index.css";
import { ApiError, setUnauthorizedHandler } from "@/api";
import { ToastProvider } from "@/components/ui";
import { FiltersProvider } from "@/lib/filters";
import { router } from "./router";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Don't retry "not signed in" / "not allowed" — retry network blips twice.
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
    },
  },
});

// On 401 anywhere: drop cached data and go to /login without a full reload.
setUnauthorizedHandler(() => {
  if (window.location.pathname === "/login") return;
  const from = window.location.pathname + window.location.search;
  queryClient.removeQueries({ queryKey: ["desk"] });
  router.navigate("/login", { replace: true, state: { from } });
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <FiltersProvider>
          <RouterProvider router={router} />
        </FiltersProvider>
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
