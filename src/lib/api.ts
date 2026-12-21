import { uploadRequest, type TransferProgress } from "./upload-request";

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const managed = process.env.NEXT_PUBLIC_SHELF_NEON_AUTH === "true";

export function apiUrl(path: string) {
  return (managed ? "/api/shelf" : "/api") + path;
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  onUploadProgress?: TransferProgress;
};

async function request<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(url), { ...init, cache: "no-store", credentials: "same-origin" });
  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("json") ? await response.json() : undefined;
  if (!response.ok) {
    const fallback = response.status === 401 ? "Sign in to continue."
      : response.status === 403 ? "You don’t have access to this action."
      : "The request could not be completed.";
    const text = contentType.startsWith("text/plain") ? await response.text() : undefined;
    throw new ApiError(response.status, body?.detail ?? text ?? fallback);
  }
  return body as T;
}

export async function api<T>(url: string, { method = "GET", body, signal, onUploadProgress }: RequestOptions = {}): Promise<T> {
  const headers = new Headers();
  if (method !== "GET" && !managed) {
    const csrf = await request<{ header: string; token: string }>("/auth/csrf", { signal });
    headers.set(csrf.header, csrf.token);
  }
  const multipart = body instanceof FormData;
  if (body !== undefined && !multipart) headers.set("Content-Type", "application/json");
  if (multipart && onUploadProgress) {
    const xhr = await uploadRequest(apiUrl(url), { method, headers, body, onProgress: onUploadProgress });
    const contentType = xhr.getResponseHeader("content-type") ?? "";
    const result = contentType.includes("json") && xhr.responseText ? JSON.parse(xhr.responseText) : undefined;
    if (xhr.status < 200 || xhr.status >= 300) {
      throw new ApiError(xhr.status, result?.detail ?? (contentType.startsWith("text/plain") ? xhr.responseText : "The upload could not be completed."));
    }
    return result as T;
  }
  return request<T>(url, {
    method, signal, headers, body: multipart ? body : body === undefined ? undefined : JSON.stringify(body),
  });
}

export function message(error: unknown): string {
  return error instanceof ApiError ? error.message : "Couldn’t connect to Shelf. Try again in a moment.";
}
