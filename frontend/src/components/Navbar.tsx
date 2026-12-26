import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LogOut, Menu, X, Sun, Moon, ChevronDown, LayoutDashboard, User, Settings,
  BadgeCheck, ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { useTheme } from '../context/ThemeContext';
import NotificationBell from './molecules/NotificationBell';
import SearchPalette from './molecules/SearchPalette';

interface NavLink {
  to: string;
  label: string;
}

const RESOURCE_LINKS: NavLink[] = [
  { to: '/paths', label: 'Learning Paths' },
  { to: '/internship', label: 'Internship Programs' },
  { to: '/forum', label: 'Forum' },
  { to: '/verify', label: 'Verify Certificate' },
];

const DESKTOP_PRIMARY_LINKS: NavLink[] = [
  { to: '/', label: 'Home' },
  { to: '/courses', label: 'Courses' },
  { to: '/practice/arena', label: 'Practice' },
];

const MOBILE_LEARN_LINKS: NavLink[] = [
  { to: '/', label: 'Home' },
  { to: '/courses', label: 'Courses' },
  { to: '/practice/arena', label: 'Practice Arena' },
  { to: '/paths', label: 'Learning Paths' },
];

const MOBILE_EXPLORE_LINKS: NavLink[] = [
  { to: '/internship', label: 'Internship Programs' },
  { to: '/forum', label: 'Forum' },
  { to: '/verify', label: 'Verify Certificate' },
];

const MOBILE_LEGAL_LINKS: NavLink[] = [
  { to: '/about', label: 'About Us' },
  { to: '/contact', label: 'Contact Us' },
  { to: '/terms', label: 'Terms of Service' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/refund', label: 'Refund Policy' },
];

const Navbar = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useUI();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isResourcesOpen, setIsResourcesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const resourcesRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close all menus on route change.
  useEffect(() => {
    setIsMenuOpen(false);
    setIsProfileOpen(false);
    setIsResourcesOpen(false);
  }, [pathname]);

  // Escape closes all menus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
        setIsProfileOpen(false);
        setIsResourcesOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Close dropdowns on outside click.
  useEffect(() => {
    if (!isProfileOpen && !isResourcesOpen) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setIsProfileOpen(false);
      }
      if (resourcesRef.current && !resourcesRef.current.contains(target)) {
        setIsResourcesOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [isProfileOpen, isResourcesOpen]);

  // Close mobile drawer if viewport crosses into desktop layout.
  useEffect(() => {
    if (!isMenuOpen) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    if (mq.matches) {
      setIsMenuOpen(false);
      return;
    }
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsMenuOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [isMenuOpen]);

  // Drawer: focus trap + body scroll lock + focus restore.
  useEffect(() => {
    if (!isMenuOpen) return;
    const panel = drawerRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusableSel = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const first = panel?.querySelector<HTMLElement>(focusableSel);
    first?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(focusableSel)).filter(
        (el) => el.offsetParent !== null
      );
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === firstItem || !panel.contains(active))) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && (active === lastItem || !panel.contains(active))) {
        e.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = originalOverflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);

  const handleLogout = () => {
    closeMenu();
    setIsProfileOpen(false);
    logout();
    addToast('Successfully signed out.', 'info');
    navigate('/login');
  };

  const initials = user?.name
    ? user.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'EN';

  const isActive = (to: string) => pathname === to.split('?')[0];
  const isResourcesActive = RESOURCE_LINKS.some((l) => pathname === l.to || pathname.startsWith(`${l.to}/`));

  const desktopLinkClass = (active: boolean) =>
    `px-3 py-2 rounded-nx-control text-sm font-medium transition-colors ${
      active
        ? 'bg-nx-raised text-nx-primary'
        : 'text-nx-text-muted hover:bg-nx-raised hover:text-nx-text'
    }`;

  const drawerLinkClass = (to: string) =>
    `flex items-center px-3 py-2.5 rounded-nx-control text-sm font-medium transition-colors ${
      isActive(to)
        ? 'bg-nx-raised text-nx-primary border border-nx-primary/30'
        : 'text-nx-text-muted hover:bg-nx-raised hover:text-nx-text border border-transparent'
    }`;

  const drawer = createPortal(
    <AnimatePresence>
      {isMenuOpen && (
        <>
          <motion.div
            key="nav-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-sm"
            onClick={closeMenu}
            aria-hidden="true"
          />
          <motion.aside
            key="nav-drawer"
            ref={drawerRef}
            id="main-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed inset-y-0 right-0 z-[10000] w-full max-w-sm bg-nx-bg border-l border-nx-border shadow-2xl flex flex-col no-print"
          >
            {/* Drawer header */}
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-nx-border shrink-0">
              <Link to={user ? '/dashboard' : '/'} onClick={closeMenu} className="flex items-center gap-2.5 min-w-0">
                <img src="/logo-nav.webp" alt="" width={28} height={28} className="h-7 w-auto shrink-0 dark:brightness-0 dark:invert" />
                <span className="font-extrabold tracking-tight text-nx-text text-base truncate">
                  EduNexus<span className="text-nx-primary font-black ml-1 text-xs uppercase tracking-widest">Pro</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={closeMenu}
                aria-label="Close menu"
                className="p-2 rounded-nx-control text-nx-text-muted hover:text-nx-text hover:bg-nx-raised transition-colors shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            {/* Scrollable groups */}
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              <section aria-labelledby="nav-learn">
                <p id="nav-learn" className="px-3 pb-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-nx-text-subtle">
                  Learn
                </p>
                <div className="grid gap-0.5">
                  {MOBILE_LEARN_LINKS.map((l) => (
                    <Link key={l.to} to={l.to} onClick={closeMenu} className={drawerLinkClass(l.to)} aria-current={isActive(l.to) ? 'page' : undefined}>
                      {l.label}
                    </Link>
                  ))}
                </div>
              </section>

              <section aria-labelledby="nav-explore">
                <p id="nav-explore" className="px-3 pb-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-nx-text-subtle">
                  Explore
                </p>
                <div className="grid gap-0.5">
                  {MOBILE_EXPLORE_LINKS.map((l) => (
                    <Link key={l.to} to={l.to} onClick={closeMenu} className={drawerLinkClass(l.to)} aria-current={isActive(l.to) ? 'page' : undefined}>
                      {l.label}
                    </Link>
                  ))}
                </div>
              </section>

              {user && (
                <section aria-labelledby="nav-account">
                  <p id="nav-account" className="px-3 pb-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-nx-text-subtle">
                    Account · {user.name?.split(' ')[0] || ''}
                  </p>
                  <div className="grid gap-0.5">
                    {[
                      { to: '/dashboard', label: 'Dashboard' },
                      { to: '/notifications', label: 'Notifications' },
                      { to: '/profile', label: 'My Profile' },
                      { to: '/settings', label: 'Settings' },
                      { to: '/certificate', label: 'My Certificates' },
                      ...(user.role === 'ADMIN' ? [{ to: '/admin', label: 'Admin Portal' }] : []),
                    ].map((l) => (
                      <Link key={l.to} to={l.to} onClick={closeMenu} className={drawerLinkClass(l.to)} aria-current={isActive(l.to) ? 'page' : undefined}>
                        {l.label}
                      </Link>
                    ))}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-nx-control text-sm font-medium text-nx-danger hover:bg-nx-danger/10 transition-colors w-full text-left"
                    >
                      <LogOut size={16} className="shrink-0" /> Sign Out
                    </button>
                  </div>
                </section>
              )}

              <section aria-labelledby="nav-company">
                <p id="nav-company" className="px-3 pb-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-nx-text-subtle">
                  Company &amp; Legal
                </p>
                <div className="grid gap-0.5">
                  {MOBILE_LEGAL_LINKS.map((l) => (
                    <Link key={l.to} to={l.to} onClick={closeMenu} className={drawerLinkClass(l.to)} aria-current={isActive(l.to) ? 'page' : undefined}>
                      {l.label}
                    </Link>
                  ))}
                </div>
              </section>
            </div>

            {/* Drawer footer */}
            <div className="border-t border-nx-border px-4 py-3 shrink-0 space-y-2.5">
              <button
                type="button"
                onClick={toggleTheme}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-nx-control text-sm font-medium text-nx-text-muted hover:bg-nx-raised hover:text-nx-text border border-nx-border transition-colors"
              >
                {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
                {theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              </button>
              {!user && (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={closeMenu}
                    className="inline-flex items-center justify-center rounded-nx-control border border-nx-border-strong px-4 py-2.5 text-sm font-bold text-nx-text hover:bg-nx-raised transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeMenu}
                    className="inline-flex items-center justify-center rounded-nx-control bg-nx-accent px-4 py-2.5 text-sm font-bold text-nx-on-accent hover:bg-nx-accent-strong transition-colors"
                  >
                    Get Started
                  </Link>
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body
  );

  return (
    <>
      <nav className={`sticky top-0 z-50 border-b border-nx-border bg-nx-bg/95 backdrop-blur-xl py-3 no-print transition-shadow duration-200 ${
        scrolled ? 'shadow-lg shadow-black/10' : ''
      }`}>
        <div className="container mx-auto px-4 flex items-center justify-between gap-2 sm:gap-3">

          <div className="flex items-center gap-3 lg:gap-6 min-w-0">
            {/* Brand */}
            <Link to={user ? '/dashboard' : '/'} className="group flex items-center gap-2.5 select-none shrink-0">
              <img src="/logo-nav.webp" alt="EduNexus logo" width={32} height={32} loading="eager" decoding="async" className="h-8 w-auto dark:brightness-0 dark:invert" />
              <span className="font-extrabold tracking-tight text-nx-text text-lg sm:text-xl">
                EduNexus<span className="hidden sm:inline text-nx-primary font-black ml-1 text-sm uppercase tracking-widest">Pro</span>
              </span>
            </Link>

            {/* Desktop primary navigation */}
            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-0.5">
              {DESKTOP_PRIMARY_LINKS.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  aria-current={isActive(l.to) ? 'page' : undefined}
                  className={desktopLinkClass(isActive(l.to))}
                >
                  {l.label}
                </Link>
              ))}

              {/* Resources dropdown */}
              <div className="relative" ref={resourcesRef}>
                <button
                  type="button"
                  onClick={() => setIsResourcesOpen((v) => !v)}
                  aria-expanded={isResourcesOpen}
                  aria-haspopup="menu"
                  aria-controls="nav-resources-menu"
                  className={`inline-flex items-center gap-1 ${desktopLinkClass(isResourcesActive)}`}
                >
                  Resources
                  <ChevronDown size={14} className={`transition-transform ${isResourcesOpen ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence>
                  {isResourcesOpen && (
                    <motion.div
                      id="nav-resources-menu"
                      role="menu"
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.14 }}
                      className="absolute left-0 mt-2 w-56 bg-nx-surface border border-nx-border rounded-nx-card shadow-xl overflow-hidden z-50 p-1.5"
                    >
                      {RESOURCE_LINKS.map((l) => (
                        <Link
                          key={l.to}
                          to={l.to}
                          role="menuitem"
                          onClick={() => setIsResourcesOpen(false)}
                          className={`flex items-center px-3 py-2 rounded-nx-control text-sm font-medium transition-colors ${
                            isActive(l.to)
                              ? 'bg-nx-raised text-nx-primary'
                              : 'text-nx-text-muted hover:bg-nx-raised hover:text-nx-text'
                          }`}
                        >
                          {l.label}
                        </Link>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link
                to="/about"
                aria-current={isActive('/about') ? 'page' : undefined}
                className={desktopLinkClass(isActive('/about'))}
              >
                About Us
              </Link>
            </nav>
          </div>

          {/* Right controls — desktop only; mobile header stays logo + hamburger */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {user && (
              <>
                <SearchPalette />
                <NotificationBell />
              </>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 bg-nx-surface border border-nx-border hover:bg-nx-raised text-nx-text-muted hover:text-nx-text rounded-nx-control transition-colors active:scale-95"
              title="Toggle Light/Dark Theme"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {user ? (
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setIsProfileOpen((v) => !v)}
                  className={`flex items-center gap-1.5 p-1 bg-nx-surface border border-nx-border rounded-nx-control hover:bg-nx-raised transition-colors cursor-pointer ${isProfileOpen ? 'ring-2 ring-nx-focus/30' : ''}`}
                  aria-expanded={isProfileOpen}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                >
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover border border-nx-border" />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-nx-accent text-nx-on-accent font-black text-[12px] flex items-center justify-center">
                      {initials}
                    </span>
                  )}
                  <ChevronDown size={14} className={`text-nx-text-subtle transition-transform mr-0.5 ${isProfileOpen ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                  {isProfileOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2 w-60 bg-nx-surface border border-nx-border rounded-nx-card shadow-xl overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 border-b border-nx-border">
                        <p className="text-sm font-bold text-nx-text truncate">{user.name}</p>
                        <p className="text-[12px] text-nx-text-subtle truncate">{user.email}</p>
                      </div>
                      <div className="p-1.5 grid gap-0.5">
                        <Link to="/dashboard" onClick={() => setIsProfileOpen(false)} role="menuitem" className="flex items-center gap-2.5 px-3 py-2 rounded-nx-control text-xs font-medium text-nx-text-muted hover:bg-nx-raised hover:text-nx-text transition-colors">
                          <LayoutDashboard size={14} className="text-nx-signal" /> Dashboard
                        </Link>
                        <Link to="/profile" onClick={() => setIsProfileOpen(false)} role="menuitem" className="flex items-center gap-2.5 px-3 py-2 rounded-nx-control text-xs font-medium text-nx-text-muted hover:bg-nx-raised hover:text-nx-text transition-colors">
                          <User size={14} className="text-nx-signal" /> My Profile
                        </Link>
                        <Link to="/settings" onClick={() => setIsProfileOpen(false)} role="menuitem" className="flex items-center gap-2.5 px-3 py-2 rounded-nx-control text-xs font-medium text-nx-text-muted hover:bg-nx-raised hover:text-nx-text transition-colors">
                          <Settings size={14} className="text-nx-text-subtle" /> Settings
                        </Link>
                        <Link to="/certificate" onClick={() => setIsProfileOpen(false)} role="menuitem" className="flex items-center gap-2.5 px-3 py-2 rounded-nx-control text-xs font-medium text-nx-text-muted hover:bg-nx-raised hover:text-nx-text transition-colors">
                          <BadgeCheck size={14} className="text-nx-success" /> My Certificates
                        </Link>
                        {user.role === 'ADMIN' && (
                          <Link to="/admin" onClick={() => setIsProfileOpen(false)} role="menuitem" className="flex items-center gap-2.5 px-3 py-2 rounded-nx-control text-xs font-medium text-nx-text-muted hover:bg-nx-raised hover:text-nx-text transition-colors">
                            <ShieldCheck size={14} className="text-nx-signal" /> Admin Portal
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={handleLogout}
                          role="menuitem"
                          className="flex items-center gap-2.5 px-3 py-2 rounded-nx-control text-xs font-medium text-nx-danger hover:bg-nx-danger/10 transition-colors w-full text-left"
                        >
                          <LogOut size={14} /> Sign Out
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center px-3 py-2 rounded-nx-control text-sm font-semibold text-nx-text-muted hover:text-nx-text hover:bg-nx-raised transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center rounded-nx-control bg-nx-accent px-4 py-2 text-sm font-bold text-nx-on-accent hover:bg-nx-accent-strong transition-colors whitespace-nowrap"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>

          {/* Hamburger — mobile/tablet only */}
          <button
            type="button"
            onClick={() => setIsMenuOpen((v) => !v)}
            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMenuOpen}
            aria-controls="main-nav-drawer"
            className="lg:hidden p-2 text-nx-text-muted hover:text-nx-text hover:bg-nx-raised rounded-nx-control transition-colors"
          >
            {isMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {drawer}
    </>
  );
};

export default Navbar;
