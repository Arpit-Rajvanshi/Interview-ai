import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  timeout: 30000,
});

// Request interceptor
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('iq_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor with retry logic
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    if (response?.status === 500 && !config._retry) {
      config._retry = true;
      await new Promise((r) => setTimeout(r, 1000));
      return api(config);
    }
    throw error;
  }
);

export const uploadResume = (file, onProgress) => {
  const form = new FormData();
  form.append('file', file);
  return api.post('/upload-resume', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => onProgress && onProgress(Math.round((e.loaded / e.total) * 100)),
  });
};

export const generateQuestion = (sessionId) =>
  api.post('/generate-question', { session_id: sessionId });

export const submitAnswer = (sessionId, answer, questionIndex) =>
  api.post('/submit-answer', { session_id: sessionId, answer, question_index: questionIndex });

export const getSessionFeedback = (sessionId) =>
  api.get(`/session-feedback/${sessionId}`);

export const getDashboardAnalytics = () =>
  api.get('/dashboard-analytics');

export const getSessionStatus = (sessionId) =>
  api.get(`/session/${sessionId}/status`);

export const registerUser = (email, password) =>
  api.post('/auth/register', { email, password });

export const loginUser = (email, password) =>
  api.post('/auth/login', { email, password });

export default api;
