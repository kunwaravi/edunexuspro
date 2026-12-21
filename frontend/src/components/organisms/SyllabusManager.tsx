import React, { useState } from 'react';
import { ChevronRight, Home, Map as MapIcon, List, Code2, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import ProgressMap from './ProgressMap';

interface Week {
  week: number;
  title: string;
}

interface SyllabusManagerProps {
  weeks: Week[];
  activeWeekIndex: number;
  setActiveWeekIndex: (index: number) => void;
  currentWeek: number;
  completedPercentage: number;
  onWeekChange?: () => void;
  viewState?: 'course-home' | 'module-home' | 'topic-reader';
  setViewState?: (state: 'course-home' | 'module-home' | 'topic-reader') => void;
  // D3: per-course interactive-challenge counts drive the sidebar "Challenges" entry.
  courseId?: string;
  challengeTotal?: number;
  challengeCompleted?: number;
  // D1e: per-course practice-arena category — the sidebar "Practice" entry is
  // shown only when the course has a seeded practice set (CADD & BIM → 'Design').
  practiceCategory?: string;
}

const SyllabusManager: React.FC<SyllabusManagerProps> = ({
  weeks,
  activeWeekIndex,
  setActiveWeekIndex,
  currentWeek,
  completedPercentage,
  onWeekChange,
  viewState = 'course-home',
  setViewState,
  courseId,
  challengeTotal = 0,
  challengeCompleted = 0,
  practiceCategory
}) => {
  const [showMap, setShowMap] = useState(false);
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completedPercentage / 100) * circumference;

  return (
    <div className="w-full bg-nx-surface border border-nx-border rounded-2xl p-4 space-y-3.5">
      <h2 className="text-lg font-extrabold tracking-tight px-2 pb-2 border-b border-nx-border text-nx-text">Course Chapters</h2>
      
      {/* Circular Progress Widget in Sidebar */}
      <div className="flex items-center gap-3.5 p-3 bg-nx-surface border border-nx-border/85 rounded-xl shadow-inner">
        <div className="relative flex items-center justify-center shrink-0">
          <svg className="w-12 h-12 transform -rotate-90">
            <circle
              cx="24"
              cy="24"
              r={radius}
              className="text-slate-800"
              strokeWidth="3"
              stroke="currentColor"
              fill="transparent"
            />
            <circle
              cx="24"
              cy="24"
              r={radius}
              className="text-cyan-400 transition-all duration-750 ease-out animate-pulse-slow"
              strokeWidth="3"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              stroke="currentColor"
              fill="transparent"
            />
          </svg>
          <span className="absolute text-[12px] font-black text-nx-text">{completedPercentage}%</span>
        </div>
        <div>
          <h3 className="text-xs font-extrabold text-nx-text tracking-wider">Track Progress</h3>
          <p className="text-[12px] font-bold text-nx-text-muted uppercase mt-0.5">{currentWeek} of {weeks.length} Chapters Completed</p>
        </div>
      </div>
      
      {/* List ↔ Map toggle (issue #73) */}
      <div className="flex rounded-lg border border-nx-border overflow-hidden">
        <button type="button"
          onClick={() => setShowMap(false)}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[12px] font-bold transition-colors ${
            !showMap ? 'bg-cyan-500/15 text-cyan-400' : 'bg-nx-surface text-nx-text0 hover:text-nx-text'
          }`}
        >
          <List size={12} /> List
        </button>
        <button type="button"
          onClick={() => setShowMap(true)}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[12px] font-bold transition-colors ${
            showMap ? 'bg-cyan-500/15 text-cyan-400' : 'bg-nx-surface text-nx-text0 hover:text-nx-text'
          }`}
        >
          <MapIcon size={12} /> Map
        </button>
      </div>

      {showMap ? (
        <ProgressMap
          weeks={weeks}
          currentWeek={currentWeek}
          activeWeekIndex={activeWeekIndex}
          setActiveWeekIndex={setActiveWeekIndex}
          onNodeClick={() => {
            if (setViewState) {
              setViewState('module-home');
              onWeekChange?.();
            }
          }}
        />
      ) : (
      <div className="space-y-2.5">
        {/* Course Home Overview Button */}
        <button type="button"
          onClick={() => {
            if (setViewState) {
              setViewState('course-home');
              onWeekChange?.();
            }
          }}
          className={`w-full text-left p-3.5 rounded-xl border flex items-center justify-between transition-all duration-200 group cursor-pointer ${
            viewState === 'course-home'
              ? 'bg-cyan-500/10 border-cyan-500/50 text-white shadow-lg shadow-cyan-500/5' 
              : 'bg-nx-raised border-nx-border text-nx-text hover:bg-nx-raised hover:border-nx-border-strong'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg transition-colors ${
              viewState === 'course-home'
                ? 'bg-cyan-500/20 text-cyan-400' 
                : 'bg-nx-raised text-nx-text-muted'
            }`}>
              <Home size={18} />
            </div>
            <div>
              <p className="text-xs text-nx-text-muted font-semibold">Overview</p>
              <h4 className="text-sm font-bold">Course Syllabus Outline</h4>
            </div>
          </div>
          <ChevronRight size={16} className="text-nx-text0 group-hover:translate-x-0.5 transition-transform" />
        </button>

        {/* D3: Interactive Challenges entry — shown only for courses that have
            challenge content (avoids a dead-end link on the other 6 tracks). */}
        {courseId && challengeTotal > 0 && (
          <Link
            to={`/course/${courseId}/challenges`}
            className="w-full text-left p-3.5 rounded-xl border flex items-center justify-between transition-all duration-200 group cursor-pointer bg-nx-raised border-nx-border text-nx-text hover:bg-nx-raised hover:border-nx-border-strong"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg transition-colors bg-emerald-500/15 text-emerald-400">
                <Code2 size={18} />
              </div>
              <div>
                <p className="text-xs text-nx-text-muted font-semibold">Challenges</p>
                <h4 className="text-sm font-bold">
                  {challengeCompleted}/{challengeTotal} completed
                </h4>
              </div>
            </div>
            <ChevronRight size={16} className="text-nx-text0 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        )}

        {/* D1e: Practice Arena entry — shown only for courses that have a
            seeded practice category (avoids a dead-end link on other tracks). */}
        {courseId && practiceCategory && (
          <Link
            to={`/practice/arena?category=${practiceCategory}`}
            className="w-full text-left p-3.5 rounded-xl border flex items-center justify-between transition-all duration-200 group cursor-pointer bg-nx-raised border-nx-border text-nx-text hover:bg-nx-raised hover:border-nx-border-strong"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg transition-colors bg-sky-500/15 text-sky-400">
                <Target size={18} />
              </div>
              <div>
                <p className="text-xs text-nx-text-muted font-semibold">Practice</p>
                <h4 className="text-sm font-bold">{practiceCategory} Practice Arena</h4>
              </div>
            </div>
            <ChevronRight size={16} className="text-nx-text0 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        )}

        {weeks.map((week, index) => {
          const isUnlocked = index <= currentWeek;
          const isCompleted = index < currentWeek;
          const isActive = index === activeWeekIndex && viewState !== 'course-home';
          
          return (
            <button type="button"
              key={index}
              disabled={!isUnlocked}
              onClick={() => {
                setActiveWeekIndex(index);
                if (setViewState) {
                  setViewState('module-home');
                }
                onWeekChange?.();
              }}
              className={`w-full text-left p-3.5 rounded-xl border flex items-center justify-between transition-all duration-200 group ${
                isActive 
                  ? 'bg-cyan-500/10 border-cyan-500/50 text-white shadow-lg shadow-cyan-500/5' 
                  : isUnlocked 
                    ? 'bg-nx-raised border-nx-border text-nx-text hover:bg-nx-raised hover:border-nx-border-strong' 
                    : 'bg-nx-raised border-nx-border text-nx-text0 opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {/* Circular state badge (#79, showcase §03) */}
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-black shrink-0 transition-colors ${
                  isCompleted
                    ? 'bg-emerald-500/15 border border-emerald-500 text-emerald-400'
                    : isUnlocked
                      ? 'bg-nx-raised border border-nx-border text-cyan-400'
                      : 'bg-nx-raised border border-nx-border text-nx-text0'
                }`}>
                  {isCompleted ? '✓' : isUnlocked ? week.week : '🔒'}
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] text-nx-text-muted font-semibold">Chapter {week.week}</p>
                  <h4 className="text-sm font-bold leading-snug break-words md:truncate">{week.title}</h4>
                </div>
              </div>
              {isUnlocked && <ChevronRight size={16} className="shrink-0 text-nx-text0 group-hover:translate-x-0.5 transition-transform" />}
            </button>
          );
        })}
      </div>
      )}
    </div>
  );
};

export default SyllabusManager;
