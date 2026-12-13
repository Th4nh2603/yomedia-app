import { GraphError } from "../domain/errors.js";
const graphOrigin = "https://graph.microsoft.com";

export function graphUrl(path: string): string {
  const url = new URL(path, graphOrigin);
  if (url.origin !== graphOrigin || !url.pathname.startsWith("/v1.0/me/")) throw new Error("Invalid Graph path");
  return url.toString();
}

export async function graphRequest<T>(token: string, path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const timeout = AbortSignal.timeout(20_000);
  const response = await fetch(graphUrl(path), {
    method: options.method ?? "GET",
    signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
    headers: {
      Authorization: `Bearer ${token}`,
      Prefer: 'IdType="ImmutableId", outlook.body-content-type="text"',
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (!response.ok) throw new GraphError(response.status, response.headers.get("Retry-After") ?? undefined);
  if (response.status === 202 || response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export type GraphMessage = {
  id: string; subject?: string; receivedDateTime?: string; sentDateTime?: string; isRead?: boolean;
  from?: { emailAddress?: { name?: string; address?: string } };
  replyTo?: { emailAddress?: { name?: string; address?: string } }[];
  toRecipients?: { emailAddress?: { name?: string; address?: string } }[];
  ccRecipients?: { emailAddress?: { name?: string; address?: string } }[];
  body?: { contentType?: string; content?: string };
};

export type GraphPage = { value: GraphMessage[]; "@odata.nextLink"?: string };
