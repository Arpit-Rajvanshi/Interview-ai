import axios from 'axios';

const BASE_URL = '/api/v1';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 120000, // 2 minutes — AI calls can be slow
});

// Request interceptor — attach JWT
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('iq_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor — auto-retry once on 500
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    if (response?.status === 500 && !config._retry) {
      config._retry = true;
      await new Promise((r) => setTimeout(r, 1500));
      return api(config);
    }
    throw error;
  }
);

// ── Resume ──────────────────────────────────────────────────────────────────
export const uploadResume = (file, onProgress) => {
  const form = new FormData();
  form.append('file', file);
  return api.post('/upload-resume', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) =>
      onProgress && onProgress(Math.round((e.loaded / e.total) * 100)),
  });
};

// ── Interview flow ───────────────────────────────────────────────────────────
export const generateQuestion = (sessionId) =>
  api.post('/generate-question', { session_id: sessionId });

export const submitAnswer = (sessionId, answer, questionIndex) =>
  api.post('/submit-answer', { session_id: sessionId, answer, question_index: questionIndex });

// ── Feedback & Analytics ─────────────────────────────────────────────────────
export const getSessionFeedback = (sessionId) =>
  api.get(`/session-feedback/${sessionId}`);

export const getDashboardAnalytics = () => api.get('/dashboard-analytics');

// ── Session ──────────────────────────────────────────────────────────────────
export const getSessionStatus = (sessionId) =>
  api.get(`/session/${sessionId}/status`);

export const getSessionAgentLogs = (sessionId) =>
  api.get(`/session/${sessionId}/agent-logs`);

export const listSessions = () => api.get('/sessions');

// ── Auth ─────────────────────────────────────────────────────────────────────
export const registerUser = (email, password) =>
  api.post('/auth/register', { email, password });

export const loginUser = (email, password) =>
  api.post('/auth/login', { email, password });

// ── SSE: Real-Time Agent Event Stream ────────────────────────────────────────
/**
 * Opens a Server-Sent Event connection to stream live agent thoughts.
 *
 * @param {string} sessionId
 * @param {(event: object) => void} onEvent  — called with parsed event data
 * @param {() => void} onError               — called on connection error
 * @returns {EventSource}                    — call .close() to disconnect
 */
export const openAgentStream = (sessionId, onEvent, onError) => {
  const url = `${BASE_URL}/session/${sessionId}/stream`;
  const source = new EventSource(url);

  source.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data);
      if (data.event_type !== 'heartbeat') {
        onEvent(data);
      }
    } catch (err) {
      console.warn('[SSE] Parse error:', err);
    }
  };

  source.onerror = (err) => {
    console.error('[SSE] Connection error:', err);
    if (onError) onError(err);
    source.close();
  };

  return source;
};

export default api;
