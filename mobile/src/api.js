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
export const profileApi = {
  get: (token) => apiRequest("/api/profile", { token }),
  update: (token, profile) => apiRequest("/api/profile", { method: "PUT", token, body: profile }),
  deleteMedia: (token, id) => apiRequest(`/api/profile/media/${encodeURIComponent(id)}`, { method: "DELETE", token }),
  uploadPhoto: async (token, asset) => uploadAsset("/api/profile/photo", token, asset, "PUT"),
  uploadMedia: async (token, asset) => uploadAsset("/api/profile/media", token, asset, "POST")
};
export const institutionProfileApi = {
  get: (token) => apiRequest("/api/institution-profile", { token }),
  update: (token, profile) => apiRequest("/api/institution-profile", { method: "PUT", token, body: profile }),
  uploadLogo: async (token, asset) => uploadAsset("/api/institution-profile/logo", token, asset, "PUT"),
  uploadMedia: async (token, asset) => uploadAsset("/api/institution-profile/media", token, asset, "POST"),
  deleteMedia: (token, id) => apiRequest(`/api/institution-profile/media/${encodeURIComponent(id)}`, { method: "DELETE", token })
};
export const discoveryApi = {
  get: (token, id) => apiRequest(`/api/discover/${encodeURIComponent(id)}`, { token }),
  list: (token, category, offset = 0, filters = {}) => {
    const params = new URLSearchParams({ limit: "20", offset: String(offset), category });
    Object.entries(filters).forEach(([key, value]) => { if (value !== "" && value != null) params.set(key, String(value)); });
    return apiRequest(`/api/discover?${params.toString()}`, { token });
  },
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
  list: (token, filters = {}) => { const params = new URLSearchParams(); Object.entries(filters).forEach(([key, value]) => { if (value !== "" && value != null) params.set(key, String(value)); }); return apiRequest(`/api/opportunities?${params.toString()}`, { token }); },
  create: (token, data) => apiRequest("/api/opportunities", { method: "POST", token, body: data }),
  update: (token, id, data) => apiRequest(`/api/opportunities/${encodeURIComponent(id)}`, { method: "PUT", token, body: data }),
  remove: (token, id) => apiRequest(`/api/opportunities/${encodeURIComponent(id)}`, { method: "DELETE", token }),
  apply: (token, id, message) => apiRequest(`/api/opportunities/${encodeURIComponent(id)}/applications`, { method: "POST", token, body: { message } }),
  applications: (token, id) => apiRequest(`/api/opportunities/${encodeURIComponent(id)}/applications`, { token }),
  updateApplication: (token, opportunityId, applicationId, status) => apiRequest(`/api/opportunities/${encodeURIComponent(opportunityId)}/applications/${encodeURIComponent(applicationId)}`, { method: "PATCH", token, body: { status } }),
  updateStatus: (token, id, status) => apiRequest(`/api/opportunities/${encodeURIComponent(id)}/status`, { method: "PATCH", token, body: { status } }),
  myApplications: (token) => apiRequest("/api/opportunities/applications/mine", { token })
};
export const notificationsApi = {
  list: (token) => apiRequest("/api/notifications", { token }),
  markRead: (token, id) => apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH", token }),
  markAllRead: (token) => apiRequest("/api/notifications/read-all", { method: "PATCH", token })
};
export const subscriptionApi = {
  me: (token) => apiRequest("/api/subscription/me", { token }),
  checkout: (token) => apiRequest("/api/subscription/checkout", { method: "POST", token }),
  cancel: (token) => apiRequest("/api/subscription/cancel", { method: "POST", token })
};

async function uploadAsset(path, token, asset, method) {
  const response = await fetch(asset.uri);
  const blob = await response.blob();
  const contentType = asset.mimeType || blob.type || "application/octet-stream";
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": contentType };
  if (method === "POST" && asset.fileName) headers["X-File-Name"] = encodeURIComponent(asset.fileName);
  const result = await fetch(`${API_URL}${path}`, { method, headers, body: blob });
  const data = await result.json().catch(() => null);
  if (!result.ok) { const error = new Error(data?.error || "No se pudo subir el archivo."); error.code = data?.code; error.status = result.status; throw error; }
  return data;
}

export const favoritesApi = {
  list: (token) => apiRequest("/api/favorites", { token }),
  add: (token, id) => apiRequest(`/api/favorites/${encodeURIComponent(id)}`, { method: "POST", token }),
  remove: (token, id) => apiRequest(`/api/favorites/${encodeURIComponent(id)}`, { method: "DELETE", token })
};
export const invitationsApi = {
  list: (token) => apiRequest("/api/invitations", { token }),
  create: (token, data) => apiRequest("/api/invitations", { method: "POST", token, body: data }),
  respond: (token, id, status) => apiRequest(`/api/invitations/${encodeURIComponent(id)}`, { method: "PATCH", token, body: { status } })
};
export const accountApi = {
  requestVerification: (token, message, website) => apiRequest("/api/institution-profile/verification", { method: "POST", token, body: { message, website } }),
  profileStats: (token) => apiRequest("/api/profile/stats", { token }),
  report: (token, data) => apiRequest("/api/account/reports", { method: "POST", token, body: data }),
  block: (token, targetId) => apiRequest("/api/blocks", { method: "POST", token, body: { targetId } }),
  blocks: (token) => apiRequest("/api/blocks", { token }),
  unblock: (token, targetId) => apiRequest(`/api/blocks/${encodeURIComponent(targetId)}`, { method: "DELETE", token })
};
export const adminApi = {
  overview: (token) => apiRequest("/api/admin/overview", { token }),
  institutions: (token, status = "PENDING") => apiRequest(`/api/admin/institutions?status=${encodeURIComponent(status)}`, { token }),
  verifyInstitution: (token, id, decision, note) => apiRequest(`/api/admin/institutions/${encodeURIComponent(id)}/verification`, { method: "PATCH", token, body: { decision, note } }),
  users: (token, q = "") => apiRequest(`/api/admin/users?q=${encodeURIComponent(q)}`, { token }),
  suspendUser: (token, id, suspended, reason) => apiRequest(`/api/admin/users/${encodeURIComponent(id)}/suspension`, { method: "PATCH", token, body: { suspended, reason } }),
  reports: (token) => apiRequest("/api/admin/reports", { token }),
  updateReport: (token, id, status, adminNote) => apiRequest(`/api/admin/reports/${encodeURIComponent(id)}`, { method: "PATCH", token, body: { status, adminNote } })
};
