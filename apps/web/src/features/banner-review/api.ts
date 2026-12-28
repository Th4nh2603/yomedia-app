type Token = () => Promise<string | null>;
export class ReviewFailure extends Error {
  readonly status: number;
  readonly file?: string;
  constructor(status: number, code: string, file?: string) {
    super(code);
    this.status = status;
    this.file = file;
  }
}
export async function reviewRequest(getToken: Token, path: string, options: RequestInit = {}) {
  const token = await getToken();
  if (!token) throw new ReviewFailure(401, "UNAUTHORIZED");
  const headers = new Headers(options.headers);
  headers.set("Authorization", "Bearer " + token);
  const origin = import.meta.env.VITE_API_ORIGIN ?? "http://localhost:3001";
  const response = await fetch(origin + "/api/banners" + path, { ...options, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ReviewFailure(response.status, body.error, body.file);
  }
  return response;
}
