/** Extract a human-readable message from an API/axios error, else fallback. */
export function getApiErrorMessage(err: unknown, fallback: string): string {
  const e = err as {
    response?: { data?: unknown };
    message?: unknown;
  } | null;

  const data = e?.response?.data;

  if (typeof data === "string" && data) return data;

  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;

    if (typeof d.message === "string" && d.message) return d.message;
    if (typeof d.detail === "string" && d.detail) return d.detail;

    if (d.errors && typeof d.errors === "object") {
      const serverErrors = Object.values(d.errors as Record<string, unknown>)
        .flatMap((v) =>
          Array.isArray(v) ? v.map(String) : v != null ? [String(v)] : [],
        )
        .join(" ");
      if (serverErrors) return serverErrors;
    }

    if (typeof d.title === "string" && d.title) return d.title;
  }

  if (typeof e?.message === "string" && e.message) return e.message;

  return fallback;
}
