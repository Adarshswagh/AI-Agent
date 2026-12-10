import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import apiClient from '../../services/api';
import { Button } from '../../components/ui/Button';

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing email verification token.');
      return;
    }

    apiClient
      .post('/api/auth/verify-email', { token })
      .then((res) => {
        setStatus('success');
        setMessage(res.data?.message || 'Email verified successfully.');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.response?.data?.error?.message || 'Verification link expired or invalid.');
      });
  }, [token]);

  return (
    <div className="space-y-5 text-center">
      {status === 'verifying' && (
        <div className="space-y-3 py-6">
          <Loader2 className="mx-auto h-8 w-8 text-blue-600 animate-spin" />
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Verifying email address</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Validating your verification token...</p>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-4 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-6">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Email confirmed</h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-300">{message}</p>
          <div className="pt-1">
            <Link to="/dashboard">
              <Button className="w-full">Go to dashboard</Button>
            </Link>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-4 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-6">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-600 dark:text-rose-400" />
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Verification failed</h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-300">{message}</p>
          <div className="pt-1">
            <Link to="/login">
              <Button variant="outline" className="w-full">
                Go to sign in
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
