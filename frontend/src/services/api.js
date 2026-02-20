import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/admin/login', credentials),
  logout: () => {
    localStorage.removeItem('token');
  }
};

// Stats API
export const statsAPI = {
  getStats: () => api.get('/admin/stats'),
  getHealth: () => api.get('/admin/health'),
  resetAnalytics: () => api.post('/admin/analytics/reset')
};

// Rules API
export const rulesAPI = {
  listRules: (type = null) => api.get('/admin/rules', { params: { type } }),
  getRule: (type, identifier) => api.get(`/admin/rules/${type}/${identifier}`),
  createRule: (data) => api.post('/admin/rules', data),
  deleteRule: (type, identifier) => api.delete(`/admin/rules/${type}/${identifier}`)
};

// State API
export const stateAPI = {
  getState: (type, key) => api.get(`/admin/state/${type}/${key}`),
  reset: (type, key) => api.post(`/admin/reset/${type}/${key}`)
};

// Config API
export const configAPI = {
  getConfig: () => api.get('/admin/config'),
  clearCache: () => api.post('/admin/config/cache/clear')
};

export default api;
