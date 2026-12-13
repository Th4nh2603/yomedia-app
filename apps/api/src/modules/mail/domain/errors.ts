export class MailError extends Error {
  constructor(public readonly status: number, public readonly code: string) { super(code); }
}

export class GraphError extends Error {
  constructor(public readonly status: number, public readonly retryAfter?: string) { super("Microsoft Graph request failed"); }
}
