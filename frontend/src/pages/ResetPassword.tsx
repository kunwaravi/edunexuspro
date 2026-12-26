import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import BackButton from '../components/atoms/BackButton';
import api from '../api';
import { useUI } from '../context/UIContext';
import { Lock, ShieldCheck, Target, KeyRound } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Button from '../components/atoms/Button';
import Input from '../components/atoms/Input';
import Card from '../components/atoms/Card';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { addToast } = useUI();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const passChecks = {
    length: newPassword.length >= 8,
    upper: /[A-Z]/.test(newPassword),
    lower: /[a-z]/.test(newPassword),
    number: /\d/.test(newPassword),
    special: /[@$!%*?&]/.test(newPassword)
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token) {
      addToast('Reset token is missing.', 'error');
      return;
    }

    if (newPassword !== confirmPassword) {
      addToast('Passwords do not match.', 'error');
      return;
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      addToast('Password does not meet security requirements.', 'error');
      return;
    }

    setIsLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      setSuccess(true);
      addToast('Password updated successfully.', 'success');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to reset password. Link may be expired.';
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
              <Lock className="text-nx-signal" size={28} />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-nx-text">
              New <span className="text-nx-signal">Password</span>
            </h1>
            <p className="mt-3 text-xs font-bold text-nx-text0 uppercase tracking-[0.2em]">
              Establish your new secure credentials
            </p>
          </div>

          <AnimatePresence mode="wait">
            {success ? (
              <motion.div
                key="success"
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="space-y-6 text-center py-4 relative z-10"
              >
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-nx-success">
                  <ShieldCheck size={32} className="" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-nx-text font-bold tracking-tight text-sm">Update Complete!</h3>
                  <p className="text-xs text-nx-text-muted leading-relaxed">
                    Your password has been securely updated in our encrypted registry.
                  </p>
                </div>
                <Link to="/login" className="block pt-4">
                  <Button variant="accent" className="w-full h-12">
                    Proceed to Login
                  </Button>
                </Link>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                onSubmit={handleResetSubmit}
                className="space-y-6 relative z-10"
              >
                {!token && (
                  <div role="alert" className="rounded-nx-card border border-nx-danger/40 bg-nx-danger/10 px-4 py-3 text-xs text-nx-danger leading-relaxed">
                    This reset link is missing or invalid. Please{' '}
                    <Link to="/forgot-password" className="underline font-semibold">request a new reset link</Link>.
                  </div>
                )}
                <div className="space-y-4">
                  <Input
                    label="New Secure Password"
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    icon={<Lock size={16} />}
                  />
                  <Input
                    label="Confirm Password"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    icon={<Lock size={16} />}
                  />
                </div>

                {newPassword.length > 0 && (
                  <div className="p-5 bg-nx-raised border border-nx-border rounded-2xl space-y-3">
                    <p className="text-[12px] font-semibold text-nx-text0 tracking-widest flex items-center gap-2">
                      <Target size={12} className="text-nx-signal" /> Complexity Audit
                    </p>
                    <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-x-3 gap-y-2">
                      {Object.entries({
                        '8+ Chars': passChecks.length,
                        'Uppercase': passChecks.upper,
                        'Lowercase': passChecks.lower,
                        'Number': passChecks.number,
                        'Symbol': passChecks.special
                      }).map(([label, met]) => (
                        <div key={label} className="flex items-center gap-2">
                          <div className={`w-1.5 h-1.5 rounded-full transition-colors ${met ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]' : 'bg-nx-raised'}`} />
                          <span className={`text-[12px] font-semibold tracking-tight ${met ? 'text-nx-text' : 'text-nx-text-subtle'}`}>{label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Button 
                  type="submit" 
                  isLoading={isLoading}
                  disabled={!token}
                  className="w-full h-14 font-semibold tracking-[0.15em] text-sm shadow-lg shadow-blue-600/20"
                  variant="accent"
                >
                  Update My Password
                </Button>
              </motion.form>
            )}
          </AnimatePresence>


        </Card>
      </motion.div>
    </div>
  );
};

export default ResetPassword;
