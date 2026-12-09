import { useAuth } from "@clerk/react";
import { type ComponentType } from "react";
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router";
import { Icon, WorkspaceLayout } from "../components/workspace/WorkspaceLayout";
import { workspaceStyles } from "../components/workspace/workspaceStyles";
import Reports from "../features/reports";
import { UploadWorkspace } from "../features/uploads";
import { returnPath } from "./paths";
import { appStyles } from "../shared/styles/appStyles";

export const signInUrl = (import.meta.env.VITE_CLERK_SIGN_IN_URL || "/sign-in").replace(/\/+$/, "") || "/sign-in";

function RequireSession() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { pathname, search, hash } = useLocation();
  if (!isLoaded) return <main className={appStyles.loading} role="status">Checking your session…</main>;
  if (isSignedIn) return <Outlet key={userId} />;
  const params = new URLSearchParams({ redirect_url: pathname + search + hash });
  return <Navigate to={signInUrl + "?" + params.toString()} replace />;
}

export type SignInPageProps = { signInUrl: string; redirectTo: string };

type AppRoutesProps = {
  SignInPage: ComponentType<SignInPageProps>;
};

export function AppRoutes({ SignInPage }: AppRoutesProps) {
  const { search } = useLocation();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  const redirectTo = returnPath(new URLSearchParams(search).get("redirect_url"), window.location.origin, signInUrl, ["/uploads", "/reports"]);
  return <Routes>
    <Route
      path={signInUrl + "/*"}
      element={<SignInPage signInUrl={basePath + signInUrl} redirectTo={basePath + redirectTo} />}
    />
    <Route element={<RequireSession />}>
      <Route path="/uploads" element={<UploadWorkspace />} />
      <Route path="/reports" element={
        <WorkspaceLayout
          home="/uploads"
          navigation={closeMenu => <nav aria-label="Workspace pages">
            <NavLink to="/uploads" onClick={closeMenu}><Icon name="project" /><span>Upload file</span></NavLink>
            <NavLink to="/reports" onClick={closeMenu}><Icon name="report" /><span>Hoạt động</span></NavLink>
          </nav>}
          toolbar={<div className={workspaceStyles.wsSettingsBreadcrumb}><Link to="/uploads">Workspace</Link><span>/</span>Hoạt động</div>}
        >
          <main className={workspaceStyles.wsContent}><Reports /></main>
        </WorkspaceLayout>
      } />
    </Route>
    <Route path="*" element={<Navigate to="/uploads" replace />} />
  </Routes>;
}
