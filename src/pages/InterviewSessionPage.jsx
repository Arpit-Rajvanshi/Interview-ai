import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Brain, Zap, Send, ChevronRight, AlertCircle, BarChart3, Target } from 'lucide-react';
import useStore from '../store/useStore';
import { generateQuestion, submitAnswer } from '../api/client';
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

// ─── AI Sidebar ───────────────────────────────────────────────────────────────
function AISidebar({ store }) {
  const { currentTopic, difficultyLevel, memoryDepth, getOverallScore, getTopWeaknesses, questions, evaluations, interviewPhase } = store;
  const overallScore = getOverallScore();
  const weaknesses = getTopWeaknesses();
  const progress = Math.min(100, (questions.length / 10) * 100);

  return (
    <div style={{ width: 260, display: 'flex', flexDirection: 'column', gap: 14 }}>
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
            AI ORCHESTRATOR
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

      {/* Memory Status */}
      <div className="glass-card" style={{ padding: '14px 18px', background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.15)' }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-violet)', marginBottom: 8, letterSpacing: '0.06em' }}>
          CONTEXT MEMORY
        </div>
        {['Resume Skills Loaded', 'Sliding Window Active', 'Weakness Tracker ON', 'Adaptive Mode ON'].map((item, i) => (
          <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}>
            <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#10b981', flexShrink: 0 }} />
            <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{item}</span>
          </div>
        ))}
      </div>

      {/* View Analytics */}
      {evaluations.length >= 2 && (
        <button
          className="btn-ghost"
          style={{ width: '100%', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
          onClick={() => useNavigate && window.location.assign('/dashboard')}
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
  const scoreColors = { technical_accuracy: '#8b5cf6', clarity: '#06b6d4', depth: '#10b981', confidence: '#f59e0b' };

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
            color={scoreColors[key]}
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
  const { sessionId, candidateProfile, questions, evaluations, followup,
    addQuestion, addAnswer, addEvaluation, setWeaknessMap, setFollowup,
    setIsGeneratingQuestion, setIsEvaluating, setMemoryDepth, setInterviewPhase,
    interviewPhase, isGeneratingQuestion, isEvaluating } = store;

  const [answer, setAnswer] = useState('');
  const [currentEval, setCurrentEval] = useState(null);
  const [currentFollowup, setCurrentFollowup] = useState(null);
  const [showFollowup, setShowFollowup] = useState(false);
  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);

  const currentQuestion = questions[questions.length - 1];
  const questionIndex = questions.length - 1;
  const hasSession = !!sessionId;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [questions, currentEval, currentFollowup]);

  const startInterview = async () => {
    if (!hasSession) {
      toast.error('Please upload your resume first to personalize the interview.');
      setTimeout(() => navigate('/upload'), 1500);
      return;
    }
    setInterviewPhase('active');
    await fetchNextQuestion();
  };

  const fetchNextQuestion = async () => {
    setIsGeneratingQuestion(true);
    setCurrentEval(null);
    setCurrentFollowup(null);
    setShowFollowup(false);
    setAnswer('');
    try {
      const res = await generateQuestion(sessionId);
      addQuestion(res.data.question);
      setMemoryDepth(questions.length + 1);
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
            The AI will ask up to 10 adaptive questions based on your resume. Follow-up questions adapt to your answers in real time.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 28, textAlign: 'left' }}>
            {['Adaptive difficulty', 'Context memory active', 'Real-time evaluation', 'Weakness detection'].map(f => (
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
            AI Interview · {candidateProfile?.career_focus}
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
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
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-violet)' }}>AI is generating your question...</span>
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
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>InterviewIQ AI</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{currentQuestion.topic} · {currentQuestion.difficulty}</div>
                  </div>
                  <div style={{ marginLeft: 'auto', padding: '3px 10px', background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 100, fontSize: 11, fontWeight: 600, color: 'var(--accent-violet)' }}>
                    Q{questions.length}
                  </div>
                </div>
                <p style={{ fontSize: 16, color: 'var(--text-primary)', lineHeight: 1.65, fontWeight: 500 }}>
                  {currentQuestion.text}
                </p>
                {currentQuestion.why_generated && (
                  <div style={{
                    marginTop: 14,
                    padding: '10px 14px',
                    background: 'rgba(255,255,255,0.03)',
                    borderLeft: '2px solid var(--accent-violet)',
                    borderRadius: '0 8px 8px 0',
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.5,
                  }}>
                    <span style={{ fontWeight: 700, color: 'var(--accent-violet)', marginRight: 4 }}>💡 REASONING:</span>
                    {currentQuestion.why_generated}
                  </div>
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
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 10, letterSpacing: '0.04em' }}>YOUR ANSWER</div>
              <textarea
                ref={textareaRef}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type your answer here... Be thorough and technical. The AI evaluates depth, clarity, and accuracy."
                disabled={!!currentEval}
                rows={5}
                style={{
                  width: '100%', padding: '14px', borderRadius: 10,
                  background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
                  color: 'var(--text-primary)', fontSize: 14, lineHeight: 1.6,
                  resize: 'vertical', outline: 'none', fontFamily: 'inherit',
                  opacity: currentEval ? 0.6 : 1,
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
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>AI is evaluating your answer across 4 dimensions...</div>
              <div className="thinking-dots"><span /><span /><span /></div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Right Sidebar */}
        <AISidebar store={store} />
      </div>
    </div>
  );
}
