import AsyncStorage from "@react-native-async-storage/async-storage";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "https://linkea-api.onrender.com").replace(/\/$/, "");
const TOKEN_KEY = "linkea_token";

export const getToken = () => AsyncStorage.getItem(TOKEN_KEY);
export const saveToken = (token) => AsyncStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => AsyncStorage.removeItem(TOKEN_KEY);

export async function apiRequest(path, { method = "GET", token, body } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
  } catch {
    throw new Error("No pudimos conectar con Linkea. Revisá tu conexión e intentá nuevamente.");
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || "No se pudo completar la solicitud.");
    error.code = data?.code;
    error.status = response.status;
    throw error;
  }
  return data;
}

export const authApi = {
  login: (identifier, password) => apiRequest("/api/auth/login", { method: "POST", body: { identifier, password } }),
  register: (userData) => apiRequest("/api/auth/register", { method: "POST", body: userData }),
  me: (token) => apiRequest("/api/auth/me", { token }),
  forgotPassword: (email) => apiRequest("/api/account/password/forgot", { method: "POST", body: { email } }),
  resendVerification: (email) => apiRequest("/api/account/verification/resend", { method: "POST", body: { email } })
};

export const homeApi = { overview: (token) => apiRequest("/api/home/overview", { token }) };
export const profileApi = { get: (token) => apiRequest("/api/profile", { token }) };
export const institutionProfileApi = { get: (token) => apiRequest("/api/institution-profile", { token }) };
export const discoveryApi = {
  list: (token, category, offset = 0) => apiRequest(`/api/discover?limit=20&offset=${offset}&category=${category}`, { token }),
  like: (token, id) => apiRequest(`/api/likes/${encodeURIComponent(id)}`, { method: "POST", token })
};
export const likesApi = {
  sent: (token) => apiRequest("/api/likes", { token }),
  received: (token) => apiRequest("/api/likes/received", { token }),
  remove: (token, userId) => apiRequest(`/api/likes/${encodeURIComponent(userId)}`, { method: "DELETE", token })
};
export const conversationsApi = {
  list: (token) => apiRequest("/api/conversations", { token }),
  messages: (token, id) => apiRequest(`/api/conversations/${encodeURIComponent(id)}/messages?limit=60`, { token }),
  send: (token, id, content) => apiRequest(`/api/conversations/${encodeURIComponent(id)}/messages`, { method: "POST", token, body: { content } }),
  markRead: (token, id) => apiRequest(`/api/conversations/${encodeURIComponent(id)}/read`, { method: "PATCH", token })
};
export const opportunitiesApi = {
  list: (token) => apiRequest("/api/opportunities", { token }),
  apply: (token, id, message) => apiRequest(`/api/opportunities/${encodeURIComponent(id)}/applications`, { method: "POST", token, body: { message } })
};
export const notificationsApi = {
  list: (token) => apiRequest("/api/notifications", { token }),
  markAllRead: (token) => apiRequest("/api/notifications/read-all", { method: "PATCH", token })
};
export const subscriptionApi = {
  me: (token) => apiRequest("/api/subscription/me", { token }),
  checkout: (token) => apiRequest("/api/subscription/checkout", { method: "POST", token })
};
