import { AppRoutes } from "./routes/AppRoutes";
import { SignInPage } from "./SignInPage";

export { signInUrl } from "./routes/AppRoutes";

export default function App() {
  return <AppRoutes SignInPage={SignInPage} />;
}
