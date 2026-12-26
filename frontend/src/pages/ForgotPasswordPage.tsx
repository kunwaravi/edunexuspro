import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import api from '../api';
import { useUI } from '../context/UIContext';
import { Mail, ShieldAlert, KeyRound } from 'lucide-react';
import { motion } from 'framer-motion';
import Button from '../components/atoms/Button';
import Input from '../components/atoms/Input';
import Card from '../components/atoms/Card';
import { EMAIL_FORMAT_ERROR, isValidEmail, normalizeEmail } from '../utils/emailValidation';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { addToast } = useUI();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeEmail(email);
    if (!isValidEmail(normalized)) {
      setEmailError(EMAIL_FORMAT_ERROR);
      addToast(EMAIL_FORMAT_ERROR, 'error');
      return;
    }
    setEmailError('');
    setIsLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: normalized });
      if (res.data?.success !== true) {
        throw new Error(res.data?.message || 'Error requesting reset. Please try again.');
      }
      setSuccess(true);
      addToast(res.data?.message || 'If an account exists for that email, a password reset link has been sent.', 'success');
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'We could not send the reset email right now. Please try again shortly.';
      addToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4">
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-[10%] left-[10%] w-[40%] h-[40%] bg-blue-600/5 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[10%] right-[10%] w-[30%] h-[30%] bg-emerald-600/5 rounded-full blur-[100px]"></div>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-md w-full"
      >
        <div className="mb-4">
          <BackButton />
        </div>
        <Card className="p-8 sm:p-10 border-nx-border shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-5">
            <KeyRound size={120} className="text-nx-signal" />
          </div>

          <div className="text-center relative z-10 mb-8">
            <div className="inline-flex items-center justify-center p-3 bg-nx-raised rounded-nx-card mb-6 border border-nx-border">
              <ShieldAlert className="text-nx-signal" size={28} />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-nx-text">
              Forgot <span className="text-nx-signal">Password?</span>
            </h1>
            <p className="mt-3 text-xs font-bold text-nx-text0 uppercase tracking-[0.2em]">
              Request a secure recovery link
            </p>
          </div>

          {success ? (
            <div className="space-y-6 text-center py-4 relative z-10">
              <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-nx-success">
                <Mail size={32} className="" />
              </div>
              <div className="space-y-2">
                <h2 className="text-nx-text font-bold tracking-tight text-sm">Check Your Inbox</h2>
                <p className="text-xs text-nx-text-muted leading-relaxed">
                  If an account exists for that email, we've sent a secure password reset link. Please check your inbox and spam folder.
                </p>
              </div>
              <Link to="/login" className="block pt-4">
                <Button variant="outline" className="w-full text-[13px]">
                  Return to Login
                </Button>
              </Link>
            </div>
          ) : (
            <form className="space-y-6 relative z-10" onSubmit={handleSubmit}>
              <Input
                label="Registered Email"
                id="email-address"
                name="email"
                type="text"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError('');
                }}
                onBlur={() => {
                  if (email.trim()) setEmailError(isValidEmail(email) ? '' : EMAIL_FORMAT_ERROR);
                }}
                error={emailError}
                placeholder="name@example.com"
                icon={<Mail size={16} />}
              />

              <Button
                type="submit"
                isLoading={isLoading}
                className="w-full h-14 font-black shadow-lg"
                variant="accent"
              >
                Send Reset Link
              </Button>
            </form>
          )}


        </Card>
      </motion.div>
    </div>
  );
};

export default ForgotPasswordPage;
