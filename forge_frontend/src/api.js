const BACKEND_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
const API_URL = `${BACKEND_URL}/api`;

export { BACKEND_URL };

export async function api(path, { method = "GET", body, token } = {}) {
  const res = await fetch(API_URL + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}
