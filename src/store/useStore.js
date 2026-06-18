import { create } from 'zustand';

const useStore = create((set, get) => ({
  // Authentication state
  token: localStorage.getItem('iq_token') || null,
  user: null,

  // Session state
  sessionId: null,
  candidateProfile: null,
  parsedResume: null,
  uploadProgress: 0,
  isUploading: false,
  isParsing: false,

  // Interview state
  questions: [],
  currentQuestionIndex: 0,
  answers: [],
  evaluations: [],
  weaknessMap: {},
  followup: null,
  isGeneratingQuestion: false,
  isEvaluating: false,
  memoryDepth: 0,
  currentTopic: null,
  difficultyLevel: 'Adaptive',
  interviewPhase: 'idle', // idle | active | complete

  // Dashboard state
  dashboardData: null,
  isLoadingDashboard: false,

  // Agentic state — SSE live events
  agentEvents: [],

  // UI state
  theme: 'dark',
  sidebarOpen: true,

  // ─── Actions ──────────────────────────────────────────────────────────────
  setToken: (token) => {
    if (token) {
      localStorage.setItem('iq_token', token);
    } else {
      localStorage.removeItem('iq_token');
    }
    set({ token });
  },
  setUser: (user) => set({ user }),
  logout: () => {
    localStorage.removeItem('iq_token');
    set({ token: null, user: null });
  },

  setSession: (sessionId, profile, resume) => set({
    sessionId,
    candidateProfile: profile,
    parsedResume: resume,
  }),

  setUploadProgress: (progress) => set({ uploadProgress: progress }),
  setIsUploading: (v) => set({ isUploading: v }),
  setIsParsing: (v) => set({ isParsing: v }),

  addQuestion: (question) => set((state) => ({
    questions: [...state.questions, question],
    currentTopic: question.topic,
    difficultyLevel: question.difficulty || 'Adaptive',
  })),

  setCurrentQuestionIndex: (idx) => set({ currentQuestionIndex: idx }),

  addAnswer: (answer) => set((state) => ({
    answers: [...state.answers, answer],
  })),

  addEvaluation: (evaluation) => set((state) => ({
    evaluations: [...state.evaluations, evaluation],
  })),

  setWeaknessMap: (map) => set({ weaknessMap: map }),

  setFollowup: (followup) => set({ followup }),

  setIsGeneratingQuestion: (v) => set({ isGeneratingQuestion: v }),
  setIsEvaluating: (v) => set({ isEvaluating: v }),

  setMemoryDepth: (depth) => set({ memoryDepth: depth }),

  setInterviewPhase: (phase) => set({ interviewPhase: phase }),

  setDashboardData: (data) => set({ dashboardData: data }),
  setIsLoadingDashboard: (v) => set({ isLoadingDashboard: v }),

  getOverallScore: () => {
    const evaluations = get().evaluations;
    if (!evaluations.length) return 0;
    const total = evaluations.reduce((sum, ev) => sum + (ev.overall_score || 0), 0);
    return Math.round(total / evaluations.length);
  },

  getTopWeaknesses: () => {
    const map = get().weaknessMap;
    return Object.entries(map)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 4)
      .map(([concept]) => concept);
  },

  resetInterview: () => set({
    sessionId: null,
    candidateProfile: null,
    parsedResume: null,
    questions: [],
    currentQuestionIndex: 0,
    answers: [],
    evaluations: [],
    weaknessMap: {},
    followup: null,
    memoryDepth: 0,
    currentTopic: null,
    interviewPhase: 'idle',
    uploadProgress: 0,
  }),

  hydrateSession: (data) => set({
    sessionId: data.session_id,
    candidateProfile: data.candidate_profile,
    questions: data.questions || [],
    currentQuestionIndex: data.questions && data.questions.length > 0 ? data.questions.length - 1 : 0,
    answers: data.answers || [],
    evaluations: data.evaluations || [],
    weaknessMap: data.weakness_map || {},
    interviewPhase: data.status === 'complete' ? 'complete' : data.questions && data.questions.length > 0 ? 'active' : 'idle',
    memoryDepth: data.questions ? data.questions.length : 0,
    currentTopic: data.questions && data.questions.length > 0 ? data.questions[data.questions.length - 1].topic : null,
    difficultyLevel: data.questions && data.questions.length > 0 ? data.questions[data.questions.length - 1].difficulty : 'Adaptive',
  }),
}));

if (typeof window !== 'undefined') {
  window.__store__ = useStore;
}

export default useStore;
