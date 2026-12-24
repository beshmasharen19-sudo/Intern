const defaultApiBaseUrl =
  import.meta.env.DEV && typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:5000/api`
    : "/api";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || defaultApiBaseUrl
).replace(/\/+$/, "");

export function apiFetch(input, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = localStorage.getItem("internconnectToken");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(input, {
    ...options,
    headers,
  });
}

export async function apiJson(input, options = {}) {
  const response = await apiFetch(input, options);
  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error(
      response.ok
        ? "The server returned an invalid response."
        : `The request failed with status ${response.status}.`
    );
  }

  if (!response.ok) {
    throw new Error(data.message || `The request failed with status ${response.status}.`);
  }

  return data;
}
