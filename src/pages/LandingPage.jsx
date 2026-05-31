import { motion, useScroll, useTransform } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Brain, Zap, ArrowRight, ChevronRight, BarChart3, Target, Shield, Cpu, Star, TrendingUp, Users, Clock } from 'lucide-react';
import { useRef, useEffect, useState } from 'react';

// ─── Animated Pipeline Visualization ─────────────────────────────────────────
const PIPELINE_STAGES = [
  { id: 'resume', label: 'Resume Parser', icon: '📄', color: '#7c3aed', desc: 'PDF/DOCX extraction + skill mapping' },
  { id: 'profile', label: 'Profiling Engine', icon: '🧬', color: '#6366f1', desc: 'Candidate intelligence layer' },
  { id: 'interview', label: 'Question Gen', icon: '🤖', color: '#06b6d4', desc: 'Adaptive question synthesis' },
  { id: 'memory', label: 'Context Memory', icon: '🧠', color: '#8b5cf6', desc: 'Sliding window reasoning' },
  { id: 'eval', label: 'Evaluation', icon: '⚡', color: '#10b981', desc: 'Multi-dim answer scoring' },
  { id: 'analytics', label: 'Analytics', icon: '📊', color: '#f59e0b', desc: 'Performance intelligence' },
];

function PipelineVisualization() {
  const [activeStage, setActiveStage] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveStage(prev => (prev + 1) % PIPELINE_STAGES.length);
    }, 1800);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ padding: '48px 0', overflow: 'hidden' }}>
      {/* Stage nodes */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 0,
        flexWrap: 'nowrap',
        overflowX: 'auto',
        padding: '0 24px',
      }}>
        {PIPELINE_STAGES.map((stage, i) => (
          <div key={stage.id} style={{ display: 'flex', alignItems: 'center' }}>
            <motion.div
              className="pipeline-node"
              animate={{
                scale: activeStage === i ? 1.08 : 1,
              }}
              transition={{ type: 'spring', stiffness: 300 }}
              style={{ cursor: 'default', minWidth: 90 }}
            >
              <div
                className="pipeline-dot"
                style={{
                  background: activeStage === i
                    ? `radial-gradient(circle, ${stage.color}30, ${stage.color}10)`
                    : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${activeStage === i ? stage.color : 'rgba(255,255,255,0.08)'}`,
                  boxShadow: activeStage === i ? `0 0 20px ${stage.color}40` : 'none',
                  transition: 'all 0.4s ease',
                }}
              >
                {activeStage === i && (
                  <div className="pulse-ring" style={{ color: stage.color }} />
                )}
                <span style={{ fontSize: 20 }}>{stage.icon}</span>
              </div>
              <div style={{
                fontSize: 11,
                fontWeight: 600,
                color: activeStage === i ? stage.color : 'var(--text-muted)',
                textAlign: 'center',
                transition: 'color 0.3s',
                letterSpacing: '-0.01em',
                maxWidth: 80,
              }}>
                {stage.label}
              </div>
            </motion.div>

            {i < PIPELINE_STAGES.length - 1 && (
              <div className="pipeline-connector" style={{ width: 48, minWidth: 40 }} />
            )}
          </div>
        ))}
      </div>

      {/* Active stage description */}
      <motion.div
        key={activeStage}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        style={{ textAlign: 'center', marginTop: 20 }}
      >
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 16px',
          background: 'rgba(139,92,246,0.08)',
          border: '1px solid rgba(139,92,246,0.2)',
          borderRadius: 100,
        }}>
          <div style={{
            width: 6, height: 6, borderRadius: '50%',
            background: PIPELINE_STAGES[activeStage].color,
            boxShadow: `0 0 8px ${PIPELINE_STAGES[activeStage].color}`,
          }} />
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            {PIPELINE_STAGES[activeStage].desc}
          </span>
        </div>
      </motion.div>
    </div>
  );
}

// ─── Feature Card ─────────────────────────────────────────────────────────────
function FeatureCard({ icon: Icon, title, description, color, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.5 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="glass-card gradient-border"
      style={{ padding: '28px 24px', cursor: 'default' }}
    >
      <div style={{
        width: 44, height: 44,
        borderRadius: 12,
        background: `${color}15`,
        border: `1px solid ${color}25`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        marginBottom: 16,
      }}>
        <Icon size={20} color={color} />
      </div>
      <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8, letterSpacing: '-0.02em' }}>
        {title}
      </h3>
      <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
        {description}
      </p>
    </motion.div>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ value, label, icon: Icon, color }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      className="glass-card"
      style={{ padding: '24px', textAlign: 'center' }}
    >
      <Icon size={22} color={color} style={{ marginBottom: 10 }} />
      <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.04em' }}>
        {value}
      </div>
      <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
        {label}
      </div>
    </motion.div>
  );
}

// ─── Main Landing Page ────────────────────────────────────────────────────────
export default function LandingPage() {
  const navigate = useNavigate();
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll();
  const heroOpacity = useTransform(scrollYProgress, [0, 0.3], [1, 0]);
  const heroY = useTransform(scrollYProgress, [0, 0.3], [0, -60]);

  return (
    <div style={{ background: 'var(--bg-primary)', minHeight: '100vh', overflowX: 'hidden' }}>

      {/* ─── Navbar ─────────────────────────────────────────────────────────── */}
      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        padding: '16px 40px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'rgba(5,5,8,0.85)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30,
            background: 'linear-gradient(135deg, #7c3aed, #6366f1)',
            borderRadius: 8,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(139,92,246,0.35)',
          }}>
            <Brain size={15} color="white" />
          </div>
          <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
            InterviewIQ<span style={{ color: 'var(--accent-violet)' }}> AI</span>
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="btn-ghost" style={{ padding: '8px 20px', fontSize: 14 }} onClick={() => navigate('/dashboard')}>
            Dashboard
          </button>
          <button className="btn-primary" style={{ padding: '8px 20px', fontSize: 14 }} onClick={() => navigate('/upload')}>
            Get Started <ArrowRight size={14} style={{ display: 'inline', marginLeft: 4 }} />
          </button>
        </div>
      </nav>

      {/* ─── Hero Section ────────────────────────────────────────────────────── */}
      <section ref={heroRef} style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', paddingTop: 80 }}>
        {/* Background elements */}
        <div style={{
          position: 'absolute', inset: 0, zIndex: 0,
          background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(139,92,246,0.12) 0%, transparent 60%), radial-gradient(ellipse 60% 40% at 80% 50%, rgba(99,102,241,0.08) 0%, transparent 50%)',
        }} />
        <div style={{
          position: 'absolute',
          width: 600, height: 600,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(139,92,246,0.06) 0%, transparent 70%)',
          top: '10%', left: '50%', transform: 'translateX(-50%)',
          filter: 'blur(60px)',
          zIndex: 0,
        }} />

        <motion.div
          style={{ opacity: heroOpacity, y: heroY, position: 'relative', zIndex: 1, textAlign: 'center', padding: '0 24px', maxWidth: 860, margin: '0 auto' }}
        >
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.5 }}
            style={{ marginBottom: 32 }}
          >
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '6px 16px 6px 10px',
              background: 'rgba(139,92,246,0.1)',
              border: '1px solid rgba(139,92,246,0.25)',
              borderRadius: 100,
              fontSize: 13, color: 'var(--text-secondary)',
            }}>
              <div style={{
                background: 'linear-gradient(135deg, #7c3aed, #6366f1)',
                borderRadius: 4,
                padding: '2px 8px',
                fontSize: 11, fontWeight: 700, color: 'white',
              }}>NEW</div>
              <span>AI Pipeline v2 · Context-Aware Interview Engine</span>
              <ChevronRight size={14} />
            </div>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            style={{
              fontSize: 'clamp(40px, 6vw, 72px)',
              fontWeight: 900,
              letterSpacing: '-0.04em',
              lineHeight: 1.05,
              marginBottom: 24,
            }}
          >
            <span className="gradient-text">AI-Powered Technical</span>
            <br />
            <span style={{ color: 'var(--text-primary)' }}>Interview Intelligence</span>
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            style={{
              fontSize: 18,
              color: 'var(--text-secondary)',
              lineHeight: 1.7,
              maxWidth: 640,
              margin: '0 auto 40px',
            }}
          >
            Adaptive interview simulations with contextual AI reasoning, semantic answer evaluation, and personalized learning insights powered by a 6-stage AI pipeline.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}
          >
            <button
              className="btn-primary"
              style={{ fontSize: 16, padding: '14px 32px', display: 'flex', alignItems: 'center', gap: 8 }}
              onClick={() => navigate('/interview')}
            >
              <Zap size={18} />
              Start Interview
            </button>
            <button
              className="btn-ghost"
              style={{ fontSize: 16, padding: '14px 32px', display: 'flex', alignItems: 'center', gap: 8 }}
              onClick={() => navigate('/upload')}
            >
              Upload Resume
              <ArrowRight size={16} />
            </button>
          </motion.div>

          {/* Trust indicators */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
            style={{ marginTop: 48, display: 'flex', justifyContent: 'center', gap: 32, flexWrap: 'wrap' }}
          >
            {['6-Stage AI Pipeline', '94% Evaluation Accuracy', 'Adaptive Difficulty', 'Real-Time Analytics'].map((item) => (
              <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: 13 }}>
                <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent-violet)' }} />
                {item}
              </div>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* ─── AI Pipeline Section ─────────────────────────────────────────────── */}
      <section style={{ padding: '80px 40px', maxWidth: 1100, margin: '0 auto' }}>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          style={{ textAlign: 'center', marginBottom: 48 }}
        >
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '4px 12px', background: 'rgba(6,182,212,0.08)',
            border: '1px solid rgba(6,182,212,0.2)', borderRadius: 100,
            fontSize: 12, fontWeight: 600, color: 'var(--accent-cyan)',
            letterSpacing: '0.08em', marginBottom: 16,
          }}>
            <Cpu size={12} /> AI PIPELINE ARCHITECTURE
          </div>
          <h2 style={{ fontSize: 36, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: 12 }}>
            Not a chatbot. A reasoning system.
          </h2>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', maxWidth: 520, margin: '0 auto' }}>
            Six independent AI modules orchestrated in real-time to deliver adaptive, intelligent interview experiences.
          </p>
        </motion.div>

        <div className="glass-card gradient-border" style={{ padding: '32px 24px', overflow: 'hidden' }}>
          <PipelineVisualization />
        </div>
      </section>

      {/* ─── Stats Section ───────────────────────────────────────────────────── */}
      <section style={{ padding: '40px 40px 80px', maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          <StatCard value="94%" label="Evaluation Accuracy" icon={Target} color="#10b981" />
          <StatCard value="6" label="AI Pipeline Modules" icon={Cpu} color="#8b5cf6" />
          <StatCard value="2.4k+" label="Interview Questions" icon={Brain} color="#6366f1" />
          <StatCard value="12k+" label="Candidates Prepared" icon={Users} color="#06b6d4" />
          <StatCard value="82%" label="Avg Score Improvement" icon={TrendingUp} color="#f59e0b" />
        </div>
      </section>

      {/* ─── Features Grid ───────────────────────────────────────────────────── */}
      <section style={{ padding: '0 40px 80px', maxWidth: 1100, margin: '0 auto' }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          style={{ textAlign: 'center', marginBottom: 48 }}
        >
          <h2 style={{ fontSize: 36, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: 12 }}>
            Enterprise-grade interview preparation
          </h2>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)' }}>
            Every feature designed for maximum interview readiness
          </p>
        </motion.div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
          {[
            { icon: Brain, title: 'Contextual Memory Engine', description: 'Sliding window architecture retains conversation context, enabling follow-up questions that reference prior answers.', color: '#8b5cf6', delay: 0 },
            { icon: Target, title: 'Adaptive Difficulty System', description: 'Questions dynamically adjust based on your performance. Weakness detection triggers targeted follow-up questions.', color: '#06b6d4', delay: 0.1 },
            { icon: BarChart3, title: 'Multi-Dim Evaluation', description: 'Technical accuracy, clarity, depth, and confidence scored independently using hybrid rule-based + LLM evaluation.', color: '#10b981', delay: 0.2 },
            { icon: Zap, title: 'Real-Time Weakness Tracking', description: 'Missing concepts detected per-answer and aggregated into a personalized weakness map updated after each question.', color: '#f59e0b', delay: 0.3 },
            { icon: Shield, title: 'Semantic Resume Parsing', description: 'Multi-format resume analysis extracts skills, projects, and experience to personalize the entire interview strategy.', color: '#f43f5e', delay: 0.4 },
            { icon: Star, title: 'Performance Analytics', description: 'Radar charts, trend graphs, heatmaps, and AI improvement summaries give clear, actionable preparation insights.', color: '#6366f1', delay: 0.5 },
          ].map((feature) => (
            <FeatureCard key={feature.title} {...feature} />
          ))}
        </div>
      </section>

      {/* ─── CTA Section ─────────────────────────────────────────────────────── */}
      <section style={{ padding: '80px 40px', textAlign: 'center' }}>
        <div className="glass-card gradient-border" style={{ maxWidth: 700, margin: '0 auto', padding: '60px 40px' }}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div style={{ fontSize: 44, marginBottom: 20 }}>🚀</div>
            <h2 style={{ fontSize: 36, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: 16 }}>
              Ready to <span className="gradient-text">ace your interview</span>?
            </h2>
            <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginBottom: 32 }}>
              Upload your resume and let the AI pipeline build your personalized interview session in seconds.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button
                className="btn-primary"
                style={{ fontSize: 16, padding: '14px 36px' }}
                onClick={() => navigate('/upload')}
              >
                Upload Resume & Start
              </button>
              <button
                className="btn-ghost"
                style={{ fontSize: 16, padding: '14px 28px' }}
                onClick={() => navigate('/dashboard')}
              >
                View Dashboard
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{
        borderTop: '1px solid var(--border-subtle)',
        padding: '24px 40px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        color: 'var(--text-muted)', fontSize: 13,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Brain size={14} color="var(--accent-violet)" />
          <span>InterviewIQ AI — AI Systems Engineering Platform</span>
        </div>
        <div>Built with 6-stage modular AI pipeline</div>
      </footer>
    </div>
  );
}
