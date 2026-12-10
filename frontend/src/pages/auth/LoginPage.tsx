import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('adin@example.com');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuthStore();
  const navigate = useNavigate();
  const toast = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      toast.success('Signed in successfully');

      const currentUser = useAuthStore.getState().user;
      if (currentUser?.isSuperAdmin) {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const msg = (err as any).response?.data?.error?.message || 'Invalid email or password.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleFillAdmin = () => {
    setEmail('adin@example.com');
    setPassword('Admin@123');
    toast.info('Admin credentials filled');
  };

  return (
    <div className="space-y-5 text-left">
      <div className="space-y-1.5">
        <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">Sign in to WebPilot</h2>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
          Enter your credentials to access your organization workspace or platform console.
        </p>
      </div>

      {/* Platform Admin Credentials Reference */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
            <ShieldCheck className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            <span>Platform Admin Access</span>
          </span>
          <button
            type="button"
            onClick={handleFillAdmin}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            Fill credentials
          </button>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] font-mono text-zinc-600 dark:text-zinc-400 bg-white dark:bg-zinc-900 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800">
          <span>Email: <strong className="text-zinc-900 dark:text-zinc-100">adin@example.com</strong></span>
          <span>Pass: <strong className="text-zinc-900 dark:text-zinc-100">Admin@123</strong></span>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email Address"
          type="email"
          placeholder="you@company.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="h-4 w-4" />}
        />

        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          leftIcon={<Lock className="h-4 w-4" />}
        />

        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              defaultChecked
              className="rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-blue-600 focus:ring-0"
            />
            <span>Remember me</span>
          </label>
          <Link to="/forgot-password" className="font-medium text-blue-600 dark:text-blue-400 hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" isLoading={loading} className="w-full" rightIcon={<ArrowRight className="h-4 w-4" />}>
          Sign in
        </Button>
      </form>

      <div className="text-center text-xs text-zinc-500 dark:text-zinc-400 pt-3 border-t border-zinc-200 dark:border-zinc-800">
        Don&apos;t have a workspace?{' '}
        <Link to="/register" className="font-medium text-blue-600 dark:text-blue-400 hover:underline">
          Create account
        </Link>
      </div>
    </div>
  );
};
