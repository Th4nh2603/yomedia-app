import { useAuth } from "@clerk/react";
import { useEffect, useState, type ComponentType } from "react";
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router";
import { Icon, WorkspaceLayout } from "../components/workspace/WorkspaceLayout";
import { workspaceStyles } from "../components/workspace/workspaceStyles";
import { AdDemo } from "../features/ad-demo";
import { Mail } from "../features/mail";
import Reports, { AdminReports } from "../features/reports";
import { UploadWorkspace } from "../features/uploads";
import { appRouteUrl, returnPath, signInEntryUrl } from "./paths";
import { appStyles } from "../shared/styles/appStyles";
import { request } from "../shared/api/http";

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

function WorkspacePage({ title, adminOnly = false, children }: {
  title: string; adminOnly?: boolean; children: React.ReactNode;
}) {
  const { getToken } = useAuth();
  const [role, setRole] = useState<"admin" | "user" | "error">();
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("No Clerk session");
        const data = await request<{ role: "admin" | "user" }>("/api/session/role", {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!controller.signal.aborted) setRole(data.role);
      } catch {
        if (!controller.signal.aborted) setRole("error");
      }
    })();
    return () => controller.abort();
  }, [getToken, adminOnly]);

  return <WorkspaceLayout
    home="/uploads"
    navigation={closeMenu => <nav aria-label="Workspace pages">
      <NavLink to="/uploads" onClick={closeMenu}><Icon name="project" /><span>Upload file</span></NavLink>
      <NavLink to="/reports" onClick={closeMenu}><Icon name="report" /><span>Activity</span></NavLink>
      <NavLink to="/ad-demo" onClick={closeMenu}><Icon name="adDemo" /><span>Ad Demo</span></NavLink>
      <NavLink to="/mail" onClick={closeMenu}><Icon name="message" /><span>Mail</span></NavLink>
      {role === "admin" && <NavLink to="/admin/reports" onClick={closeMenu}><Icon name="report" /><span>Quản trị hoạt động</span></NavLink>}
    </nav>}
    toolbar={<div className={workspaceStyles.wsSettingsBreadcrumb}><Link to="/uploads">Workspace</Link><span>/</span>{title}</div>}
  >
    <main className={workspaceStyles.wsContent}>
      {!adminOnly || role === "admin" ? children :
        role === undefined ? <p role="status">Đang kiểm tra quyền quản trị…</p> :
          <p role="alert">{role === "error" ? "Không kiểm tra được quyền quản trị." : "Bạn không có quyền truy cập trang quản trị."}</p>}
    </main>
  </WorkspaceLayout>;
}

export function AppRoutes({ SignInPage }: AppRoutesProps) {
  // Clerk uses the hash for its own sign-in steps in this mode.
  const params = new URLSearchParams(window.location.search);
  if (params.get("sign_in") === "1") {
    const redirectTo = returnPath(params.get("redirect_url"), window.location.origin, signInUrl, ["/uploads", "/reports", "/ad-demo", "/admin/reports", "/mail"]);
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
      <Route path="/admin/reports" element={<WorkspacePage key="admin-reports" title="Quản trị hoạt động" adminOnly><AdminReports /></WorkspacePage>} />
      <Route path="/ad-demo" element={<WorkspacePage title="Ad Demo"><AdDemo /></WorkspacePage>} />
      <Route path="/mail" element={<WorkspacePage title="Mail"><Mail /></WorkspacePage>} />
    </Route>
    <Route path="*" element={<Navigate to="/uploads" replace />} />
  </Routes>;
}
