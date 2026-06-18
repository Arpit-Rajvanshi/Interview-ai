import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import ResumeUploadPage from './pages/ResumeUploadPage';
import InterviewSessionPage from './pages/InterviewSessionPage';
import AnalyticsDashboard from './pages/AnalyticsDashboard';
import SessionHistoryPage from './pages/SessionHistoryPage';

export default function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#111118',
            color: '#f1f0ff',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 12,
            fontSize: 13,
          },
          success: { iconTheme: { primary: '#10b981', secondary: '#111118' } },
          error: { iconTheme: { primary: '#f43f5e', secondary: '#111118' } },
        }}
      />
      <Layout>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/upload" element={<ResumeUploadPage />} />
          <Route path="/interview" element={<InterviewSessionPage />} />
          <Route path="/dashboard" element={<AnalyticsDashboard />} />
          <Route path="/history" element={<SessionHistoryPage />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
