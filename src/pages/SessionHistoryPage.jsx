import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { History, BarChart3, Zap, CheckCircle, Clock, Target, ChevronRight, RefreshCw } from 'lucide-react';
import { listSessions, getSessionStatus } from '../api/client';
import useStore from '../store/useStore';
import toast from 'react-hot-toast';

function StatusBadge({ status }) {
  const isComplete = status === 'complete';
  return (
    <span style={{
      padding: '3px 10px', borderRadius: 100, fontSize: 11, fontWeight: 700,
      background: isComplete ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)',
      border: `1px solid ${isComplete ? 'rgba(16,185,129,0.25)' : 'rgba(245,158,11,0.25)'}`,
      color: isComplete ? '#10b981' : '#f59e0b',
    }}>
      {isComplete ? '✓ Complete' : '⏸ Active'}
    </span>
  );
}

function ScoreBar({ score }) {
  const color = score >= 75 ? '#10b981' : score >= 55 ? '#f59e0b' : '#f43f5e';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{ flex: 1, height: 5, background: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' }}>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          style={{ height: '100%', background: color, borderRadius: 3 }}
        />
      </div>
      <span style={{ fontSize: 13, fontWeight: 700, color, minWidth: 38 }}>{score}%</span>
    </div>
  );
}

export default function SessionHistoryPage() {
  const navigate = useNavigate();
  const { hydrateSession } = useStore();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listSessions();
      setSessions(res.data);
    } catch (e) {
      setError('Failed to load session history.');
      toast.error('Could not fetch sessions.');
    } finally {
      setLoading(false);
    }
  };

  const handleSessionClick = async (session) => {
    try {
      const res = await getSessionStatus(session.session_id);
      hydrateSession(res.data);
      if (session.status === 'complete') {
        navigate('/dashboard');
      } else {
        navigate('/interview');
      }
    } catch (e) {
      toast.error('Failed to load session details.');
    }
  };

  useEffect(() => { load(); }, []);

  const totalSessions = sessions.length;
  const completedSessions = sessions.filter(s => s.status === 'complete').length;
  const allScores = sessions.map(s => s.avg_score).filter(Boolean);
  const overallAvg = allScores.length ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length) : 0;
  const bestScore = allScores.length ? Math.max(...allScores) : 0;

  return (
    <div style={{ padding: '40px', minHeight: '100vh' }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 36 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <History size={16} color="var(--accent-violet)" />
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-violet)', letterSpacing: '0.08em' }}>
                SESSION HISTORY
              </span>
            </div>
            <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: 6 }}>
              Past Interview Sessions
            </h1>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
              Review your previous AI interview sessions, scores, and progress.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn-ghost" style={{ fontSize: 13, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 6 }} onClick={load}>
              <RefreshCw size={13} /> Refresh
            </button>
            <button className="btn-primary" style={{ fontSize: 13, padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 6 }} onClick={() => navigate('/upload')}>
              <Zap size={13} /> New Session
            </button>
          </div>
        </div>
      </motion.div>

      {/* Summary Stats */}
      <motion.div
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 32 }}
      >
        {[
          { label: 'Total Sessions', value: totalSessions, icon: '🗂️', color: '#8b5cf6' },
          { label: 'Completed', value: completedSessions, icon: '✅', color: '#10b981' },
          { label: 'Overall Avg Score', value: overallAvg ? `${overallAvg}%` : '—', icon: '📊', color: '#06b6d4' },
          { label: 'Best Score', value: bestScore ? `${bestScore}%` : '—', icon: '🏆', color: '#f59e0b' },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className="glass-card" style={{ padding: '20px 22px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 12,
              background: `${color}15`, border: `1px solid ${color}25`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20,
            }}>
              {icon}
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.06em', marginBottom: 4 }}>
                {label.toUpperCase()}
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>{value}</div>
            </div>
          </div>
        ))}
      </motion.div>

      {/* Sessions List */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[1, 2, 3].map(i => (
            <div key={i} className="glass-card" style={{ padding: '24px', display: 'flex', alignItems: 'center', gap: 16 }}>
              <div className="skeleton" style={{ width: 48, height: 48, borderRadius: 12 }} />
              <div style={{ flex: 1 }}>
                <div className="skeleton" style={{ width: '30%', height: 13, marginBottom: 10 }} />
                <div className="skeleton" style={{ width: '60%', height: 10 }} />
              </div>
              <div className="skeleton" style={{ width: 100, height: 8 }} />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="glass-card" style={{ padding: '32px', textAlign: 'center', color: '#fb7185', fontSize: 14 }}>
          {error}
        </div>
      ) : sessions.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card"
          style={{ padding: '64px', textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🤖</div>
          <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>No sessions yet</h3>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 24 }}>
            Upload your resume to start your first AI interview session.
          </p>
          <button className="btn-primary" onClick={() => navigate('/upload')}>
            <Zap size={14} style={{ display: 'inline', marginRight: 6 }} />
            Start First Session
          </button>
        </motion.div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <AnimatePresence>
            {sessions.map((session, idx) => (
              <motion.div
                key={session.session_id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="glass-card"
                style={{
                  padding: '22px 28px',
                  display: 'flex', alignItems: 'center', gap: 20,
                  cursor: 'pointer',
                  border: '1px solid rgba(255,255,255,0.06)',
                  transition: 'border 0.2s, background 0.2s',
                }}
                whileHover={{ borderColor: 'rgba(139,92,246,0.2)', background: 'rgba(139,92,246,0.03)' }}
                onClick={() => handleSessionClick(session)}
              >
                {/* Icon */}
                <div style={{
                  width: 48, height: 48, borderRadius: 13,
                  background: 'rgba(139,92,246,0.12)',
                  border: '1px solid rgba(139,92,246,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20, flexShrink: 0,
                }}>
                  🎯
                </div>

                {/* Main info */}
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {session.career_focus}
                    </span>
                    <StatusBadge status={session.status} />
                  </div>
                  <div style={{ display: 'flex', gap: 18 }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      <Target size={10} style={{ display: 'inline', marginRight: 4 }} />
                      {session.experience_level}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      💬 {session.answers_count}/{session.questions_count} answers
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      <Clock size={10} style={{ display: 'inline', marginRight: 4 }} />
                      {new Date(session.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>
                </div>

                {/* Score bar */}
                <div style={{ width: 180 }}>
                  {session.avg_score > 0 ? (
                    <>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>AVG SCORE</div>
                      <ScoreBar score={session.avg_score} />
                    </>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No answers yet</span>
                  )}
                </div>

                <ChevronRight size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
