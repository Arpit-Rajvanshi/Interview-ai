import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { Upload, CheckCircle, AlertCircle, FileText, Zap, Brain, Target, Star, ChevronRight } from 'lucide-react';
import useStore from '../store/useStore';
import { uploadResume } from '../api/client';
import toast from 'react-hot-toast';

// ─── Parsing animation stages ─────────────────────────────────────────────────
const PARSING_STAGES = [
  { label: 'Extracting document structure', icon: '📄', duration: 600 },
  { label: 'Identifying skills & technologies', icon: '🔍', duration: 800 },
  { label: 'Parsing project history', icon: '📂', duration: 700 },
  { label: 'Building candidate profile', icon: '🧬', duration: 900 },
  { label: 'Running AI confidence scoring', icon: '⚡', duration: 600 },
  { label: 'Generating interview strategy', icon: '🎯', duration: 700 },
];

function ParsingAnimation({ stage }) {
  return (
    <div style={{ padding: '24px 0' }}>
      {PARSING_STAGES.map((s, i) => (
        <motion.div
          key={s.label}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: i <= stage ? 1 : 0.3, x: 0 }}
          transition={{ delay: i * 0.15 }}
          style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '8px 0',
          }}
        >
          <div style={{
            width: 28, height: 28,
            borderRadius: 8,
            background: i < stage ? 'rgba(16,185,129,0.15)' : i === stage ? 'rgba(139,92,246,0.15)' : 'rgba(255,255,255,0.04)',
            border: `1px solid ${i < stage ? 'rgba(16,185,129,0.3)' : i === stage ? 'rgba(139,92,246,0.3)' : 'rgba(255,255,255,0.06)'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 13,
          }}>
            {i < stage ? '✓' : s.icon}
          </div>
          <span style={{
            fontSize: 13,
            color: i <= stage ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: i === stage ? 600 : 400,
          }}>
            {s.label}
          </span>
          {i === stage && (
            <div className="thinking-dots" style={{ marginLeft: 'auto' }}>
              <span /><span /><span />
            </div>
          )}
          {i < stage && (
            <CheckCircle size={14} color="#10b981" style={{ marginLeft: 'auto' }} />
          )}
        </motion.div>
      ))}
    </div>
  );
}

// ─── Skill Badge ──────────────────────────────────────────────────────────────
function SkillBadge({ skill, strength }) {
  const strengthColor = strength > 0.8 ? '#10b981' : strength > 0.65 ? '#f59e0b' : '#8b5cf6';
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '8px 12px',
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: 8,
      gap: 12,
    }}>
      <span style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 500 }}>{skill}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div className="score-bar" style={{ width: 60 }}>
          <div style={{ width: `${strength * 100}%`, height: '100%', background: strengthColor, borderRadius: 2, transition: 'width 1s ease' }} />
        </div>
        <span style={{ fontSize: 11, color: strengthColor, fontWeight: 600, minWidth: 32 }}>
          {Math.round(strength * 100)}%
        </span>
      </div>
    </div>
  );
}

// ─── Profile Card ─────────────────────────────────────────────────────────────
function ProfileCard({ label, value, icon, color }) {
  return (
    <div className="glass-card" style={{ padding: '20px', display: 'flex', alignItems: 'flex-start', gap: 14 }}>
      <div style={{
        width: 40, height: 40,
        borderRadius: 10,
        background: `${color}15`,
        border: `1px solid ${color}25`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 18, flexShrink: 0,
      }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.06em', marginBottom: 4 }}>
          {label}
        </div>
        <div style={{ fontSize: 15, color: 'var(--text-primary)', fontWeight: 700 }}>
          {value}
        </div>
      </div>
    </div>
  );
}

// ─── Main Upload Page ─────────────────────────────────────────────────────────
export default function ResumeUploadPage() {
  const navigate = useNavigate();
  const { setSession, setUploadProgress, setIsUploading, setIsParsing } = useStore();

  const [file, setFile] = useState(null);
  const [uploadProgress, setProgress] = useState(0);
  const [parsingStage, setParsingStage] = useState(-1);
  const [phase, setPhase] = useState('drop'); // drop | uploading | parsing | done | error
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const onDrop = useCallback((accepted, rejected) => {
    if (rejected.length > 0) {
      toast.error('Unsupported file type. Please upload PDF, DOCX, or TXT.');
      return;
    }
    if (accepted.length > 0) {
      setFile(accepted[0]);
      setPhase('drop');
      setProgress(0);
      setParsingStage(-1);
      setResult(null);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt'],
    },
    maxFiles: 1,
    maxSize: 5 * 1024 * 1024, // 5MB
  });

  const handleSampleResume = async () => {
    const sampleText = `Arpit Rajvanshi
Senior Software Engineer
Email: arpit@example.com
Experience: 6 years

Summary:
Experienced Software Engineer specializing in Python, FastAPI, React, and building distributed systems. Skilled in database design (SQL/NoSQL) and scaling backend services.

Skills:
Python, JavaScript, React, FastAPI, SQL, PostgreSQL, SQLite, Git, Docker, System Design, REST APIs

Projects:
1. E-Commerce Backend: Built a scalable microservices-based backend using Python and FastAPI, handling 10k+ requests per minute. Implemented Redis caching to reduce latency by 40%.
2. Real-Time Chat Application: Developed a web-based messaging app using React, WebSocket, and PostgreSQL. Used PostgreSQL indexing to optimize message retrieval.

Education:
Bachelor of Technology in Computer Science
`;
    const sampleFile = new File([sampleText], "sample_resume.txt", { type: "text/plain" });
    setFile(sampleFile);
    setPhase('uploading');
    setProgress(0);
    setErrorMsg('');

    try {
      const response = await uploadResume(sampleFile, (pct) => {
        setProgress(pct);
        if (pct === 100) setPhase('parsing');
      });

      setPhase('parsing');
      for (let i = 0; i < PARSING_STAGES.length; i++) {
        setParsingStage(i);
        await new Promise(r => setTimeout(r, PARSING_STAGES[i].duration));
      }
      setParsingStage(PARSING_STAGES.length);

      setResult(response.data);
      setSession(response.data.session_id, response.data.candidate_profile, response.data.parsed_resume);
      setPhase('done');
      toast.success('Sample resume loaded successfully!');
    } catch (err) {
      setPhase('error');
      const msg = err.response?.data?.detail || 'Failed to load sample resume.';
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setPhase('uploading');
    setProgress(0);
    setErrorMsg('');

    try {
      const response = await uploadResume(file, (pct) => {
        setProgress(pct);
        if (pct === 100) setPhase('parsing');
      });

      // Animate through parsing stages
      setPhase('parsing');
      for (let i = 0; i < PARSING_STAGES.length; i++) {
        setParsingStage(i);
        await new Promise(r => setTimeout(r, PARSING_STAGES[i].duration));
      }
      setParsingStage(PARSING_STAGES.length);

      setResult(response.data);
      setSession(response.data.session_id, response.data.candidate_profile, response.data.parsed_resume);
      setPhase('done');
      toast.success('Resume parsed successfully!');
    } catch (err) {
      setPhase('error');
      const msg = err.response?.data?.detail || 'Upload failed. Please try again.';
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const profile = result?.candidate_profile;
  const parsed = result?.parsed_resume;

  return (
    <div style={{ padding: '40px', minHeight: '100vh' }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 40 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <div style={{
            padding: '4px 10px',
            background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)',
            borderRadius: 6, fontSize: 11, fontWeight: 700, color: 'var(--accent-violet)', letterSpacing: '0.06em',
          }}>
            STAGE 1–2
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Resume Parser → Candidate Profiling</span>
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', marginBottom: 8 }}>
          Upload Your Resume
        </h1>
        <p style={{ fontSize: 15, color: 'var(--text-secondary)' }}>
          The AI pipeline will extract skills, parse projects, and build your personalized interview profile.
        </p>
      </motion.div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        {/* Left Column — Upload */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Dropzone */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div
              {...getRootProps()}
              style={{
                padding: '48px 32px',
                borderRadius: 16,
                border: `2px dashed ${isDragActive ? 'var(--accent-violet)' : file ? 'rgba(16,185,129,0.4)' : 'rgba(255,255,255,0.1)'}`,
                background: isDragActive ? 'rgba(139,92,246,0.06)' : 'rgba(255,255,255,0.02)',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s ease',
              }}
            >
              <input {...getInputProps()} />
              <AnimatePresence mode="wait">
                {file ? (
                  <motion.div key="file" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <FileText size={40} color="#10b981" style={{ margin: '0 auto 16px' }} />
                    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                      {file.name}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                      {(file.size / 1024).toFixed(1)} KB · Click to change
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <Upload size={40} color="var(--text-muted)" style={{ margin: '0 auto 16px' }} />
                    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>
                      {isDragActive ? 'Drop your resume here' : 'Drag & drop your resume'}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
                      Supports PDF, DOCX, TXT · Max 5MB
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSampleResume();
                      }}
                      className="btn-ghost"
                      style={{ padding: '6px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6, margin: '8px auto 0' }}
                    >
                      <Zap size={12} /> Use Sample Resume
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>

          {/* Upload button */}
          {file && phase === 'drop' && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="btn-primary"
              style={{ width: '100%', fontSize: 15 }}
              onClick={handleUpload}
            >
              <Zap size={16} style={{ display: 'inline', marginRight: 6 }} />
              Parse Resume & Build Profile
            </motion.button>
          )}

          {/* Progress */}
          <AnimatePresence>
            {phase === 'uploading' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="glass-card"
                style={{ padding: '20px 24px' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Uploading...</span>
                  <span style={{ fontSize: 13, color: 'var(--accent-violet)' }}>{uploadProgress}%</span>
                </div>
                <div className="score-bar" style={{ height: 6 }}>
                  <motion.div
                    className="score-fill-violet"
                    style={{ width: `${uploadProgress}%`, height: '100%' }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
              </motion.div>
            )}

            {(phase === 'parsing' || phase === 'done') && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="glass-card"
                style={{ padding: '24px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <Brain size={16} color="var(--accent-violet)" />
                  <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                    AI Pipeline Processing
                  </span>
                </div>
                <ParsingAnimation stage={parsingStage} />
              </motion.div>
            )}

            {phase === 'error' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                style={{
                  padding: '16px 20px',
                  background: 'rgba(244,63,94,0.08)',
                  border: '1px solid rgba(244,63,94,0.2)',
                  borderRadius: 12,
                  display: 'flex', alignItems: 'center', gap: 10,
                }}
              >
                <AlertCircle size={16} color="#f43f5e" />
                <span style={{ fontSize: 13, color: '#fb7185' }}>{errorMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Column — Results */}
        <AnimatePresence>
          {phase === 'done' && profile && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
            >
              {/* Profile Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <ProfileCard label="CAREER FOCUS" value={profile.career_focus} icon="🎯" color="#8b5cf6" />
                <ProfileCard label="EXPERIENCE" value={profile.experience_level} icon="⭐" color="#f59e0b" />
                <ProfileCard label="AI CONFIDENCE" value={`${Math.round(profile.ai_confidence_score * 100)}%`} icon="🤖" color="#06b6d4" />
                <ProfileCard label="QUESTIONS READY" value="12 Generated" icon="📝" color="#10b981" />
              </div>

              {/* Skill Strengths */}
              <div className="glass-card" style={{ padding: '20px 24px' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Target size={14} color="var(--accent-violet)" />
                  Detected Skill Strengths
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {Object.entries(profile.skill_strengths || {}).map(([skill, strength]) => (
                    <SkillBadge key={skill} skill={skill} strength={strength} />
                  ))}
                </div>
              </div>

              {/* AI Insights */}
              <div className="glass-card" style={{
                padding: '20px 24px',
                background: 'rgba(139,92,246,0.06)',
                border: '1px solid rgba(139,92,246,0.15)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <Brain size={14} color="var(--accent-violet)" />
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>AI Candidate Insight</span>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  {profile.summary}
                </p>
                <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {(profile.profile_tags || []).map(tag => (
                    <span key={tag} style={{
                      padding: '2px 8px',
                      background: 'rgba(139,92,246,0.15)',
                      border: '1px solid rgba(139,92,246,0.2)',
                      borderRadius: 100,
                      fontSize: 11, fontWeight: 600, color: 'var(--accent-violet)',
                    }}>#{tag}</span>
                  ))}
                </div>
              </div>

              {/* Start Interview CTA */}
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className="btn-primary"
                style={{ width: '100%', fontSize: 15, padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                onClick={() => navigate('/interview')}
              >
                <Zap size={18} />
                Start AI Interview Session
                <ChevronRight size={18} />
              </motion.button>
            </motion.div>
          )}

          {/* Placeholder when no file */}
          {phase === 'drop' && !file && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{ display: 'flex', flexDirection: 'column', gap: 16, opacity: 0.5 }}
            >
              {['Candidate Profile', 'Skills Extracted', 'AI Confidence Score', 'Detected Career Focus'].map((label, i) => (
                <div key={i} className="glass-card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 10 }} />
                  <div style={{ flex: 1 }}>
                    <div className="skeleton" style={{ width: '40%', height: 10, marginBottom: 8 }} />
                    <div className="skeleton" style={{ width: '70%', height: 14 }} />
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
