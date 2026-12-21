import React from 'react';
import { ArrowLeft, ChevronRight, GraduationCap, List } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import BackButton from '../atoms/BackButton';

interface CourseHeroProps {
  courseId: string | undefined;
  courseTitle?: string;
  weekTitle?: string;
  topicTitle?: string;
  viewState: 'course-home' | 'module-home' | 'topic-reader';
  setViewState: (state: 'course-home' | 'module-home' | 'topic-reader') => void;
  mobileView?: 'chapters' | 'content';
  onBackClick?: () => void;
}

const CourseHero: React.FC<CourseHeroProps> = ({
  courseId,
  courseTitle = 'Specialized Track',
  weekTitle,
  topicTitle,
  viewState,
  setViewState,
  mobileView = 'chapters',
  onBackClick
}) => {
  const navigate = useNavigate();
  const isMobileContent = mobileView === 'content';

  const handleBack = () => {
    if (viewState === 'topic-reader') {
      setViewState('module-home');
    } else if (viewState === 'module-home') {
      setViewState('course-home');
      if (isMobileContent && onBackClick) {
        onBackClick();
      }
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <div className="space-y-3.5 border-b border-nx-border pb-4">
      {/* Breadcrumbs Navigation */}
      <nav className="flex flex-wrap items-center gap-1.5 text-[12px] sm:text-[12px] font-semibold text-nx-text0">
        <Link to="/dashboard" className="hover:text-blue-400 transition-colors">Dashboard</Link>
        <ChevronRight size={10} className="text-slate-800 shrink-0" />
        <button type="button"
          onClick={() => setViewState('course-home')}
          className={`hover:text-blue-400 transition-colors uppercase cursor-pointer truncate max-w-[130px] sm:max-w-[220px] md:max-w-[280px] ${
            viewState === 'course-home' ? 'text-nx-text-muted font-bold' : ''
          }`}
        >
          {courseTitle}
        </button>
        {viewState !== 'course-home' && weekTitle && (
          <>
            <ChevronRight size={10} className="text-slate-800 shrink-0" />
            <button type="button"
              onClick={() => setViewState('module-home')}
              className={`hover:text-cyan-400 transition-colors uppercase cursor-pointer truncate max-w-[130px] sm:max-w-[220px] md:max-w-[280px] ${
                viewState === 'module-home' ? 'text-cyan-400 font-bold' : ''
              }`}
            >
              {weekTitle}
            </button>
          </>
        )}
        {viewState === 'topic-reader' && topicTitle && (
          <>
            <ChevronRight size={10} className="text-slate-800 shrink-0" />
            <span className="text-amber-400 truncate max-w-[120px] sm:max-w-none">{topicTitle}</span>
          </>
        )}
      </nav>

      {/* Hero Control Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          {viewState === 'course-home' ? (
            <BackButton label="Back" className="border border-nx-border bg-nx-surface hover:bg-nx-raised px-4 py-2.5" />
          ) : (
            <button type="button"
              onClick={handleBack}
              className="flex items-center gap-2 text-nx-text-muted hover:text-nx-text transition text-[12px] sm:text-xs font-bold bg-nx-surface hover:bg-nx-surface border border-nx-border hover:border-nx-border px-4 py-2.5 rounded-xl shadow-sm group cursor-pointer"
            >
              <ArrowLeft size={14} className="text-nx-signal group-hover:-translate-x-0.5 transition-transform" />
              {viewState === 'topic-reader' ? 'Back to Outline' : 'Back to Overview'}
            </button>
          )}
          {/* Mobile-only: reopen the collapsible course chapters sidebar */}
          {mobileView === 'content' && (
            <button type="button"
              onClick={onBackClick}
              className="md:hidden flex items-center gap-2 text-cyan-400 hover:text-nx-text transition text-[12px] font-bold bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/20 hover:border-cyan-500/40 px-3 py-2.5 rounded-xl cursor-pointer"
              aria-label="Open course chapters navigation"
            >
              <List size={14} className="text-cyan-400" /> Chapters
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <GraduationCap className="text-blue-400" size={16} />
          <span className="text-[12px] uppercase tracking-widest text-nx-text-muted font-black bg-nx-surface px-3 py-1 rounded-full border border-nx-border shadow-inner">
            {courseId} Track
          </span>
        </div>
      </div>
    </div>
  );
};

export default CourseHero;
