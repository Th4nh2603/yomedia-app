/** Xác minh session bằng token Clerk, không thực hiện đăng nhập bằng mật khẩu tại API. */
import { request } from "../../../shared/api/http";
export const verifySession = (token: string) => request<{ userId: string }>("/auth/me", { headers: { Authorization: "Bearer " + token } });
