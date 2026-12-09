import "virtual:tailwind.css";
import { BrowserRouter, useNavigate } from "react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClerkProvider } from "@clerk/react";
import App, { signInUrl } from "./App";
import { ThemeProvider, useTheme } from "./ThemeProvider";
import { readThemePreference } from "./preferences";

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) throw new Error("Set VITE_CLERK_PUBLISHABLE_KEY in .env");
document.documentElement.dataset.theme = readThemePreference();

function ThemedApp() {
  const navigate = useNavigate();
  const { theme } = useTheme();
  return (
    <ClerkProvider
      routerPush={to => navigate(to)}
      routerReplace={to => navigate(to, { replace: true })}
      publishableKey={publishableKey}
      signInUrl={signInUrl}
      afterSignOutUrl="/"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      appearance={{
        variables: theme === "light" ? {
          colorPrimary: "#3159dc",
          colorPrimaryForeground: "#ffffff",
          colorBackground: "#ffffff",
          colorForeground: "#172641",
          colorMuted: "#f1f4fa",
          colorMutedForeground: "#53657f",
          colorNeutral: "#172641",
          colorInput: "#ffffff",
          colorInputForeground: "#172641",
          colorBorder: "#ced8e6",
          colorDanger: "#b42318",
          colorSuccess: "#08764d",
          colorRing: "#3159dc",
          colorModalBackdrop: "#030712",
        } : {
          colorPrimary: "#587cf5",
          colorPrimaryForeground: "#ffffff",
          colorBackground: "#131e31",
          colorForeground: "#edf2fc",
          colorMuted: "#1b2940",
          colorMutedForeground: "#a4b3cb",
          colorNeutral: "#ffffff",
          colorInput: "#0d1728",
          colorInputForeground: "#edf2fc",
          colorBorder: "#30415d",
          colorDanger: "#ff9b9b",
          colorSuccess: "#9ae8d1",
          colorRing: "#9ae8d1",
          colorModalBackdrop: "#030712",
        },
      }}
    >
      <App />
    </ClerkProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>   <BrowserRouter basename={import.meta.env.BASE_URL}><ThemeProvider><ThemedApp /></ThemeProvider></BrowserRouter></StrictMode>,
);
