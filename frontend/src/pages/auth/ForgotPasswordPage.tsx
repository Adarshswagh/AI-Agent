import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import apiClient from '../../services/api';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await apiClient.post('/api/auth/forgot-password', { email });
      setSubmitted(true);
      if (res.data?.data?.resetToken) {
        setResetToken(res.data.data.resetToken);
      }
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setError((err as any).response?.data?.error?.message || 'Request failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 text-left">
      <div className="space-y-1.5">
        <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">Reset password</h2>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
          Enter your registered email address and we will generate a password reset link.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {submitted ? (
        <div className="space-y-4 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-5 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Instructions generated</h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            If an account exists for <span className="font-semibold text-zinc-900 dark:text-white">{email}</span>, a reset token has been issued.
          </p>

          {resetToken && (
            <div className="mt-3 p-3 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-left text-xs">
              <p className="text-[11px] font-medium text-zinc-500 mb-1">Reset link:</p>
              <Link
                to={`/reset-password?token=${resetToken}`}
                className="text-blue-600 dark:text-blue-400 hover:underline break-all"
              >
                Click here to complete password reset
              </Link>
            </div>
          )}

          <div className="pt-1">
            <Link to="/login">
              <Button variant="outline" size="sm" className="w-full">
                Return to sign in
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Work Email"
            type="email"
            placeholder="founder@company.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            leftIcon={<Mail className="h-4 w-4" />}
          />

          <Button type="submit" isLoading={loading} className="w-full">
            Send reset instructions
          </Button>
        </form>
      )}

      <div className="text-center pt-2">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to sign in</span>
        </Link>
      </div>
    </div>
  );
};
