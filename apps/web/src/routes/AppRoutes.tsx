import { useAuth } from "@clerk/react";
import { useEffect, type ComponentType } from "react";
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router";
import { Icon, WorkspaceLayout } from "../components/workspace/WorkspaceLayout";
import { workspaceStyles } from "../components/workspace/workspaceStyles";
import { AdDemo } from "../features/ad-demo";
import Reports from "../features/reports";
import { UploadWorkspace } from "../features/uploads";
import { appRouteUrl, returnPath, signInEntryUrl } from "./paths";
import { appStyles } from "../shared/styles/appStyles";

export const signInUrl = (import.meta.env.VITE_CLERK_SIGN_IN_URL || "/sign-in").replace(/\/+$/, "") || "/sign-in";

function RequireSession() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { pathname, search, hash } = useLocation();
  if (!isLoaded) return <main className={appStyles.loading} role="status">Checking your session…</main>;
  if (isSignedIn) return <Outlet key={userId} />;
  return <RedirectToSignIn returnTo={pathname + search + hash} />;
}

function RedirectToSignIn({ returnTo }: { returnTo?: string }) {
  useEffect(() => {
    window.location.replace(signInEntryUrl(returnTo));
  }, [returnTo]);
  return <main className={appStyles.loading} role="status">Opening sign-in?</main>;
}

export type SignInPageProps = { redirectTo: string };

type AppRoutesProps = {
  SignInPage: ComponentType<SignInPageProps>;
};

function WorkspacePage({ title, children }: { title: string; children: React.ReactNode }) {
  return <WorkspaceLayout
    home="/uploads"
    navigation={closeMenu => <nav aria-label="Workspace pages">
      <NavLink to="/uploads" onClick={closeMenu}><Icon name="project" /><span>Upload file</span></NavLink>
      <NavLink to="/reports" onClick={closeMenu}><Icon name="report" /><span>Activity</span></NavLink>
      <NavLink to="/ad-demo" onClick={closeMenu}><Icon name="adDemo" /><span>Ad Demo</span></NavLink>
    </nav>}
    toolbar={<div className={workspaceStyles.wsSettingsBreadcrumb}><Link to="/uploads">Workspace</Link><span>/</span>{title}</div>}
  >
    <main className={workspaceStyles.wsContent}>{children}</main>
  </WorkspaceLayout>;
}

export function AppRoutes({ SignInPage }: AppRoutesProps) {
  // Clerk uses the hash for its own sign-in steps in this mode.
  const params = new URLSearchParams(window.location.search);
  if (params.get("sign_in") === "1") {
    const redirectTo = returnPath(params.get("redirect_url"), window.location.origin, signInUrl, ["/uploads", "/reports", "/ad-demo"]);
    return <SignInPage redirectTo={appRouteUrl(redirectTo)} />;
  }
  return <Routes>
    <Route
      path={signInUrl + "/*"}
      element={<RedirectToSignIn />}
    />
    <Route element={<RequireSession />}>
      <Route path="/uploads" element={<UploadWorkspace />} />
      <Route path="/reports" element={<WorkspacePage title="Hoạt động"><Reports /></WorkspacePage>} />
      <Route path="/ad-demo" element={<WorkspacePage title="Ad Demo"><AdDemo /></WorkspacePage>} />
    </Route>
    <Route path="*" element={<Navigate to="/uploads" replace />} />
  </Routes>;
}
