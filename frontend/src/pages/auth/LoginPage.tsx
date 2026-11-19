import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';

export const LoginPage: React.FC = () => {
  // Pre-filled with primary admin credentials as requested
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
      toast.success('Logged in successfully!');

      // Check if logged in user is admin and redirect accordingly
      const currentUser = useAuthStore.getState().user;
      if (currentUser?.isSuperAdmin) {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const msg = (err as any).response?.data?.error?.message || 'Login failed. Please check your credentials.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleFillAdmin = () => {
    setEmail('adin@example.com');
    setPassword('Admin@123');
    toast.info('Filled Super Admin credentials');
  };

  return (
    <div className="space-y-6 text-left">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight text-white">Sign In to WebPilot AI</h2>
          <Badge variant="purple" size="sm">
            Platform Ready
          </Badge>
        </div>
        <p className="text-sm text-slate-400">
          Sign in as Primary Platform Admin to view all users, or as a Normal User to manage your business website.
        </p>
      </div>

      {/* Admin Demo Quick Access Card */}
      <div className="rounded-xl border border-purple-500/30 bg-purple-950/20 p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold text-purple-300">
            <ShieldCheck className="h-4 w-4 text-purple-400" />
            <span>Primary Platform Admin Credentials (Pre-filled):</span>
          </span>
          <button
            type="button"
            onClick={handleFillAdmin}
            className="text-[11px] font-semibold text-purple-400 hover:text-white underline cursor-pointer"
          >
            Auto-Fill
          </button>
        </div>
        <div className="flex items-center justify-between text-xs font-mono text-slate-300 bg-slate-900/80 px-2.5 py-1.5 rounded-lg border border-purple-500/20">
          <span>Email: <strong className="text-white">adin@example.com</strong></span>
          <span>Password: <strong className="text-white">Admin@123</strong></span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs font-medium text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email Address"
          type="email"
          placeholder="adin@example.com"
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
          <label className="flex items-center gap-2 text-slate-400 cursor-pointer">
            <input type="checkbox" defaultChecked className="rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-0" />
            <span>Remember me</span>
          </label>
          <Link to="/forgot-password" className="text-blue-400 hover:text-blue-300 transition-colors">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" isLoading={loading} className="w-full" rightIcon={<ArrowRight className="h-4 w-4" />}>
          Sign In
        </Button>
      </form>

      <div className="text-center text-xs text-slate-400 pt-2 border-t border-slate-800">
        Need a new workspace for your business?{' '}
        <Link to="/register" className="font-semibold text-blue-400 hover:text-blue-300 transition-colors">
          Register New Normal User
        </Link>
      </div>
    </div>
  );
};
