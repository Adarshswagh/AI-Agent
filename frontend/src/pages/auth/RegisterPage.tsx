import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, Building, ArrowRight, AlertCircle, X } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';

export const RegisterPage: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { register } = useAuthStore();
  const navigate = useNavigate();
  const toast = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (!acceptTerms) {
      setError('Please accept the Terms of Service and Privacy Policy.');
      return;
    }

    setLoading(true);

    try {
      await register({
        fullName,
        email,
        password,
        companyName,
        acceptTerms,
      });
      toast.success('Workspace created successfully');
      navigate('/dashboard');
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawMsg = (err as any).response?.data?.error?.message || 'Registration failed. Please try again.';
      const cleanMsg =
        rawMsg.includes('Invalid `prisma.') || /[A-Za-z]:\\/.test(rawMsg)
          ? 'Unable to create workspace right now due to a database sync issue. Please try again.'
          : rawMsg;
      setError(cleanMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 text-left">
      <div className="space-y-1.5">
        <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">Create an account</h2>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
          Set up your organization workspace and add your first website.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2.5 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <p className="font-medium leading-relaxed break-words [overflow-wrap:anywhere]">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
            className="rounded p-0.5 text-rose-400 hover:text-rose-700 dark:hover:text-rose-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <Input
          label="Full Name"
          placeholder="Jane Doe"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          leftIcon={<User className="h-4 w-4" />}
        />

        <Input
          label="Work Email"
          type="email"
          placeholder="jane@company.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="h-4 w-4" />}
        />

        <Input
          label="Organization Name"
          placeholder="Acme Inc."
          required
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          leftIcon={<Building className="h-4 w-4" />}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Password"
            type="password"
            placeholder="Min 8 characters"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={<Lock className="h-4 w-4" />}
          />

          <Input
            label="Confirm Password"
            type="password"
            placeholder="Re-enter password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            leftIcon={<Lock className="h-4 w-4" />}
          />
        </div>

        <div className="pt-1">
          <label className="flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-blue-600 focus:ring-0"
            />
            <span>
              I accept the{' '}
              <a href="#terms" className="text-blue-600 dark:text-blue-400 hover:underline">
                Terms of Service
              </a>{' '}
              and{' '}
              <a href="#privacy" className="text-blue-600 dark:text-blue-400 hover:underline">
                Privacy Policy
              </a>
              .
            </span>
          </label>
        </div>

        <Button type="submit" isLoading={loading} className="w-full" rightIcon={<ArrowRight className="h-4 w-4" />}>
          Create workspace
        </Button>
      </form>

      <div className="text-center text-xs text-zinc-500 dark:text-zinc-400 pt-3 border-t border-zinc-200 dark:border-zinc-800">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-blue-600 dark:text-blue-400 hover:underline">
          Sign in
        </Link>
      </div>
    </div>
  );
};
