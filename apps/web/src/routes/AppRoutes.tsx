import { SftpManager } from "../features/sftp";
import { useBannerSync } from "../features/banner-review";
import { useAuth } from "@clerk/react";
import { useEffect, useState, type ComponentType } from "react";
import { Link, matchPath, Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router";
import { Icon, WorkspaceLayout } from "../components/workspace/WorkspaceLayout";
import { workspaceStyles } from "../components/workspace/workspaceStyles";
import { AdDemo } from "../features/ad-demo";
import Reports, { AdminReports } from "../features/reports";
import { UploadWorkspace } from "../features/uploads";
import Settings from "../features/settings";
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

const workspacePages = [
  { path: "/banner", title: "Banner File", icon: "upload", element: <UploadWorkspace /> },
  { path: "/reports", title: "My Activity", icon: "report", element: <Reports /> },
  { path: "/ad-demo", title: "Ad Demo", icon: "adDemo", adminOnly: true, element: <AdDemo /> },
  { path: "/admin/reports", title: "System Activity", icon: "shield", adminOnly: true, element: <AdminReports /> },
  { path: "/admin/sftp", title: "SFTP Manager", icon: "server", adminOnly: true, element: <SftpManager /> },
  { path: "/settings", title: "Settings", icon: "settings", element: <Settings /> },
];

function AdminAccess({ state, retry }: { state: "checking" | "error" | "user"; retry: () => void }) {
  const checking = state === "checking";
  const failed = state === "error";
  const action = "mt-6 inline-flex min-h-10 items-center rounded-lg bg-[#5945c8] px-5 py-2 font-medium text-white hover:bg-[#6853dd] focus-visible:outline-2 focus-visible:outline-offset-4";
  return <section className="grid min-h-[65svh] place-items-center py-6">
    <div className="w-full max-w-[400px] rounded-2xl border border-solid [border-color:var(--ws-border)] [background:radial-gradient(ellipse_at_top,#8063ff1c,transparent_70%),var(--ws-panel)] px-6 py-9 text-center shadow-xl">
      <div className="relative mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#8d79ff1a] text-[#aa9aff]" aria-hidden="true">
        <Icon name="shield" className="scale-150" />
        {checking && <span className="absolute inset-0 rounded-full border-2 border-solid border-[#9886ff30] border-t-[#a694ff] motion-safe:animate-spin" />}
      </div>
      <div role={checking ? "status" : "alert"}>
        <h1 className="mt-5 text-xl font-semibold tracking-tight">
          {checking ? "Checking admin access" : failed ? "Couldn’t verify access" : "Admin access required"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[color:var(--ws-muted)]">
          {checking ? "Verifying your workspace permissions…" : failed
            ? "Check your connection and try again." : "Ask a workspace admin for access to this page."}
        </p>
      </div>
      {failed && <button type="button" className={action} onClick={retry}>Try again</button>}
      {!checking && <Link className={failed ? "mt-4 block underline" : action} to="/banner">Back to Banner File</Link>}
    </div>
  </section>;
}

function WorkspacePage() {
  const { pathname } = useLocation();
  const page = workspacePages.find(item => matchPath(item.path, pathname));
  const { getToken } = useAuth();
  const [access, setAccess] = useState<{ pathname: string; role: "admin" | "user" | "error" }>();
  const role = access?.role;
  const pending = useBannerSync(role === "admin");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (role !== "error") return;
    const retry = () => setAttempt(value => value + 1);
    const timer = window.setInterval(retry, 30000);
    window.addEventListener("online", retry);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", retry);
    };
  }, [role]);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setAccess({ pathname, role: "error" });
    }, 15000);
    void (async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("No Clerk session");
        const data = await request<{ role: "admin" | "user" }>("/api/session/role", {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!controller.signal.aborted) setAccess({ pathname, role: data.role });
      } catch {
        if (!controller.signal.aborted) setAccess({ pathname, role: "error" });
      } finally {
        window.clearTimeout(timeout);
      }
    })();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [getToken, pathname, attempt]);

  const currentRole = access?.pathname === pathname ? access.role : undefined;

  return <WorkspaceLayout
    home="/banner"
    navigation={closeMenu => <nav aria-label="Workspace pages">
      {workspacePages.filter(item => !item.adminOnly || role === "admin").map(item =>
        <NavLink key={item.path} to={item.path} onClick={closeMenu}>
          <Icon name={item.icon} /><span>{item.title}</span>
          {item.path === "/ad-demo" && pending > 0 &&
            <strong className="rounded-full bg-violet-600 px-2 text-xs text-white" aria-label={pending + " banner chờ duyệt"}>{pending}</strong>}
        </NavLink>
      )}
    </nav>}
    toolbar={<div className={workspaceStyles.wsSettingsBreadcrumb}><Link to="/banner">Workspace</Link><span>/</span>{page?.title}</div>}
  >
    <main className={workspaceStyles.wsContent}>
      {(page && !page.adminOnly) || currentRole === "admin" ? <Outlet context={{ pending }} /> :
        <AdminAccess state={currentRole ?? "checking"} retry={() => {
          setAccess(undefined);
          setAttempt(value => value + 1);
        }} />}
    </main>
  </WorkspaceLayout>;
}

export function AppRoutes({ SignInPage }: AppRoutesProps) {
  // Clerk uses the hash for its own sign-in steps in this mode.
  const params = new URLSearchParams(window.location.search);
  if (params.get("sign_in") === "1") {
    const redirectTo = returnPath(params.get("redirect_url"), window.location.origin, signInUrl, workspacePages.map(page => page.path));
    return <SignInPage redirectTo={appRouteUrl(redirectTo)} />;
  }
  return <Routes>
    <Route
      path={signInUrl + "/*"}
      element={<RedirectToSignIn />}
    />
    <Route element={<RequireSession />}>
      <Route element={<WorkspacePage />}>
        {workspacePages.map(page => <Route key={page.path} path={page.path} element={page.element} />)}
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/banner" replace />} />
  </Routes>;
}
