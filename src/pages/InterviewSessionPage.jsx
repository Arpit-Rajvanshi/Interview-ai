import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Brain, Zap, Send, ChevronRight, AlertCircle, BarChart3, Target, Activity, MessageSquare, Mic, MicOff, History } from 'lucide-react';
import useStore from '../store/useStore';
import { generateQuestion, submitAnswer, getSessionAgentLogs, openAgentStream } from '../api/client';
import toast from 'react-hot-toast';

// ─── Score Ring ───────────────────────────────────────────────────────────────
function ScoreRing({ score, label, color }) {
  const r = 28; const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ position: 'relative', width: 70, height: 70, margin: '0 auto 6px' }}>
        <svg width="70" height="70" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="35" cy="35" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="4" />
          <motion.circle
            cx="35" cy="35" r={r} fill="none"
            stroke={color} strokeWidth="4"
            strokeDasharray={c} strokeLinecap="round"
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1, ease: 'easeOut' }}
          />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>{score}</span>
        </div>
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>{label}</div>
    </div>
  );
}

// ─── Typewriter Text Component ────────────────────────────────────────────────
function TypewriterText({ text, speed = 10, onComplete }) {
  const [displayedText, setDisplayedText] = useState('');
  
  useEffect(() => {
    setDisplayedText('');
    let index = 0;
    const interval = setInterval(() => {
      if (index < text.length) {
        setDisplayedText((prev) => prev + text.charAt(index));
        index++;
      } else {
        clearInterval(interval);
        if (onComplete) onComplete();
      }
    }, speed);
    return () => clearInterval(interval);
  }, [text, speed]);

  return (
    <span>
      {displayedText}
      {displayedText.length < text.length && (
        <span
          className="typewriter-cursor"
          style={{
            display: 'inline-block',
            width: 3,
            height: 15,
            background: 'var(--accent-violet)',
            marginLeft: 3,
            animation: 'pulse 1s infinite'
          }}
        />
      )}
    </span>
  );
}

// ─── AI Sidebar with Tabbed Agent Panel & Stats ───────────────────────────────
function AISidebar({ store, agentLogs, activeAgentName }) {
  const { currentTopic, difficultyLevel, memoryDepth, getOverallScore, getTopWeaknesses, questions, evaluations, interviewPhase } = store;
  const overallScore = getOverallScore();
  const weaknesses = getTopWeaknesses();
  const progress = Math.min(100, (questions.length / 10) * 100);
  
  const [activeTab, setActiveTab] = useState('agents'); // agents | stats

  const agentsList = [
    { name: "Resume Intelligence Agent", label: "Resume Intel", icon: "🔍", color: "#3b82f6" },
    { name: "Candidate Profiling Agent", label: "Profiler", icon: "📋", color: "#10b981" },
    { name: "Interview Orchestrator", label: "Orchestrator", icon: "🧠", color: "#8b5cf6" },
    { name: "Adaptive Questioning Agent", label: "Questioner", icon: "⚡", color: "#ec4899" },
    { name: "Memory & Conversation Agent", label: "Memory", icon: "💾", color: "#f59e0b" },
    { name: "Technical Evaluation Agent", label: "Evaluator", icon: "⚖️", color: "#06b6d4" },
    { name: "Weakness Detection Agent", label: "Weakness Intel", icon: "🎯", color: "#ef4444" },
    { name: "Analytics & Insights Agent", label: "Analytics", icon: "📊", color: "#6366f1" }
  ];

  return (
    <div style={{ width: 280, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Sidebar Tabs */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: 10,
        padding: 3
      }}>
        <button
          onClick={() => setActiveTab('agents')}
          style={{
            padding: '8px 0',
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            background: activeTab === 'agents' ? 'rgba(139,92,246,0.15)' : 'transparent',
            color: activeTab === 'agents' ? 'var(--accent-violet)' : 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            transition: 'all 0.2s'
          }}
        >
          <Activity size={12} /> Agent Panel
        </button>
        <button
          onClick={() => setActiveTab('stats')}
          style={{
            padding: '8px 0',
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            background: activeTab === 'stats' ? 'rgba(139,92,246,0.15)' : 'transparent',
            color: activeTab === 'stats' ? 'var(--accent-violet)' : 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            transition: 'all 0.2s'
          }}
        >
          <BarChart3 size={12} /> Stats & Progress
        </button>
      </div>

      {activeTab === 'agents' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Agent Collaboration Board */}
          <div className="glass-card" style={{ padding: '16px 18px' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.08em', marginBottom: 12 }}>
              PANEL MEMBERS COLLABORATING
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {agentsList.map((agent) => {
                const isActive = activeAgentName === agent.name;
                return (
                  <div
                    key={agent.name}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: isActive ? `${agent.color}15` : 'rgba(255,255,255,0.02)',
                      border: isActive ? `1px solid ${agent.color}50` : '1px solid rgba(255,255,255,0.05)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      position: 'relative',
                      boxShadow: isActive ? `0 0 10px ${agent.color}10` : 'none',
                      transition: 'all 0.3s'
                    }}
                  >
                    <span style={{ fontSize: 14 }}>{agent.icon}</span>
                    <span style={{
                      fontSize: 11,
                      fontWeight: isActive ? 700 : 500,
                      color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)'
                    }}>
                      {agent.label}
                    </span>
                    {isActive && (
                      <span style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: '#10b981',
                        boxShadow: '0 0 6px #10b981',
                        animation: 'pulse 1.5s infinite'
                      }} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Real-time Thought Feed */}
          <div className="glass-card" style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.08em', display: 'flex', alignItems: 'center', gap: 6 }}>
              <MessageSquare size={12} /> AGENT REASONING LOGS
            </div>
            
            <div style={{
              maxHeight: 250,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              paddingRight: 4
            }}>
              {agentLogs.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>
                  No agent logs recorded yet in this session.
                </div>
              ) : (
                agentLogs.slice().reverse().map((log) => (
                  <div
                    key={log.id}
                    style={{
                      padding: 10,
                      background: 'rgba(255,255,255,0.02)',
                      borderRadius: 8,
                      borderLeft: `2px solid ${agentsList.find(a => a.name === log.agent_name)?.color || 'var(--accent-violet)'}`
                    }}
                  >
                    <div style={{ display: 'flex', justifyItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {log.agent_name.replace(" Agent", "")}
                      </span>
                      <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                        {log.action}
                      </span>
                    </div>
                    <p style={{ fontSize: 11, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                      {log.message}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* AI Status */}
          <div className="glass-card" style={{ padding: '16px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <div style={{
                width: 8, height: 8, borderRadius: '50%',
                background: interviewPhase === 'active' ? '#10b981' : '#f59e0b',
                boxShadow: `0 0 8px ${interviewPhase === 'active' ? '#10b981' : '#f59e0b'}`,
                animation: 'pulse 2s infinite',
              }} />
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '0.04em' }}>
                SESSION DETAILS
              </span>
            </div>

            {[
              { label: 'Current Topic', value: currentTopic || '—' },
              { label: 'Difficulty', value: difficultyLevel || 'Adaptive' },
              { label: 'Context Depth', value: `${memoryDepth} exchanges` },
              { label: 'Avg Score', value: overallScore > 0 ? `${overallScore}/100` : '—' },
            ].map(({ label, value }) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</span>
                <span style={{ fontSize: 12, color: 'var(--text-primary)', fontWeight: 600 }}>{value}</span>
              </div>
            ))}
          </div>

          {/* Progress */}
          <div className="glass-card" style={{ padding: '16px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>Interview Progress</span>
              <span style={{ fontSize: 12, color: 'var(--accent-violet)' }}>{questions.length}/10</span>
            </div>
            <div className="score-bar" style={{ height: 6 }}>
              <motion.div
                className="score-fill-violet"
                animate={{ width: `${progress}%` }}
                style={{ height: '100%' }}
                transition={{ duration: 0.5 }}
              />
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
              {10 - questions.length} questions remaining
            </div>
          </div>

          {/* Weak Concepts */}
          {weaknesses.length > 0 && (
            <div className="glass-card" style={{ padding: '16px 18px' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#f43f5e', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertCircle size={12} /> WEAK CONCEPTS
              </div>
              {weaknesses.map((w) => (
                <div key={w} style={{
                  padding: '5px 10px', marginBottom: 6,
                  background: 'rgba(244,63,94,0.08)',
                  border: '1px solid rgba(244,63,94,0.15)',
                  borderRadius: 6,
                  fontSize: 12, color: '#fb7185',
                }}>
                  {w}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* View Analytics */}
      {evaluations.length >= 2 && (
        <button
          className="btn-ghost"
          style={{ width: '100%', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
          onClick={() => window.location.assign('/dashboard')}
        >
          <BarChart3 size={14} /> View Analytics
        </button>
      )}
    </div>
  );
}

// ─── Evaluation Panel ─────────────────────────────────────────────────────────
function EvaluationPanel({ evaluation }) {
  if (!evaluation) return null;
  const { scores, feedback, weak_concepts, overall_score } = evaluation;
  const scoreColors = {
    technical_accuracy: '#8b5cf6',
    clarity: '#06b6d4',
    depth: '#10b981',
    confidence: '#f59e0b',
    architecture_understanding: '#ec4899',
    tradeoff_reasoning: '#f97316'
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card"
      style={{ padding: '20px 24px', border: '1px solid rgba(139,92,246,0.2)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Zap size={14} color="var(--accent-violet)" /> AI Evaluation
        </div>
        <div style={{
          padding: '4px 12px',
          background: overall_score >= 75 ? 'rgba(16,185,129,0.15)' : 'rgba(244,63,94,0.1)',
          border: `1px solid ${overall_score >= 75 ? 'rgba(16,185,129,0.3)' : 'rgba(244,63,94,0.2)'}`,
          borderRadius: 100,
          fontSize: 12, fontWeight: 700,
          color: overall_score >= 75 ? '#10b981' : '#f43f5e',
        }}>
          {overall_score}/100
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-around', marginBottom: 18 }}>
        {Object.entries(scores).map(([key, val]) => (
          <ScoreRing
            key={key}
            score={val}
            label={key.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase()).split(' ')[0]}
            color={scoreColors[key] || '#8b5cf6'}
          />
        ))}
      </div>

      {feedback && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ padding: '10px 14px', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 8, fontSize: 13, color: '#6ee7b7' }}>
            ✓ {feedback.strengths}
          </div>
          <div style={{ padding: '10px 14px', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 8, fontSize: 13, color: '#fcd34d' }}>
            ⚡ {feedback.improvements}
          </div>
          {feedback.tip && (
            <div style={{ padding: '10px 14px', background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 8, fontSize: 12, color: '#c4b5fd' }}>
              💡 {feedback.tip}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

// ─── Main Interview Page ──────────────────────────────────────────────────────
export default function InterviewSessionPage() {
  const navigate = useNavigate();
  const store = useStore();
  const { sessionId, candidateProfile, questions, answers, evaluations, followup,
    addQuestion, addAnswer, addEvaluation, setWeaknessMap, setFollowup,
    setIsGeneratingQuestion, setIsEvaluating, setMemoryDepth, setInterviewPhase,
    interviewPhase, isGeneratingQuestion, isEvaluating } = store;

  const [answer, setAnswer] = useState('');
  const [currentEval, setCurrentEval] = useState(null);
  const [currentFollowup, setCurrentFollowup] = useState(null);
  const [showFollowup, setShowFollowup] = useState(false);
  
  // Real-time multi-agent metrics
  const [agentLogs, setAgentLogs] = useState([]);
  const [activeAgent, setActiveAgent] = useState(null);
  const [simulatedActiveAgent, setSimulatedActiveAgent] = useState(null);
  const [typingComplete, setTypingComplete] = useState(false);

  // Voice input state
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);
  const sseSourceRef = useRef(null);

  const currentQuestion = questions[questions.length - 1];
  const questionIndex = questions.length - 1;
  const hasSession = !!sessionId;

  // SSE: open real-time agent stream instead of polling
  useEffect(() => {
    if (!sessionId || interviewPhase !== 'active') return;

    // Seed existing logs via REST once
    getSessionAgentLogs(sessionId)
      .then(res => setAgentLogs(res.data))
      .catch(() => {});

    // Then open SSE for live events
    const source = openAgentStream(
      sessionId,
      (event) => {
        setActiveAgent(event.sender);
        // Append as a pseudo-log entry for the sidebar
        if (event.event_type === 'agent_thinking' || event.message) {
          setAgentLogs(prev => {
            const exists = prev.some(l => l.id === `sse-${event.timestamp}`);
            if (exists) return prev;
            return [...prev, {
              id: `sse-${event.timestamp}`,
              agent_name: event.sender,
              action: event.event_type,
              message: event.message,
              data: event.data,
              created_at: event.timestamp,
            }];
          });
        }
      },
      () => { /* SSE closed — silently reconnect on next action */ }
    );
    sseSourceRef.current = source;
    return () => { source.close(); sseSourceRef.current = null; };
  }, [sessionId, interviewPhase]);

  // Fallback: fetch logs after each action completes
  const fetchLogs = useCallback(async () => {
    if (!sessionId) return;
    try {
      const res = await getSessionAgentLogs(sessionId);
      setAgentLogs(res.data);
      if (res.data.length > 0) setActiveAgent(res.data[res.data.length - 1].agent_name);
    } catch (e) { console.warn('fetchLogs error:', e); }
  }, [sessionId]);

  // Simulate active agent sequencing when generating/evaluating
  useEffect(() => {
    let interval;
    if (isGeneratingQuestion) {
      const sequence = ["Interview Orchestrator", "Memory & Conversation Agent", "Adaptive Questioning Agent"];
      let step = 0;
      setSimulatedActiveAgent(sequence[0]);
      interval = setInterval(() => {
        step = (step + 1) % sequence.length;
        setSimulatedActiveAgent(sequence[step]);
      }, 1500);
    } else if (isEvaluating) {
      const sequence = ["Technical Evaluation Agent", "Weakness Detection Agent", "Analytics & Insights Agent"];
      let step = 0;
      setSimulatedActiveAgent(sequence[0]);
      interval = setInterval(() => {
        step = (step + 1) % sequence.length;
        setSimulatedActiveAgent(sequence[step]);
      }, 1500);
    } else {
      setSimulatedActiveAgent(null);
    }
    return () => clearInterval(interval);
  }, [isGeneratingQuestion, isEvaluating]);

  // Synchronize local states when session is loaded or resumed
  useEffect(() => {
    if (questions.length > 0) {
      const qIdx = questions.length - 1;
      const existingAnswer = answers[qIdx];
      const existingEval = evaluations[qIdx];
      
      if (existingAnswer) {
        setAnswer(existingAnswer);
      } else {
        setAnswer('');
      }

      if (existingEval) {
        setCurrentEval(existingEval);
        setTypingComplete(true);
      } else {
        setCurrentEval(null);
        setTypingComplete(true); // Don't typewriter old questions
      }
    } else {
      setAnswer('');
      setCurrentEval(null);
      setTypingComplete(false);
    }
  }, [sessionId, questions, answers, evaluations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [questions, currentEval, currentFollowup, showFollowup]);

  const startInterview = async () => {
    if (!hasSession) {
      toast.error('Please upload your resume first to personalize the interview.');
      setTimeout(() => navigate('/upload'), 1500);
      return;
    }
    setInterviewPhase('active');
    await fetchNextQuestion();
  };

  // ── Voice Input (Web Speech API) ──
  const handleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error('Voice input is not supported in this browser. Try Chrome.');
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    let finalTranscript = answer;
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalTranscript += ' ' + t;
        else interim = t;
      }
      setAnswer((finalTranscript + ' ' + interim).trim());
    };
    recognition.onerror = (e) => {
      console.warn('Speech error:', e.error);
      setIsListening(false);
    };
    recognition.onend = () => {
      setAnswer(finalTranscript.trim());
      setIsListening(false);
    };
    recognition.start();
  };

  const fetchNextQuestion = async () => {
    setIsGeneratingQuestion(true);
    setCurrentEval(null);
    setCurrentFollowup(null);
    setShowFollowup(false);
    setTypingComplete(false);
    setAnswer('');
    try {
      const res = await generateQuestion(sessionId);
      addQuestion(res.data.question);
      setMemoryDepth(questions.length + 1);
      fetchLogs();
    } catch {
      toast.error('Failed to generate question. Retrying...');
    } finally {
      setIsGeneratingQuestion(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!answer.trim()) {
      toast.error('Please provide an answer before submitting.');
      return;
    }
    setIsEvaluating(true);
    addAnswer(answer);
    try {
      const res = await submitAnswer(sessionId, answer, questionIndex);
      const { evaluation, followup: fu, weakness_map } = res.data;
      if (evaluation) {
        addEvaluation(evaluation);
        setCurrentEval(evaluation);
        setWeaknessMap(weakness_map || {});
      }
      if (fu) {
        setCurrentFollowup(fu);
        setTimeout(() => setShowFollowup(true), 1200);
      }
      fetchLogs();
    } catch {
      toast.error('Evaluation failed. Please try again.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleNextQuestion = () => {
    if (questions.length >= 10) {
      setInterviewPhase('complete');
      navigate('/dashboard');
      return;
    }
    fetchNextQuestion();
  };

  const activeAgentName = simulatedActiveAgent || activeAgent;

  // ── Pre-session (no session) ──
  if (!hasSession) {
    return (
      <div style={{ padding: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card" style={{ padding: '48px', textAlign: 'center', maxWidth: 480 }}>
          <div style={{ fontSize: 48, marginBottom: 20 }}>🤖</div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 12 }}>No session detected</h2>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 24 }}>Upload your resume first so the AI can personalize questions based on your skills and experience.</p>
          <button className="btn-primary" onClick={() => navigate('/upload')}>Upload Resume First</button>
        </motion.div>
      </div>
    );
  }

  // ── Idle (session exists but not started) ──
  if (interviewPhase === 'idle') {
    return (
      <div style={{ padding: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card gradient-border" style={{ padding: '48px', textAlign: 'center', maxWidth: 520 }}>
          <div style={{ fontSize: 48, marginBottom: 20 }}>🎯</div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 100, fontSize: 12, color: '#10b981', marginBottom: 16 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} />
            Profile Ready · {candidateProfile?.career_focus}
          </div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 12, letterSpacing: '-0.03em' }}>Ready to begin your AI interview?</h2>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 28 }}>
            The AI panel will ask up to 10 adaptive questions. Inter-agent messages and decision thoughts will be logged live during your session.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 28, textAlign: 'left' }}>
            {['Multi-Agent Orchestration', 'Semantic Project Memory', 'Trade-off Assessments', 'Exaggeration Claims Audits'].map(f => (
              <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-secondary)' }}>
                <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent-violet)' }} />{f}
              </div>
            ))}
          </div>
          <button className="btn-primary" style={{ width: '100%', fontSize: 15, padding: '14px' }} onClick={startInterview}>
            <Zap size={16} style={{ display: 'inline', marginRight: 6 }} />
            Begin Interview Session
          </button>
        </motion.div>
      </div>
    );
  }

  // ── Active Interview ──
  return (
    <div style={{ padding: '24px 32px', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981' }} />
            <span style={{ fontSize: 12, fontWeight: 700, color: '#10b981', letterSpacing: '0.06em' }}>LIVE SESSION</span>
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            AI Panel Interview · {candidateProfile?.career_focus}
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-ghost" style={{ fontSize: 13, padding: '8px 16px' }} onClick={() => navigate('/history')}>
            <History size={14} style={{ display: 'inline', marginRight: 4 }} />History
          </button>
          <button className="btn-ghost" style={{ fontSize: 13, padding: '8px 16px' }} onClick={() => navigate('/dashboard')}>
            <BarChart3 size={14} style={{ display: 'inline', marginRight: 4 }} />View Analytics
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
        {/* Main Panel */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Question */}
          <AnimatePresence mode="wait">
            {isGeneratingQuestion ? (
              <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="glass-card" style={{ padding: '28px 32px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(139,92,246,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Brain size={16} color="var(--accent-violet)" />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-violet)' }}>
                    Orchestrator and Questioner Agents are collaborating...
                  </span>
                </div>
                <div className="thinking-dots"><span /><span /><span /></div>
              </motion.div>
            ) : currentQuestion ? (
              <motion.div key={currentQuestion.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="interview-message-ai">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, #7c3aed, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Brain size={15} color="white" />
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>InterviewIQ AI Panel</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{currentQuestion.topic} · {currentQuestion.difficulty}</div>
                  </div>
                  <div style={{ marginLeft: 'auto', padding: '3px 10px', background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 100, fontSize: 11, fontWeight: 600, color: 'var(--accent-violet)' }}>
                    Q{questions.length}
                  </div>
                </div>
                <p style={{ fontSize: 16, color: 'var(--text-primary)', lineHeight: 1.65, fontWeight: 500 }}>
                  <TypewriterText text={currentQuestion.text} speed={8} onComplete={() => setTypingComplete(true)} />
                </p>
                {typingComplete && currentQuestion.why_generated && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    style={{
                      marginTop: 14,
                      padding: '10px 14px',
                      background: 'rgba(255,255,255,0.03)',
                      borderLeft: '2px solid var(--accent-violet)',
                      borderRadius: '0 8px 8px 0',
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      lineHeight: 1.5,
                    }}
                  >
                    <span style={{ fontWeight: 700, color: 'var(--accent-violet)', marginRight: 4 }}>💡 WHY GENERATED:</span>
                    {currentQuestion.why_generated}
                  </motion.div>
                )}
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Follow-up question */}
          <AnimatePresence>
            {showFollowup && currentFollowup && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="interview-message-ai" style={{ borderColor: 'rgba(6,182,212,0.2)', background: 'rgba(6,182,212,0.04)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <div style={{ width: 20, height: 20, borderRadius: 5, background: 'rgba(6,182,212,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10 }}>🔍</div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-cyan)', letterSpacing: '0.06em' }}>ADAPTIVE FOLLOW-UP</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>· based on {(currentFollowup.based_on || []).join(', ')}</span>
                </div>
                <p style={{ fontSize: 14, color: 'var(--text-primary)', lineHeight: 1.6 }}>{currentFollowup.text}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Evaluation */}
          <AnimatePresence>
            {currentEval && <EvaluationPanel evaluation={currentEval} />}
          </AnimatePresence>

          {/* Answer Input */}
          {currentQuestion && !isEvaluating && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>YOUR ANSWER</span>
                {!currentEval && (
                  <button
                    onClick={handleVoiceInput}
                    title={isListening ? 'Stop recording' : 'Speak your answer'}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 5,
                      padding: '5px 12px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                      background: isListening ? 'rgba(244,63,94,0.15)' : 'rgba(139,92,246,0.1)',
                      color: isListening ? '#f43f5e' : 'var(--accent-violet)',
                      transition: 'all 0.2s',
                    }}
                  >
                    {isListening ? <MicOff size={13} /> : <Mic size={13} />}
                    {isListening ? 'Stop' : 'Voice Input'}
                    {isListening && <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#f43f5e', animation: 'pulse 1s infinite' }} />}
                  </button>
                )}
              </div>
              <textarea
                ref={textareaRef}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type your answer here, or use Voice Input above. The AI evaluates depth, clarity, and accuracy."
                disabled={!!currentEval}
                rows={5}
                style={{
                  width: '100%', padding: '14px', borderRadius: 10,
                  background: isListening ? 'rgba(139,92,246,0.04)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${isListening ? 'rgba(139,92,246,0.3)' : 'rgba(255,255,255,0.08)'}`,
                  color: 'var(--text-primary)', fontSize: 14, lineHeight: 1.6,
                  resize: 'vertical', outline: 'none', fontFamily: 'inherit',
                  opacity: currentEval ? 0.6 : 1, transition: 'border 0.2s, background 0.2s',
                }}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !currentEval) handleSubmitAnswer(); }}
              />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {answer.split(/\s+/).filter(Boolean).length} words · Ctrl+Enter to submit
                </span>
                {!currentEval ? (
                  <button
                    className="btn-primary"
                    style={{ padding: '10px 24px', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}
                    onClick={handleSubmitAnswer}
                    disabled={isEvaluating || !answer.trim()}
                  >
                    <Send size={14} />Submit Answer
                  </button>
                ) : (
                  <button
                    className="btn-primary"
                    style={{ padding: '10px 24px', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, background: 'linear-gradient(135deg, #059669, #10b981)' }}
                    onClick={handleNextQuestion}
                  >
                    Next Question <ChevronRight size={14} />
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {/* Evaluating state */}
          {isEvaluating && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card" style={{ padding: '20px 24px', textAlign: 'center' }}>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
                Technical Evaluation and Weakness Detection Agents are analyzing your answer...
              </div>
              <div className="thinking-dots"><span /><span /><span /></div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Right Sidebar */}
        <AISidebar
          store={store}
          agentLogs={agentLogs}
          activeAgentName={activeAgentName}
        />
      </div>
    </div>
  );
}
