import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, Cell
} from 'recharts';
import { Brain, TrendingUp, Target, Zap, BarChart3, Star, RefreshCw, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import useStore from '../store/useStore';
import { getDashboardAnalytics } from '../api/client';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: '#111118', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: '10px 14px' }}>
      <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.name} style={{ fontSize: 13, fontWeight: 700, color: p.color || '#f1f0ff' }}>
          {p.name}: {p.value}
        </div>
      ))}
    </div>
  );
};

function ScoreRing({ score, label, color, size = 80 }) {
  const r = (size / 2) - 6;
  const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ position: 'relative', width: size, height: size, margin: '0 auto 6px' }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="5" />
          <motion.circle
            cx={size/2} cy={size/2} r={r} fill="none"
            stroke={color} strokeWidth="5" strokeDasharray={c} strokeLinecap="round"
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: size > 70 ? 18 : 14, fontWeight: 800, color: '#f1f0ff' }}>{score}</span>
        </div>
      </div>
      <div style={{ fontSize: 11, color: '#666', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
    </div>
  );
}

function GradeBadge({ score }) {
  const grade = score >= 90 ? { label: 'Excellent', color: '#10b981' }
    : score >= 78 ? { label: 'Strong', color: '#8b5cf6' }
    : score >= 65 ? { label: 'Developing', color: '#f59e0b' }
    : score >= 50 ? { label: 'Needs Work', color: '#f97316' }
    : { label: 'Beginner', color: '#f43f5e' };
  return (
    <span style={{
      padding: '4px 14px', borderRadius: 100,
      background: `${grade.color}18`, border: `1px solid ${grade.color}40`,
      fontSize: 13, fontWeight: 700, color: grade.color,
    }}>{grade.label}</span>
  );
}

function MetricCard({ label, value, sub, icon: Icon, color, delay = 0 }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}
      className="glass-card" style={{ padding: '20px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ width: 38, height: 38, borderRadius: 10, background: `${color}15`, border: `1px solid ${color}25`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={18} color={color} />
        </div>
        {sub && <span style={{ fontSize: 12, color: '#10b981', fontWeight: 600 }}>{sub}</span>}
      </div>
      <div style={{ fontSize: 28, fontWeight: 900, color: '#f1f0ff', letterSpacing: '-0.04em', marginBottom: 4 }}>{value}</div>
      <div style={{ fontSize: 13, color: '#888' }}>{label}</div>
    </motion.div>
  );
}

function WeaknessBar({ topic, intensity }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ fontSize: 13, color: '#aaa', minWidth: 150 }}>{topic}</span>
      <div style={{ flex: 1, height: 8, background: 'rgba(255,255,255,0.04)', borderRadius: 4, overflow: 'hidden' }}>
        <motion.div
          initial={{ width: 0 }} animate={{ width: `${intensity}%` }} transition={{ duration: 1, delay: 0.2 }}
          style={{
            height: '100%', borderRadius: 4,
            background: intensity > 70 ? 'linear-gradient(90deg,#e11d48,#fb7185)'
              : intensity > 45 ? 'linear-gradient(90deg,#d97706,#fbbf24)'
              : 'linear-gradient(90deg,#059669,#6ee7b7)',
          }}
        />
      </div>
      <span style={{ fontSize: 12, color: '#666', minWidth: 36, textAlign: 'right' }}>{intensity}%</span>
    </div>
  );
}

export default function AnalyticsDashboard() {
  const navigate = useNavigate();
  const { evaluations, questions, answers, weaknessMap, candidateProfile, sessionId,
    dashboardData, setDashboardData, resetInterview, interviewPhase } = useStore();

  const [loading, setLoading] = useState(!dashboardData);

  const hasSession = evaluations.length > 0;

  // Compute real session stats
  const avgScores = hasSession ? {
    technical_accuracy: Math.round(evaluations.reduce((s, e) => s + (e.scores?.technical_accuracy || 0), 0) / evaluations.length),
    clarity: Math.round(evaluations.reduce((s, e) => s + (e.scores?.clarity || 0), 0) / evaluations.length),
    depth: Math.round(evaluations.reduce((s, e) => s + (e.scores?.depth || 0), 0) / evaluations.length),
    confidence: Math.round(evaluations.reduce((s, e) => s + (e.scores?.confidence || 0), 0) / evaluations.length),
    architecture_understanding: Math.round(evaluations.reduce((s, e) => s + (e.scores?.architecture_understanding || 0), 0) / evaluations.length),
    tradeoff_reasoning: Math.round(evaluations.reduce((s, e) => s + (e.scores?.tradeoff_reasoning || 0), 0) / evaluations.length),
  } : null;

  const overallScore = avgScores ? Math.round(Object.values(avgScores).reduce((a, b) => a + b, 0) / 6) : 0;

  const perQuestion = questions.map((q, i) => ({
    label: `Q${i + 1}`,
    topic: q.topic,
    score: evaluations[i]?.overall_score ?? null,
    technical: evaluations[i]?.scores?.technical_accuracy ?? null,
  })).filter(q => q.score !== null);

  const weakTopics = Object.entries(weaknessMap)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 6)
    .map(([topic, freq]) => ({ topic, intensity: Math.min(95, freq * 28 + 30) }));

  useEffect(() => {
    if (!dashboardData) {
      getDashboardAnalytics().then(res => {
        setDashboardData(res.data);
        setLoading(false);
      }).catch(() => {
        setDashboardData(FALLBACK);
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, []);

  const d = dashboardData || FALLBACK;
  const radarData = (hasSession && avgScores) ? [
    { subject: 'Technical', A: avgScores.technical_accuracy },
    { subject: 'Clarity', A: avgScores.clarity },
    { subject: 'Depth', A: avgScores.depth },
    { subject: 'Confidence', A: avgScores.confidence },
    { subject: 'Architecture', A: avgScores.architecture_understanding },
    { subject: 'Trade-offs', A: avgScores.tradeoff_reasoning },
  ] : Object.entries(d.radar_chart).map(([subject, A]) => ({ subject, A }));

  return (
    <div style={{ padding: '32px 40px', minHeight: '100vh' }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 32, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <BarChart3 size={16} color="#8b5cf6" />
            <span style={{ fontSize: 12, fontWeight: 700, color: '#666', letterSpacing: '0.06em' }}>PERFORMANCE ANALYTICS</span>
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: '#f1f0ff', letterSpacing: '-0.03em', marginBottom: 6 }}>
            Interview Intelligence Dashboard
          </h1>
          <p style={{ fontSize: 14, color: '#888' }}>AI-aggregated performance metrics across all sessions</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn-ghost" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={() => { resetInterview(); navigate('/upload'); }}>
            <RefreshCw size={14} /> New Session
          </button>
          {sessionId && interviewPhase !== 'complete' && (
            <button className="btn-primary" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}
              onClick={() => navigate('/interview')}>
              <Zap size={14} /> Continue Interview <ChevronRight size={14} />
            </button>
          )}
        </div>
      </motion.div>

      {/* ── Live Session Summary (only if has real data) ── */}
      {hasSession && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
          className="glass-card" style={{ padding: '28px 32px', marginBottom: 24, border: '1px solid rgba(139,92,246,0.25)', background: 'rgba(139,92,246,0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                <Brain size={16} color="#8b5cf6" />
                <span style={{ fontSize: 14, fontWeight: 700, color: '#f1f0ff' }}>Current Session Report</span>
                {candidateProfile && (
                  <span style={{ padding: '2px 10px', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.25)', borderRadius: 100, fontSize: 11, color: '#10b981', fontWeight: 600 }}>
                    {candidateProfile.career_focus}
                  </span>
                )}
              </div>
              <p style={{ fontSize: 13, color: '#888' }}>{evaluations.length} question{evaluations.length !== 1 ? 's' : ''} answered · {questions.length - evaluations.length} remaining</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <GradeBadge score={overallScore} />
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 36, fontWeight: 900, color: '#f1f0ff', letterSpacing: '-0.04em' }}>{overallScore}</div>
                <div style={{ fontSize: 12, color: '#888' }}>/ 100 overall</div>
              </div>
            </div>
          </div>

          {/* Score rings */}
          <div style={{ display: 'flex', justifyContent: 'space-around', padding: '16px 0', borderTop: '1px solid rgba(255,255,255,0.06)', borderBottom: '1px solid rgba(255,255,255,0.06)', marginBottom: 24 }}>
            {avgScores && Object.entries(avgScores).map(([key, val], i) => (
              <ScoreRing key={key} score={val} label={key.replace('_', ' ')}
                color={['#8b5cf6','#06b6d4','#10b981','#f59e0b','#ec4899','#f97316'][i]} size={80} />
            ))}
          </div>

          {/* Per-question breakdown */}
          {perQuestion.length > 0 && (
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#888', letterSpacing: '0.05em', marginBottom: 12 }}>PER-QUESTION BREAKDOWN</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {perQuestion.map((q, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 14px', background: 'rgba(255,255,255,0.02)', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#8b5cf6', minWidth: 24 }}>{q.label}</span>
                    <span style={{ fontSize: 12, color: '#aaa', flex: 1 }}>{questions[i]?.text?.slice(0, 70)}…</span>
                    <span style={{ fontSize: 11, color: '#888', minWidth: 60 }}>{q.topic}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 80, height: 5, background: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' }}>
                        <div style={{ width: `${q.score}%`, height: '100%', borderRadius: 3, background: q.score >= 75 ? '#10b981' : q.score >= 55 ? '#f59e0b' : '#f43f5e' }} />
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 700, color: q.score >= 75 ? '#10b981' : q.score >= 55 ? '#f59e0b' : '#f43f5e', minWidth: 28 }}>{q.score}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Weak concepts */}
          {weakTopics.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#888', letterSpacing: '0.05em', marginBottom: 12 }}>DETECTED WEAK AREAS</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {weakTopics.map(w => <WeaknessBar key={w.topic} {...w} />)}
              </div>
            </div>
          )}

          {/* AI coaching */}
          <div style={{ marginTop: 20, padding: '14px 18px', background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Star size={13} color="#8b5cf6" />
              <span style={{ fontSize: 12, fontWeight: 700, color: '#8b5cf6' }}>AI COACHING INSIGHT</span>
            </div>
            <p style={{ fontSize: 13, color: '#bbb', lineHeight: 1.65 }}>
              {overallScore >= 78
                ? `Strong performance! Focus on ${weakTopics[0]?.topic || 'system design'} to reach the next level. Your clarity scores are solid — push for deeper technical depth in follow-up answers.`
                : overallScore >= 60
                ? `Good foundation. Your weakest dimension is ${avgScores ? Object.entries(avgScores).sort(([,a],[,b])=>a-b)[0][0].replace('_',' ') : 'depth'}. Study ${weakTopics.slice(0,2).map(w=>w.topic).join(' and ')} before your next session.`
                : `Focus on structured answers: state the concept, explain the mechanism, give an example. Currently missing key concepts in ${weakTopics.slice(0,2).map(w=>w.topic).join(', ')}.`}
            </p>
          </div>
        </motion.div>
      )}

      {/* ── Global Metric Cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 24 }}>
        <MetricCard label="Total Sessions" value={hasSession ? d.session_stats.total_sessions : d.session_stats.total_sessions} icon={Brain} color="#8b5cf6" sub="+2 this week" delay={0} />
        <MetricCard label="Questions Answered" value={hasSession ? d.session_stats.total_questions + evaluations.length : d.session_stats.total_questions} icon={Target} color="#06b6d4" sub="↑ 14%" delay={0.05} />
        <MetricCard label="Avg Session Score" value={hasSession ? `${overallScore}%` : `${d.session_stats.avg_session_score}%`} icon={TrendingUp} color="#10b981" sub={d.improvement_summary.avg_improvement} delay={0.1} />
        <MetricCard label="Best Score" value={`${d.session_stats.best_score}%`} icon={Zap} color="#f59e0b" sub="Personal best" delay={0.15} />
      </div>

      {/* ── Charts Grid ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        {/* Skill Radar */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="glass-card" style={{ padding: '24px' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#f1f0ff', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Target size={14} color="#8b5cf6" /> Skill Radar
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="rgba(255,255,255,0.06)" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#888', fontSize: 12 }} />
              <Radar name="Score" dataKey="A" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.18} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Score Trend */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="glass-card" style={{ padding: '24px' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#f1f0ff', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={14} color="#10b981" /> Score Trend
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={d.score_trend}>
              <CartesianGrid stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="date" tick={{ fill: '#888', fontSize: 11 }} />
              <YAxis domain={[40, 100]} tick={{ fill: '#888', fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="score" stroke="#8b5cf6" strokeWidth={2.5} dot={{ fill: '#8b5cf6', r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Per-question scores (live) or weakness heatmap */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="glass-card" style={{ padding: '24px' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#f1f0ff', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={14} color="#f43f5e" /> Weakness Heatmap
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(weakTopics.length > 0 ? weakTopics : d.weakness_heatmap).map(w => (
              <WeaknessBar key={w.topic} topic={w.topic} intensity={w.intensity} />
            ))}
          </div>
        </motion.div>

        {/* Topic Performance */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
          className="glass-card" style={{ padding: '24px' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#f1f0ff', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarChart3 size={14} color="#06b6d4" /> Topic Performance
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={d.topic_performance} barSize={24}>
              <CartesianGrid stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="topic" tick={{ fill: '#888', fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: '#888', fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="score" radius={[4, 4, 0, 0]}>
                {d.topic_performance.map((e, i) => (
                  <Cell key={i} fill={e.score >= 75 ? '#8b5cf6' : e.score >= 60 ? '#06b6d4' : '#f43f5e'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* AI Improvement Summary */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
        className="glass-card" style={{ padding: '24px', background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Brain size={16} color="#8b5cf6" />
          <span style={{ fontSize: 14, fontWeight: 700, color: '#f1f0ff' }}>AI Improvement Summary</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 16 }}>
          {[
            { label: 'Sessions', value: d.improvement_summary.sessions_completed },
            { label: 'Avg Improvement', value: d.improvement_summary.avg_improvement },
            { label: 'Strongest', value: d.improvement_summary.strongest_topic },
            { label: 'Focus Area', value: d.improvement_summary.needs_focus },
          ].map(({ label, value }) => (
            <div key={label} style={{ padding: '10px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>{label}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#f1f0ff' }}>{value}</div>
            </div>
          ))}
        </div>
        <div style={{ padding: '12px 16px', background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.15)', borderRadius: 10, fontSize: 13, color: '#bbb', lineHeight: 1.6 }}>
          🤖 {d.improvement_summary.ai_recommendation}
        </div>
      </motion.div>
    </div>
  );
}

const FALLBACK = {
  radar_chart: { React: 78, DBMS: 62, DSA: 55, 'System Design': 70, Communication: 85, Python: 82, FastAPI: 74 },
  score_trend: [
    { session: 1, score: 58, date: 'May 1' }, { session: 2, score: 63, date: 'May 4' },
    { session: 3, score: 61, date: 'May 7' }, { session: 4, score: 70, date: 'May 10' },
    { session: 5, score: 72, date: 'May 13' }, { session: 6, score: 75, date: 'May 16' },
    { session: 7, score: 78, date: 'May 19' }, { session: 8, score: 80, date: 'May 22' },
    { session: 9, score: 78, date: 'May 25' }, { session: 10, score: 84, date: 'May 28' },
  ],
  weakness_heatmap: [
    { topic: 'React Hooks', intensity: 72 }, { topic: 'Reconciliation', intensity: 85 },
    { topic: 'DB Indexing', intensity: 55 }, { topic: 'CAP Theorem', intensity: 78 },
    { topic: 'Dynamic Programming', intensity: 88 }, { topic: 'System Scale', intensity: 60 },
  ],
  topic_performance: [
    { topic: 'React', score: 78 }, { topic: 'Python', score: 82 },
    { topic: 'SQL', score: 65 }, { topic: 'System Design', score: 58 },
    { topic: 'DSA', score: 52 }, { topic: 'FastAPI', score: 74 },
  ],
  improvement_summary: {
    sessions_completed: 8, avg_improvement: '+18%', strongest_topic: 'Python',
    needs_focus: 'Dynamic Programming',
    ai_recommendation: 'Focus on System Design fundamentals and DSA patterns. Your React and Python skills are above average. Prioritize CAP theorem and reconciliation concepts.',
  },
  session_stats: { total_sessions: 8, total_questions: 74, avg_session_score: 72, best_score: 84 },
};
