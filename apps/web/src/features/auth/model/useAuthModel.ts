import { useAuth } from "@clerk/react";
import { useState } from "react";
import { verifySession } from "../api/auth";
/** Đọc session Clerk và quản lý trạng thái xác minh với API theo component. */
export function useAuthModel() {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth();
  const [apiUserId, setApiUserId] = useState<string>();
  const [error, setError] = useState<string>();
  const [checking, setChecking] = useState(false);
  const verifyApiSession = async () => {
    setChecking(true); setError(undefined);
    try {
      const token = await getToken();
      if (!token) throw new Error("No Clerk session token is available.");
      const result = await verifySession(token);
      setApiUserId(result.userId);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to verify the API session."); }
    finally { setChecking(false); }
  };
return { isLoaded, isSignedIn, userId, apiUserId, error, checking, verifyApiSession };
}
