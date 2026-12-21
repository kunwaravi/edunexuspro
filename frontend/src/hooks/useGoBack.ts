import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * History-aware back navigation.
 * Uses the browser's own history (mouse back buttons / trackpad swipe / mobile
 * gestures remain native and untouched). When there is no in-app previous page
 * (direct URL visit / first entry), falls back to the homepage.
 */
export const useGoBack = () => {
  const navigate = useNavigate();
  return useCallback(() => {
    const idx = typeof window !== 'undefined' && window.history.state && typeof window.history.state.idx === 'number'
      ? window.history.state.idx
      : 0;
    if (idx > 0) navigate(-1);
    else navigate('/', { replace: false });
  }, [navigate]);
};
