import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { Mail, MailCheck, RefreshCw, Lock, User, GraduationCap, UserPlus, ArrowRight, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Button from '../components/atoms/Button';
import Input from '../components/atoms/Input';
import Card from '../components/atoms/Card';
import { EMAIL_FORMAT_ERROR, isValidEmail, normalizeEmail } from '../utils/emailValidation';

interface LoginPageProps {
  mode?: 'login' | 'register';
}

/**
 * Auth screen (P6-006 fCC-style): one calm centered card on the navy ground,
 * gold primary action, bound labels, no decorative particle canvas and no
 * duplicate login form elsewhere on the home page.
 */
const LoginPage: React.FC<LoginPageProps> = ({ mode = 'login' }) => {
  const [searchParams] = useSearchParams();
  const isLogin = mode === 'login';

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    fatherName: '',
    collegeName: '',
    branchName: '',
    password: '',
    referredBy: ''
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [pendingVerification, setPendingVerification] = useState<{
    email: string;
    emailSent: boolean | null;
    message: string;
  } | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendNotice, setResendNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const { login } = useAuth();
  const { addToast } = useUI();
  const navigate = useNavigate();

  useEffect(() => {
    const refCode = searchParams.get('ref');
    if (refCode) {
      setFormData(prev => ({ ...prev, referredBy: refCode }));
    }
  }, [searchParams]);

  // Reset form inputs when switching modes to avoid leaking text
  useEffect(() => {
    setFormData({
      name: '',
      email: '',
      fatherName: '',
      collegeName: '',
      branchName: '',
      password: '',
      referredBy: searchParams.get('ref') || ''
    });
    setEmailError('');
    setPendingVerification(null);
    setResendNotice(null);
    setResendCooldown(0);
  }, [mode, searchParams]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.name === 'email') setEmailError('');
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleEmailBlur = () => {
    if (!formData.email.trim()) return;
    setEmailError(isValidEmail(formData.email) ? '' : EMAIL_FORMAT_ERROR);
  };

  const handleResendVerification = async () => {
    if (!pendingVerification || resendLoading || resendCooldown > 0) return;
    setResendLoading(true);
    setResendNotice(null);
    try {
      const res = await api.post('/auth/resend-verification', { email: pendingVerification.email });
      const message = res.data?.message || 'If this email belongs to an unverified account, a new verification link has been sent.';
      setResendNotice({ type: 'success', text: message });
      if (res.data?.sent) setResendCooldown(60);
      addToast(message, res.data?.sent ? 'success' : 'info');
    } catch (err: any) {
      const message = err.response?.data?.message || 'We could not send the verification email right now. Please try again shortly.';
      setResendNotice({ type: 'error', text: message });
      addToast(message, 'error');
    } finally {
      setResendLoading(false);
    }
  };

  const passChecks = {
    length: formData.password.length >= 8,
    upper: /[A-Z]/.test(formData.password),
    lower: /[a-z]/.test(formData.password),
    number: /\d/.test(formData.password),
    special: /[@$!%*?&]/.test(formData.password)
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const emailNormalized = normalizeEmail(formData.email);
    if (!isValidEmail(emailNormalized)) {
      setEmailError(EMAIL_FORMAT_ERROR);
      setShakeTrigger(prev => prev + 1);
      addToast(EMAIL_FORMAT_ERROR, 'error');
      return;
    }
    setEmailError('');

    if (!isLogin) {
      const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
      if (!passwordRegex.test(formData.password)) {
        setShakeTrigger(prev => prev + 1);
        addToast('Password does not meet security requirements.', 'error');
        return;
      }
    }

    setIsLoading(true);

    try {
      const endpoint = isLogin ? '/auth/login' : '/auth/register';
      const payload = isLogin
        ? { email: emailNormalized, password: formData.password }
        : {
            ...formData,
            name: formData.name.trim(),
            fatherName: formData.fatherName.trim(),
            collegeName: formData.collegeName.trim(),
            branchName: formData.branchName.trim(),
            email: emailNormalized,
          };

      const response = await api.post(endpoint, payload);

      if (!isLogin) {
        // Registration creates a pending, unverified account — no JWT is
        // issued until the student clicks the emailed verification link.
        const emailSent = response.data?.emailSent !== false;
        setPendingVerification({
          email: response.data?.email || emailNormalized,
          emailSent,
          message:
            response.data?.message ||
            (emailSent
              ? 'Account created. We sent a verification link to your email. Please check your inbox and click the link to activate your account.'
              : 'Your account was created, but we could not send the verification email right now. Please use the resend option to try again.'),
        });
        setIsLoading(false);
        addToast(
          emailSent
            ? 'Verification email sent. Please check your inbox.'
            : 'Account created, but the verification email could not be sent. Please resend.',
          emailSent ? 'success' : 'warning'
        );
        return;
      }

      setIsSuccess(true);

      setTimeout(() => {
        login(response.data.token, response.data.user);
        addToast(`Welcome back, ${response.data.user.name}!`, 'success');
        navigate('/dashboard');
      }, 900);

    } catch (err: any) {
      setShakeTrigger(prev => prev + 1);
      if (isLogin && err.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
        setPendingVerification({
          email: emailNormalized,
          emailSent: null,
          message:
            err.response?.data?.message ||
            'Please verify your email address before signing in. Check your inbox for the verification link or request a new one.',
        });
        setIsLoading(false);
        return;
      }
      const msg = err.response?.data?.message || 'Authentication failed. Please check your inputs.';
      addToast(msg, 'error');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center py-10 px-4">
      <motion.div
        key={shakeTrigger}
        animate={shakeTrigger > 0 ? { x: [0, -8, 8, -8, 8, 0] } : {}}
        transition={{ duration: 0.35 }}
        className={`w-full relative ${isLogin ? 'max-w-md' : 'max-w-2xl'}`}
      >
        <div className="mb-4">
          <BackButton />
        </div>
        <div className="text-center mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-nx-primary">
            {isLogin ? 'Welcome back' : 'Join EduNexus Pro'}
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-nx-text">
            {isLogin ? 'Sign in to your account' : 'Create your free account'}
          </h1>
          <p className="mt-2 text-sm text-nx-text-muted">
            {isLogin
              ? 'Continue your courses, quizzes and certificates.'
              : 'Start learning for free — every lesson and lab is free.'}
          </p>
        </div>

        <Card className="p-6 sm:p-8 border-nx-border bg-nx-surface shadow-xl relative overflow-hidden">
          {/* Success overlay */}
          <AnimatePresence>
            {isSuccess && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-nx-surface/95 backdrop-blur-sm flex flex-col items-center justify-center z-30"
              >
                <motion.div
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 140, delay: 0.05 }}
                  className="flex flex-col items-center space-y-3"
                >
                  <div className="w-16 h-16 bg-nx-success/15 border border-nx-success/40 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-nx-success" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <motion.path
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.35, delay: 0.15 }}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </div>
                  <h2 className="text-lg font-bold text-nx-text">
                    {isLogin ? 'Signed in' : 'Account created'}
                  </h2>
                  <p className="text-xs text-nx-text-muted">
                    {isLogin ? 'Opening your dashboard…' : 'Setting up your profile…'}
                  </p>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {pendingVerification ? (
            <div className="relative z-10 text-center space-y-5 py-2" data-testid="verification-pending">
              <div className="w-16 h-16 rounded-full bg-nx-primary/10 border border-nx-border flex items-center justify-center mx-auto text-nx-primary">
                <MailCheck size={30} />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-nx-text">Verify your email</h2>
                <p className="text-sm text-nx-text-muted leading-relaxed">{pendingVerification.message}</p>
              </div>
              <div className="rounded-nx-card border border-nx-border bg-nx-raised px-4 py-3 text-left">
                <p className="text-[11px] font-bold uppercase tracking-wider text-nx-text-subtle">Verification email</p>
                <p className="mt-0.5 text-sm font-semibold text-nx-text break-all">{pendingVerification.email}</p>
                {pendingVerification.emailSent === false && (
                  <p className="mt-1.5 text-[12px] font-semibold text-nx-danger">Email not sent yet — use Resend below.</p>
                )}
              </div>
              {resendNotice && (
                <div
                  role={resendNotice.type === 'error' ? 'alert' : 'status'}
                  className={`rounded-nx-card border px-4 py-3 text-sm text-left ${
                    resendNotice.type === 'error'
                      ? 'border-nx-danger/40 bg-nx-danger/10 text-nx-danger'
                      : 'border-nx-success/40 bg-nx-success/10 text-nx-success'
                  }`}
                >
                  {resendNotice.text}
                </div>
              )}
              <Button
                type="button"
                variant="outline"
                className="w-full h-12"
                isLoading={resendLoading}
                disabled={resendCooldown > 0}
                onClick={handleResendVerification}
                leftIcon={<RefreshCw size={15} />}
              >
                {resendCooldown > 0 ? `Resend available in ${resendCooldown}s` : 'Resend verification email'}
              </Button>
              <Button
                type="button"
                variant="accent"
                className="w-full h-12"
                onClick={() => {
                  setPendingVerification(null);
                  setResendNotice(null);
                  setEmailError('');
                  navigate('/login');
                }}
              >
                Back to sign in
              </Button>
            </div>
          ) : (
          <form className="space-y-4 relative z-10" onSubmit={handleSubmit}>
            {/* Registration-only fields */}
            <AnimatePresence initial={false}>
              {!isLogin && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4 overflow-hidden"
                >
                  <Input
                    label="Full Name"
                    name="name"
                    required={!isLogin}
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Your full name"
                    icon={<User size={16} />}
                  />
                  <Input
                    label="Father's Name"
                    name="fatherName"
                    required={!isLogin}
                    value={formData.fatherName}
                    onChange={handleChange}
                    placeholder="Parent name"
                    icon={<User size={16} />}
                  />
                  <Input
                    label="College / Institute"
                    name="collegeName"
                    required={!isLogin}
                    value={formData.collegeName}
                    onChange={handleChange}
                    placeholder="University or institute"
                    icon={<GraduationCap size={16} />}
                  />
                  <Input
                    label="Branch / Stream"
                    name="branchName"
                    required={!isLogin}
                    value={formData.branchName}
                    onChange={handleChange}
                    placeholder="e.g. CSE, ECE, EE"
                    icon={<GraduationCap size={16} />}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <Input
              label="Email address"
              id="email-address"
              name="email"
              type="text"
              inputMode="email"
              autoComplete="email"
              required
              value={formData.email}
              onChange={handleChange}
              onBlur={handleEmailBlur}
              error={emailError}
              placeholder="name@example.com"
              icon={<Mail size={16} />}
            />

            <div className="space-y-1.5">
              <Input
                label="Password"
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                icon={<Lock size={16} />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="text-nx-text-subtle hover:text-nx-primary transition-colors p-1"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                }
              />

              {isLogin && (
                <div className="flex justify-end">
                  <Link
                    to="/forgot-password"
                    className="text-[12px] font-semibold text-nx-signal hover:text-nx-primary transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
              )}
            </div>

            {/* Password requirements for register */}
            {!isLogin && formData.password.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="p-3.5 bg-nx-raised rounded-nx-card border border-nx-border text-[12px] space-y-2"
              >
                <p className="text-nx-text-subtle uppercase font-semibold tracking-wider">Password requirements</p>
                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-x-3 gap-y-1">
                  {[
                    { ok: passChecks.length, label: 'Min 8 characters' },
                    { ok: passChecks.upper, label: 'Uppercase letter' },
                    { ok: passChecks.lower, label: 'Lowercase letter' },
                    { ok: passChecks.number, label: 'One number' },
                    { ok: passChecks.special, label: 'Special character' },
                  ].map((check) => (
                    <div key={check.label} className={`flex items-center gap-1.5 ${check.ok ? 'text-nx-success' : 'text-nx-text-subtle'}`}>
                      <span aria-hidden="true">{check.ok ? '✔' : '✖'}</span> {check.label}
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Optional referral code for register */}
            <AnimatePresence>
              {!isLogin && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <Input
                    label="Referral code (optional)"
                    name="referredBy"
                    value={formData.referredBy}
                    onChange={handleChange}
                    placeholder="REF-XXXX-XXXX"
                    icon={<UserPlus size={16} />}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <Button
              type="submit"
              isLoading={isLoading}
              className="w-full mt-2 h-12"
              variant="accent"
              rightIcon={<ArrowRight size={15} />}
            >
              {isLogin ? 'Sign in' : 'Create free account'}
            </Button>
          </form>
          )}

          {!pendingVerification && (
            <div className="mt-6 pt-5 border-t border-nx-border text-center relative z-10">
              <p className="text-nx-text-muted text-sm">
                {isLogin ? 'New to EduNexus?' : 'Already have an account?'}{' '}
                <button
                  type="button"
                  onClick={() => {
                    const ref = searchParams.get('ref');
                    const query = ref ? `?ref=${ref}` : '';
                    navigate(isLogin ? `/register${query}` : `/login${query}`);
                  }}
                  className="text-nx-signal hover:text-nx-primary font-semibold ml-1 transition-colors underline underline-offset-4"
                >
                  {isLogin ? 'Create a free account' : 'Sign in'}
                </button>
              </p>
            </div>
          )}
        </Card>

        <p className="mt-5 text-center text-xs text-nx-text-subtle flex items-center justify-center gap-1.5">
          <ShieldCheck size={13} aria-hidden="true" /> Secure sessions &bull; Verified credentials
        </p>
      </motion.div>
    </div>
  );
};

export default LoginPage;
