import type express from "express";

import { clerkMiddleware, getAuth } from "@clerk/express";


/** Để SDK Clerk xác thực request; route chỉ trả danh tính đã được middleware kiểm tra. */
export const registerAuthRoutes = (app: express.Express) => {


  app.use(clerkMiddleware());
  app.get("/auth/me", (request, response) => {
    const { isAuthenticated, userId } = getAuth(request);
    if (!isAuthenticated || !userId) { response.status(401).json({ error: "Unauthorized" }); return; }
    response.json({ userId });
  });

};
