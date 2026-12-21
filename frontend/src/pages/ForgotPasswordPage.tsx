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

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [success, setSuccess] = useState(false);
  const [resetUrl, setResetUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { addToast } = useUI();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      // Dev deployment has no mailer — the backend returns the reset link in
      // the body so the flow works end-to-end. Production emails it instead.
      if (res.data?.resetUrl) setResetUrl(res.data.resetUrl);
      setSuccess(true);
      addToast('Reset link sent to your email.', 'success');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Error requesting reset. Please try again.';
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
                  We've sent a cryptographic reset link to your registered email.
                </p>
                {resetUrl && (
                  <div className="mt-4 p-3 rounded-xl bg-nx-raised border border-nx-success/30">
                    <p className="text-[12px] font-bold text-nx-success mb-1">
                      Dev Mode — Reset Link
                    </p>
                    <a
                      href={resetUrl}
                      className="text-xs text-nx-success underline break-all hover:text-nx-primary"
                    >
                      {resetUrl}
                    </a>
                    <p className="text-[12px] text-nx-text0 mt-1.5 leading-relaxed">
                      Production sends this link by email instead.
                    </p>
                  </div>
                )}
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
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
