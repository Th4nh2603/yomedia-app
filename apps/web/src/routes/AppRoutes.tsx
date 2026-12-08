import { useAuth } from "@clerk/react";
import { type ComponentType } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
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
  const redirectTo = returnPath(new URLSearchParams(search).get("redirect_url"), window.location.origin, signInUrl, ["/uploads"]);
  return <Routes>
    <Route path={signInUrl + "/*"} element={<SignInPage signInUrl={signInUrl} redirectTo={redirectTo} />} />
    <Route element={<RequireSession />}>
      <Route path="/uploads" element={<UploadWorkspace />} />
    </Route>
    <Route path="*" element={<Navigate to="/uploads" replace />} />
  </Routes>;
}
