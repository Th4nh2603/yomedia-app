/** Báo trạng thái service; không kiểm tra kết nối database hay dịch vụ bên ngoài. */
export const createHealthService = () => ({ check: () => ({ status: "ok" as const }) });
export type HealthService = ReturnType<typeof createHealthService>;
