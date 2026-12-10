import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/600.css";
import "@fontsource/noto-sans/700.css";
import "@fontsource/noto-sans-lao/400.css";
import "@fontsource/noto-sans-lao/600.css";
import "@fontsource/noto-sans-lao/700.css";
import "@fontsource/noto-serif/700.css";
import "@fontsource/noto-serif-lao/700.css";
import "./styles/tokens.css";
import "./styles/app.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { errText } from "./components/form";
import { notify } from "./components/ui";
import { AuthProvider } from "./auth/auth";
import { getLocale } from "./i18n";
import "./lib/install"; // catches the browser's install prompt before the first render

document.documentElement.lang = getLocale();
// A failed save that has no handling of its own tells the user why, in a dialog they acknowledge.
const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 }, mutations: { onError: (e) => notify(errText(e), true) } } });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
