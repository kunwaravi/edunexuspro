import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { Send, Star } from 'lucide-react';
import LinkedInIcon from './components/atoms/LinkedInIcon';
import { AuthProvider, useAuth } from './context/AuthContext';
import { UIProvider } from './context/UIContext';
import { ThemeProvider } from './context/ThemeContext';
import React, { Suspense } from 'react';
import { MotionConfig } from 'framer-motion';
import Home from './pages/Home';

const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const CourseDetail = React.lazy(() => import('./pages/CourseDetail'));
const Quiz = React.lazy(() => import('./pages/Quiz'));
const Certificate = React.lazy(() => import('./pages/Certificate'));
const InternshipCertificate = React.lazy(() => import('./pages/InternshipCertificate'));
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard'));
const PracticeArena = React.lazy(() => import('./pages/PracticeArena'));
const ChallengeListPage = React.lazy(() => import('./pages/ChallengeListPage'));
const ChallengeRunnerPage = React.lazy(() => import('./pages/ChallengeRunnerPage'));
const FinalExam = React.lazy(() => import('./pages/FinalExam'));
const WorkshopPage = React.lazy(() => import('./pages/WorkshopPage'));
const LabPage = React.lazy(() => import('./pages/LabPage'));
const Forum = React.lazy(() => import('./pages/Forum'));
const ForumThread = React.lazy(() => import('./pages/ForumThread'));
const Notifications = React.lazy(() => import('./pages/Notifications'));
const Profile = React.lazy(() => import('./pages/Profile'));
const Settings = React.lazy(() => import('./pages/Settings'));
const PayPage = React.lazy(() => import('./pages/PayPage'));
const Terms = React.lazy(() => import('./pages/Terms'));
const Privacy = React.lazy(() => import('./pages/Privacy'));
const Refund = React.lazy(() => import('./pages/Refund'));
const About = React.lazy(() => import('./pages/About'));
const Contact = React.lazy(() => import('./pages/Contact'));
const Internship = React.lazy(() => import('./pages/Internship'));
const InternshipProgramDetail = React.lazy(() => import('./pages/InternshipProgramDetail'));
const InternshipApply = React.lazy(() => import('./pages/InternshipApply'));
const NotFound = React.lazy(() => import('./pages/NotFound'));
const CoursesPage = React.lazy(() => import('./pages/CoursesPage'));
const LoginPage = React.lazy(() => import('./pages/LoginPage'));
const ForgotPasswordPage = React.lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPassword = React.lazy(() => import('./pages/ResetPassword'));
const Verify = React.lazy(() => import('./pages/Verify'));
const LearningPaths = React.lazy(() => import('./pages/LearningPaths'));
const LearningPathDetail = React.lazy(() => import('./pages/LearningPathDetail'));
import Navbar from './components/Navbar';
import ScrollToTop from './components/ScrollToTop';
import { GOOGLE_REVIEW_URL, hasGoogleReviewUrl, TELEGRAM_URL, hasTelegramUrl, LINKEDIN_URL, hasLinkedInUrl } from './config/site';
import ErrorBoundary from './components/atoms/ErrorBoundary';
import './App.css';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <div>Loading...</div>;
  if (!user) return <Navigate to="/login" />;
  return <>{children}</>;
};

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="text-center py-20 text-slate-400">Verifying security clearances...</div>;
  if (!user || user.role !== 'ADMIN') return <Navigate to="/dashboard" />;
  return <>{children}</>;
};

function AppRoutes() {
  return (
    <div className="min-h-screen flex flex-col bg-nx-bg text-nx-text overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[10002] focus:px-4 focus:py-2 focus:rounded-nx-control focus:bg-nx-accent focus:text-nx-on-accent focus:font-bold"
      >
        Skip to main content
      </a>
      <Navbar />
      {/* Shell wrapper — vertical rhythm only (py-8). Each page owns its own
          PageContainer (horizontal padding + max-width) so nothing is nested. */}
      <main id="main-content" tabIndex={-1} className="container mx-auto py-8 flex-grow w-full focus:outline-none">
        <ErrorBoundary>
        <Suspense fallback={
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-nx-accent"></div>
          </div>
        }>
          <Routes>
            <Route path="/" element={<Home />} />
            {/* TASK 5: full public catalog page (View All → /courses). Public —
                no enrollment/auth — per spec §N. */}
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/paths" element={<LearningPaths />} />
            <Route path="/paths/:slug" element={<LearningPathDetail />} />
            <Route path="/login" element={<LoginPage mode="login" />} />
            <Route path="/register" element={<LoginPage mode="register" />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/course/:id" element={<CourseDetail />} />
            <Route path="/quiz/:courseId/:week" element={<ProtectedRoute><Quiz /></ProtectedRoute>} />
            <Route path="/quiz/:courseId/:week/:topicId" element={<ProtectedRoute><Quiz /></ProtectedRoute>} />
            <Route path="/course/:courseId/final-exam" element={<ProtectedRoute><FinalExam /></ProtectedRoute>} />
            <Route path="/workshops/:topicId" element={<ProtectedRoute><WorkshopPage /></ProtectedRoute>} />
            <Route path="/labs/:topicId" element={<ProtectedRoute><LabPage /></ProtectedRoute>} />
            <Route path="/forum" element={<ProtectedRoute><Forum /></ProtectedRoute>} />
            <Route path="/forum/:postId" element={<ProtectedRoute><ForumThread /></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/practice/arena" element={<ProtectedRoute><PracticeArena /></ProtectedRoute>} />
            <Route path="/course/:id/challenges" element={<ProtectedRoute><ChallengeListPage /></ProtectedRoute>} />
            <Route path="/challenges/:challengeId" element={<ProtectedRoute><ChallengeRunnerPage /></ProtectedRoute>} />
            <Route path="/pay/:courseId" element={<ProtectedRoute><PayPage /></ProtectedRoute>} />
            <Route path="/certificate" element={<ProtectedRoute><Certificate /></ProtectedRoute>} />
            <Route path="/internship-certificate" element={<ProtectedRoute><InternshipCertificate /></ProtectedRoute>} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/refund" element={<Refund />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/internship" element={<Internship />} />
            {/* Internship application flow (M-0XX): the catalog stays public,
                a program detail is linkable, and only the application form
                itself is auth-gated. */}
            <Route path="/internship/:slug" element={<InternshipProgramDetail />} />
            <Route path="/internship/:slug/apply" element={<ProtectedRoute><InternshipApply /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
      </main>

      {/* Structured GFG-inspired footer */}
      <footer className="bg-nx-surface border-t border-nx-border no-print">
        <div className="container mx-auto px-4 py-10 sm:py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">

            {/* Brand column */}
            <div className="space-y-3">
              <Link to="/" className="inline-block font-extrabold tracking-tight text-nx-text text-lg">
                EduNexus<span className="text-nx-primary font-black ml-1.5 text-sm uppercase tracking-widest">Pro</span>
              </Link>
              <p className="text-nx-text-muted text-sm font-medium">Learn. Build. Grow.</p>
              <p className="text-nx-text-muted text-sm leading-relaxed max-w-xs">
                Free engineering learning platform. Learn to code, build real projects and get certified.
              </p>
              <Link to="/about" className="inline-block text-sm text-nx-text-muted hover:text-nx-primary transition-colors">
                About Us
              </Link>
            </div>

            {/* Learning */}
            <div className="space-y-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-nx-text-subtle">Learning</h2>
              <nav aria-label="Footer learning links" className="flex flex-col items-start gap-2 text-sm">
                <Link to="/courses" className="text-nx-text-muted hover:text-nx-primary transition-colors">All Courses</Link>
                <Link to="/paths" className="text-nx-text-muted hover:text-nx-primary transition-colors">Learning Paths</Link>
                <Link to="/courses?category=programming" className="text-nx-text-muted hover:text-nx-primary transition-colors">Programming</Link>
                <Link to="/courses?category=web-development" className="text-nx-text-muted hover:text-nx-primary transition-colors">Web Development</Link>
                <Link to="/courses?category=embedded-systems" className="text-nx-text-muted hover:text-nx-primary transition-colors">Electronics &amp; Embedded Systems</Link>
              </nav>
            </div>

            {/* Student Resources */}
            <div className="space-y-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-nx-text-subtle">Student Resources</h2>
              <nav aria-label="Footer student resources" className="flex flex-col items-start gap-2 text-sm">
                <Link to="/practice/arena" className="text-nx-text-muted hover:text-nx-primary transition-colors">Practice Arena</Link>
                <Link to="/dashboard" className="text-nx-text-muted hover:text-nx-primary transition-colors">Student Dashboard</Link>
                <Link to="/certificate" className="text-nx-text-muted hover:text-nx-primary transition-colors">My Certificates</Link>
                <Link to="/verify" className="text-nx-text-muted hover:text-nx-primary transition-colors">Verify Certificate</Link>
                <Link to="/internship" className="text-nx-text-muted hover:text-nx-primary transition-colors">Internship Programs</Link>
              </nav>
            </div>

            {/* Support & Legal */}
            <div className="space-y-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-nx-text-subtle">Support &amp; Legal</h2>
              <nav aria-label="Footer support and legal" className="flex flex-col items-start gap-2 text-sm">
                <Link to="/contact" className="text-nx-text-muted hover:text-nx-primary transition-colors">Contact Us</Link>
                <Link to="/privacy" className="text-nx-text-muted hover:text-nx-primary transition-colors">Privacy Policy</Link>
                <Link to="/terms" className="text-nx-text-muted hover:text-nx-primary transition-colors">Terms of Service</Link>
                <Link to="/refund" className="text-nx-text-muted hover:text-nx-primary transition-colors">Refund Policy</Link>
              </nav>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="mt-10 pt-6 border-t border-nx-border flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-nx-text-subtle text-center sm:text-left">
              © 2026 EduNexus Pro. All rights reserved.
            </p>
            <div className="flex items-center justify-center gap-2">
              {hasTelegramUrl && (
                <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="EduNexus Pro on Telegram" title="Telegram" className="p-2.5 rounded-nx-control border border-nx-border text-nx-text-muted hover:text-nx-signal hover:border-nx-border-strong hover:bg-nx-raised transition-colors">
                  <Send size={16} aria-hidden="true" />
                </a>
              )}
              {hasLinkedInUrl && (
                <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" aria-label="EduNexus Pro on LinkedIn" title="LinkedIn" className="p-2.5 rounded-nx-control border border-nx-border text-nx-text-muted hover:text-nx-signal hover:border-nx-border-strong hover:bg-nx-raised transition-colors">
                  <LinkedInIcon size={16} />
                </a>
              )}
              {hasGoogleReviewUrl && (
                <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer" aria-label="Write a Google Review for EduNexus Pro" title="Write a Google Review" className="p-2.5 rounded-nx-control border border-nx-border text-nx-text-muted hover:text-nx-primary hover:border-nx-border-strong hover:bg-nx-raised transition-colors">
                  <Star size={16} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <UIProvider>
        <ThemeProvider>
          {/* reducedMotion="user" makes Framer Motion honour the OS setting.
              The CSS block in index.css only reaches CSS keyframes/transitions —
              Framer animates via inline transform, so without this every
              whileInView/initial stagger keeps running for users who asked the
              system to minimise motion (master task §21). */}
          <MotionConfig reducedMotion="user">
            <Router>
              <ScrollToTop />
              <AppRoutes />
            </Router>
          </MotionConfig>
        </ThemeProvider>
      </UIProvider>
    </AuthProvider>
  );
}

export default App;
