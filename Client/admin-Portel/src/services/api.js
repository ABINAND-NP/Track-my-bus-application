import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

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


