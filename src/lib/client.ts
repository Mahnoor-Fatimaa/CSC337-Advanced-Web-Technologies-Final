/** Error carrying the status and message that the API returned. */
export class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'RequestError';
  }
}

/** Browser-side fetch for this app's own Route Handlers. */
export async function request<T>(url: string, { method = 'GET', body }: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new RequestError(0, 'Could not reach the server. Check your connection and try again.');
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new RequestError(response.status, payload?.message ?? 'Something went wrong. Please try again.');
  return payload as T;
}
