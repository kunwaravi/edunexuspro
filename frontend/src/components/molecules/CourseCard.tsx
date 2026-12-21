import React from 'react';
import { Hourglass, ArrowRight, CheckCircle2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Card from '../atoms/Card';
import CourseBanner from './CourseBanner';
import CourseShareButton from './CourseShareButton';

interface SyllabusItem {
  week: number;
  title: string;
  details: string;
}

interface CourseCardProps {
  id: string;
  title: string;
  desc: string;
  icon?: LucideIcon;
  color?: string; // Gradient string for header
  barColor?: string; // Tailwind color class for progress bar
  progress?: number;
  weekCompleted?: number;
  totalWeeks?: number;
  completed?: boolean;
  // --- API-driven catalog fields (TASK 5/6): every value below comes from the
  // catalog endpoint — nothing here is hardcoded/derived client-side. ---
  slug?: string; // preferred navigation target (/course/:slug), falls back to id
  categoryName?: string;
  difficulty?: string;
  duration?: string;
  moduleCount?: number;
  certificateAvailable?: boolean;
  featured?: boolean;
  price?: number | null;
  thumbnail?: string;
  // TASK 6: course-specific banner (Course.banner from the API) + admin
  // "Coming Soon" state — both drive the new professional card layout.
  banner?: string | null;
  comingSoon?: boolean;
  tags?: string[];
  syllabus?: SyllabusItem[];
  type?: 'catalog' | 'dashboard';
  onAction?: (id: string) => void;
}

/**
 * CourseCard — P6-006 fCC-style redesign.
 * Catalog variant: flat navy surface, 1px border, clear hierarchy (category →
 * title → description → meta → gold CTA), learning-free messaging, no price.
 * Dashboard variant: progress-focused card for the learner's active courses.
 */
const CourseCard: React.FC<CourseCardProps> = ({
  id,
  title,
  desc,
  icon: Icon,
  color = 'from-blue-500 to-blue-700',
  progress = 0,
  weekCompleted = 0,
  totalWeeks,
  completed = false,
  slug,
  categoryName,
  difficulty,
  duration,
  moduleCount,
  certificateAvailable,
  featured = false,
  thumbnail,
  banner,
  comingSoon = false,
  tags = [],
  type = 'dashboard',
  onAction,
}) => {
  if (type === 'catalog') {
    return (
      <Card className="h-full relative overflow-hidden border-nx-border hover:border-nx-primary/70 transition-colors duration-200" variant="default">
        {/* COURSE BANNER — course-specific visual from the API (lazy, graceful
            fallback to a category visual on missing/broken image) */}
        <div className="relative shrink-0 border-b border-nx-border">
          <CourseBanner
            banner={banner || thumbnail || null}
            alt={`${title} course banner`}
            fallbackColor={color}
            fallbackIcon={Icon}
            aspectClass="aspect-[16/7]"
          />
          {/* Featured / Coming Soon badges (never color-only) */}
          {(featured || comingSoon) && (
            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
              {featured && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-nx-control bg-nx-bg/90 border border-nx-primary/60 text-nx-primary text-[12px] font-semibold tracking-wide">
                  Featured
                </span>
              )}
              {comingSoon && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-nx-control bg-nx-bg/90 border border-nx-border-strong text-nx-text text-[12px] font-semibold tracking-wide">
                  <Hourglass size={12} aria-hidden="true" /> Coming Soon
                </span>
              )}
            </div>
          )}
        </div>

        <div className="p-5 flex-1 flex flex-col space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            {categoryName ? (
              <span className="text-[12px] font-semibold text-nx-signal truncate">
                {categoryName}
              </span>
            ) : (
              <span />
            )}
            <span className="text-[12px] font-medium text-nx-text-subtle shrink-0">
              {difficulty || 'All Levels'}
            </span>
          </div>

          <div className="space-y-1.5 min-w-0">
            <h3 className="text-lg font-bold text-nx-text leading-snug">{title}</h3>
            <p className="text-nx-text-muted text-sm leading-relaxed line-clamp-2">{desc}</p>
          </div>

          {(duration || moduleCount !== undefined || certificateAvailable || tags.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {duration && (
                <span className="text-[12px] font-medium text-nx-text-muted bg-nx-raised px-2 py-0.5 rounded border border-nx-border">
                  ⏱ {duration}
                </span>
              )}
              {moduleCount !== undefined && (
                <span className="text-[12px] font-medium text-nx-text-muted bg-nx-raised px-2 py-0.5 rounded border border-nx-border">
                  {moduleCount} Modules
                </span>
              )}
              {certificateAvailable && (
                <span className="text-[12px] font-semibold text-nx-success bg-nx-success/10 px-2 py-0.5 rounded border border-nx-success/30">
                  Certificate
                </span>
              )}
              {tags.map((tag) => (
                <span key={tag} className="text-[12px] font-medium text-nx-text-muted bg-nx-raised px-2 py-0.5 rounded border border-nx-border">
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Free · Share · Start Course */}
          <div className="pt-4 mt-auto border-t border-nx-border flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-nx-success">
              <CheckCircle2 size={13} aria-hidden="true" /> Free to learn
            </span>

            <div className="flex items-center gap-2">
              <CourseShareButton
                courseTitle={title}
                courseDescription={desc}
                slug={slug}
                id={id}
              />
              {comingSoon ? (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="This course is coming soon"
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3.5 py-2.5 rounded-nx-control border border-nx-border bg-nx-raised text-nx-text-subtle cursor-not-allowed"
                >
                  <Hourglass size={12} /> Coming Soon
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onAction?.(slug || id)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2.5 rounded-nx-control bg-nx-accent text-nx-on-accent hover:bg-nx-accent-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nx-focus/60"
                >
                  View Course <ArrowRight size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>
    );
  }

  // Dashboard version — flat fCC-style progress card (no gradient banner).
  return (
    <Card
      onClick={() => onAction?.(slug || id)}
      hoverable
      className="group h-full border-nx-border hover:border-nx-accent/60"
    >
      <div className="p-5 flex-1 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-nx-control bg-nx-raised border border-nx-border text-nx-primary shrink-0">
            {Icon && <Icon size={20} aria-hidden="true" />}
          </span>
          <span
            className={`text-[12px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
              completed
                ? 'bg-nx-success/10 border-nx-success/30 text-nx-success'
                : progress > 0
                  ? 'bg-nx-accent/10 border-nx-accent/40 text-nx-primary'
                  : 'bg-nx-raised border-nx-border text-nx-text-subtle'
            }`}
          >
            {completed
              ? 'Completed'
              : progress > 0
                ? (totalWeeks ? `Week ${weekCompleted}/${totalWeeks}` : `${progress}%`)
                : 'Not started'}
          </span>
        </div>

        <div className="min-w-0">
          <h3 className="text-base font-bold text-nx-text leading-snug group-hover:text-nx-primary transition-colors">
            {title}
          </h3>
          <p className="text-nx-text-muted text-sm leading-relaxed line-clamp-2 mt-1.5">
            {desc}
          </p>
        </div>

        <div className="mt-auto space-y-2 pt-3 border-t border-nx-border">
          <div className="flex justify-between items-center text-[12px]">
            <span className="text-nx-text-subtle">Progress</span>
            <span className="font-semibold text-nx-text">{progress}%</span>
          </div>
          <div className="w-full h-1.5 bg-nx-raised rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${completed ? 'bg-nx-success' : 'bg-nx-accent'}`}
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <span className={`inline-flex items-center gap-1 text-xs font-semibold ${completed ? 'text-nx-success' : 'text-nx-primary'}`}>
            {completed ? 'Review course' : progress > 0 ? 'Continue course' : 'Start course'} →
          </span>
        </div>
      </div>
    </Card>
  );

};

export default CourseCard;
