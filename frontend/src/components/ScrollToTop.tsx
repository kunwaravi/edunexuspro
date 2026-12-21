import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * P6-P7 UX: every newly opened route starts at the top of the page.
 * - Browser scroll restoration is disabled ('manual') so back/forward history
 *   traversals also land cleanly at the top instead of jumping mid-page.
 * - Intentional hash navigation (#section links, e.g. /#learning-paths) is
 *   preserved by scrolling to the matching element once it has rendered.
 * - Only pathname/hash changes trigger the jump, so in-page filter changes
 *   (query-string updates) don't disturb the user's scroll position.
 */
const ScrollToTop: React.FC = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      // Content above the target can still grow after first paint (async
      // course/stat fetches, images). Re-align until the target's document
      // offset is stable for a few ticks, then stop.
      let attempts = 0;
      let lastOffset: number | null = null;
      let stableTicks = 0;
      let cancelled = false;

      const align = () => {
        if (cancelled) return;
        const el = document.getElementById(id);
        if (el) {
          const offset = el.getBoundingClientRect().top + window.scrollY;
          if (lastOffset !== null && Math.abs(offset - lastOffset) < 2) stableTicks += 1;
          else stableTicks = 0;
          lastOffset = offset;
          if (attempts === 0 || stableTicks < 3) {
            el.scrollIntoView({ block: 'start', behavior: 'auto' });
          }
          if (stableTicks >= 3) return;
        }
        if (attempts >= 20) return;
        attempts += 1;
        window.setTimeout(align, 100);
      };
      align();
      return () => {
        cancelled = true;
      };
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
};

export default ScrollToTop;
