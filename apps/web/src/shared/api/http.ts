/** HTTP transport: chuyển request và báo lỗi API; token được truyền từ feature. */
const apiOrigin = import.meta.env.VITE_API_ORIGIN ?? "http://localhost:3001";
export const request = async <T>(path: string, options: RequestInit): Promise<T> => {
  const response = await fetch(apiOrigin + path, options);
  if (!response.ok) throw new Error("The API could not verify your Clerk session.");
  return response.json() as Promise<T>;
};
