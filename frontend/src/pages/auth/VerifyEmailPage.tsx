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
        setMessage(res.data?.message || 'Email verified successfully!');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.response?.data?.error?.message || 'Verification link expired or invalid.');
      });
  }, [token]);

  return (
    <div className="space-y-6 text-center">
      {status === 'verifying' && (
        <div className="space-y-4 p-8">
          <Loader2 className="mx-auto h-12 w-12 text-blue-500 animate-spin" />
          <h2 className="text-xl font-bold text-white">Verifying Email Address</h2>
          <p className="text-xs text-slate-400">Please wait while we validate your security token...</p>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-8">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" />
          <h2 className="text-2xl font-bold text-white">Email Confirmed!</h2>
          <p className="text-sm text-slate-300">{message}</p>
          <div className="pt-2">
            <Link to="/dashboard">
              <Button className="w-full">Proceed to Dashboard</Button>
            </Link>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-4 rounded-xl border border-rose-500/30 bg-rose-950/20 p-8">
          <AlertCircle className="mx-auto h-14 w-14 text-rose-400" />
          <h2 className="text-2xl font-bold text-white">Verification Failed</h2>
          <p className="text-sm text-slate-300">{message}</p>
          <div className="pt-2">
            <Link to="/login">
              <Button variant="outline" className="w-full">
                Go to Sign In
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

