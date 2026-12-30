import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

export const getUploadedFileUrl = (fileUrl) => {
  if (!fileUrl) return "";
  if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) return fileUrl;
  return `${BACKEND_ORIGIN}${fileUrl.startsWith("/") ? "" : "/"}${fileUrl}`;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("admin_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthEndpoint =
      error.config?.url?.includes("/auth/admin/login") ||
      error.config?.url?.includes("/auth/login");

    if (error.response && error.response.status === 401 && !isAuthEndpoint) {
      // Clear token and user if unauthorized
      localStorage.removeItem("admin_token");
      localStorage.removeItem("admin_user");
      if (window.location.pathname !== "/") {
        window.location.href = "/";
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// ── Route & Bus Stop Management API Helpers ──────────────────────────────────
export const getRoutesApi = async (params = {}) => {
  const response = await api.get("/routes", { params });
  return response.data;
};

export const createRouteApi = async (routeData) => {
  const response = await api.post("/routes", routeData);
  return response.data;
};

export const updateRouteApprovalApi = async (routeId, data) => {
  const response = await api.patch(`/routes/${routeId}/approval`, data);
  return response.data;
};

export const deleteRouteApi = async (routeId) => {
  const response = await api.delete(`/routes/${routeId}`);
  return response.data;
};

// ── Company Registration Requests & Verification API Helpers ────────────────
export const getCompanyRequestsApi = async (params = {}) => {
  const response = await api.get("/company/requests", { params });
  return response.data;
};

export const getCompanyRequestByIdApi = async (id) => {
  const response = await api.get(`/company/requests/${id}`);
  return response.data;
};

export const reviewCompanyRequestApi = async (id, data) => {
  const response = await api.patch(`/company/requests/${id}/review`, data);
  return response.data;
};

export const sendEmailToApplicantApi = async (id, data) => {
  const response = await api.post(`/company/requests/${id}/send-email`, data);
  return response.data;
};

// ── Bus Registration Requests & Document Expiry API Helpers ────────────────
export const getBusRequestsApi = async (params = {}) => {
  const response = await api.get("/buses/requests", { params });
  return response.data;
};

export const getBusRequestByIdApi = async (id) => {
  const response = await api.get(`/buses/requests/${id}`);
  return response.data;
};

export const reviewBusRequestApi = async (id, data) => {
  const response = await api.patch(`/buses/requests/${id}/review`, data);
  return response.data;
};

export const getBusExpiryAlertsApi = async () => {
  const response = await api.get("/buses/expiry-alerts");
  return response.data;
};

export const triggerBusExpiryCheckApi = async () => {
  const response = await api.post("/buses/expiry-alerts/run-check");
  return response.data;
};

export const sendBusExpiryEmailApi = async (busId, data) => {
  const response = await api.post(`/buses/${busId}/documents/send-expiry-email`, data);
  return response.data;
};

export const sendEmailToBusProviderApi = async (id, data) => {
  const response = await api.post(`/buses/requests/${id}/send-email`, data);
  return response.data;
};

// ── Notifications API Helpers ──────────────────────────────────────────────
export const getNotificationsApi = async () => {
  const response = await api.get("/notifications");
  return response.data;
};

export const markNotificationReadApi = async (id) => {
  const response = await api.patch(`/notifications/${id}/read`);
  return response.data;
};

export const markAllNotificationsReadApi = async () => {
  const response = await api.patch("/notifications/read-all");
  return response.data;
};

export const getBusStopLocationsApi = async () => {
  const response = await api.get("/bus-stops/locations");
  return response.data;
};

export const checkStopCodeApi = async (code, excludeId = null) => {
  const params = { code };
  if (excludeId) params.excludeId = excludeId;
  const response = await api.get("/bus-stops/code-available", { params });
  return response.data;
};

export const getBusStopsApi = async (params = {}) => {
  const response = await api.get("/bus-stops", { params });
  return response.data;
};

export const createBusStopApi = async (data) => {
  const response = await api.post("/bus-stops", data);
  return response.data;
};

export const updateBusStopApi = async (id, data) => {
  const response = await api.put(`/bus-stops/${id}`, data);
  return response.data;
};

export const deleteBusStopApi = async (id) => {
  const response = await api.delete(`/bus-stops/${id}`);
  return response.data;
};

export const confirmBusStopApi = async (id) => {
  const response = await api.patch(`/bus-stops/${id}/confirm`);
  return response.data;
};

export const reviewBusStopApi = async (id, data) => {
  const response = await api.patch(`/bus-stops/${id}/review`, data);
  return response.data;
};


