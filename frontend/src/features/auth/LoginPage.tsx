import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { ApiError } from '@/lib/api-client';
import { env } from '@/lib/env';
import { FormField } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid work email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [lockoutNotice, setLockoutNotice] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState<{ email: string; password: string } | null>(
    null
  );
  const [mfaCode, setMfaCode] = useState('');
  const [mfaSubmitting, setMfaSubmitting] = useState(false);

  const fromPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/dashboard';

  const {
    register,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (isAuthenticated) {
    return <Navigate to={fromPath === '/login' ? '/dashboard' : fromPath} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    setLockoutNotice(null);
    try {
      await login(values.email, values.password);
      navigate(fromPath === '/login' ? '/dashboard' : fromPath, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'MFA_REQUIRED' || err.status === 428) {
          setMfaChallenge({ email: values.email, password: values.password });
          setMfaCode('');
          return;
        }
        if (
          err.code === 'ACCOUNT_LOCKED' ||
          err.status === 423 ||
          err.status === 429 ||
          /locked|terkunci/i.test(err.message)
        ) {
          setLockoutNotice(err.message);
          return;
        }
        setServerError(err.message);
      } else {
        setServerError('Unable to sign in. Please verify your connection.');
      }
    }
  };

  const onSubmitMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallenge) return;
    if (!/^\d{6}$/.test(mfaCode.trim())) {
      setServerError('Enter a valid 6-digit authenticator code.');
      return;
    }
    setServerError(null);
    setMfaSubmitting(true);
    try {
      await login(mfaChallenge.email, mfaChallenge.password);
      navigate(fromPath === '/login' ? '/dashboard' : fromPath, { replace: true });
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : 'MFA verification failed. Please try again.'
      );
    } finally {
      setMfaSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-canvas lg:grid-cols-12">
      {/* Left Brand Showcase */}
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-blue-700 via-indigo-800 to-slate-950 p-10 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between xl:p-12">
        {/* Decorative mesh glows & subtle grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(96,165,250,0.28),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(167,139,250,0.24),transparent_48%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div className="pointer-events-none absolute -right-24 top-1/4 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-violet-500/25 blur-3xl" />

        {/* Top Brand Header */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-md">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="font-display text-base font-bold tracking-tight text-white">
                Enterprise HRIS
              </p>
              <p className="text-xs text-blue-100/80">Single Company People Platform</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-blue-100 ring-1 ring-white/20 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Workspace Ready
          </span>
        </div>

        {/* Center Hero + Glassmorphic Preview */}
        <div className="relative z-10 space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-3xl font-bold leading-[1.15] tracking-tight text-white xl:text-[34px]">
              One unified workspace for your{' '}
              <span className="bg-gradient-to-r from-cyan-200 via-white to-indigo-200 bg-clip-text text-transparent">
                people, organization, and governance.
              </span>
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-blue-100/85">
              Streamline attendance, leave, payroll, inventory, and role-scoped approvals in one
              auditable enterprise platform.
            </p>
          </div>

          {/* Feature Pills */}
          <div className="grid gap-2.5">
            {[
              {
                icon: ShieldCheck,
                title: 'Granular RBAC & Data Scopes',
                desc: 'ALL, Department, Team, and Own access control',
              },
              {
                icon: Building2,
                title: 'Organization & Employee Lifecycle',
                desc: 'Branches, divisions, contracts, and effective-dated history',
              },
              {
                icon: CalendarCheck2,
                title: 'Attendance, Leave, Payroll & Tasks',
                desc: 'End-to-end daily operations with full audit trail',
              },
            ].map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 backdrop-blur-sm"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
                    <Icon className="h-4 w-4 text-cyan-200" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">{feature.title}</p>
                    <p className="mt-0.5 text-[11px] text-blue-100/75">{feature.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-blue-100/75">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
            <span>Secure Session &amp; Audit Foundation</span>
          </div>
          <span className="font-mono text-[11px] text-blue-200/70">HRIS v1.0</span>
        </div>
      </section>

      {/* Right Auth Panel */}
      <section className="flex items-center justify-center px-4 py-12 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2 text-center lg:text-left">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25 lg:hidden">
              <Sparkles className="h-5 w-5" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Sign in to Enterprise HRIS
            </h1>
            <p className="text-sm text-slate-500">
              Enter your company credentials to access your workspace.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-7">
            {mfaChallenge ? (
              <form onSubmit={onSubmitMfa} className="space-y-4" noValidate>
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-2.5 text-xs text-indigo-900">
                  <p className="font-semibold">Two-Factor Authentication Required</p>
                  <p className="mt-0.5 text-indigo-700">
                    Enter the 6-digit verification code from your authenticator app for{' '}
                    <span className="font-mono font-semibold">{mfaChallenge.email}</span>.
                  </p>
                </div>

                {serverError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                  >
                    {serverError}
                  </div>
                ) : null}

                <FormField label="6-Digit Verification Code" htmlFor="mfa-code" required>
                  <Input
                    id="mfa-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="h-10 font-mono tracking-[0.35em]"
                  />
                </FormField>

                <div className="flex gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      setMfaChallenge(null);
                      setServerError(null);
                    }}
                  >
                    Back
                  </Button>
                  <Button type="submit" className="flex-1" disabled={mfaSubmitting}>
                    {mfaSubmitting ? 'Verifying...' : 'Verify & Sign In'}
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                {lockoutNotice ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
                  >
                    <p className="font-semibold">Account Temporarily Locked</p>
                    <p className="mt-0.5">{lockoutNotice}</p>
                    <p className="mt-1 text-[11px] text-amber-700">
                      Wait for the cooldown period or contact your Company Administrator to unlock.
                    </p>
                  </div>
                ) : null}

                {serverError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                  >
                    {serverError}
                  </div>
                ) : null}

                <FormField label="Email Address" htmlFor="email" error={errors.email?.message} required>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@company.local"
                    className="h-10"
                    {...register('email')}
                  />
                </FormField>

                <FormField
                  label="Password"
                  htmlFor="password"
                  error={errors.password?.message}
                  required
                >
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="h-10 pr-10"
                      {...register('password')}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide characters' : 'Show characters'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </FormField>

                <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
                  {isSubmitting ? 'Signing in...' : 'Sign In'}
                </Button>
              </form>
            )}
          </div>

          {env.useMockApi || import.meta.env.DEV ? (
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-display font-semibold text-indigo-950">
                  Demo Mode — Quick Fill Role
                </span>
                <code className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-indigo-700 ring-1 ring-indigo-200/70">
                  ChangeMe!12345
                </code>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  { label: 'Super Admin', scope: 'Full Access', email: 'admin@company.local' },
                  { label: 'HR Manager', scope: 'HR & Org', email: 'hr.manager@company.local' },
                  { label: 'Dept Manager', scope: 'Dept Scope', email: 'dept.manager@company.local' },
                  { label: 'Employee', scope: 'Own Scope', email: 'employee@company.local' },
                ].map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => {
                      setValue('email', acct.email, { shouldValidate: true });
                      setValue('password', 'ChangeMe!12345', { shouldValidate: true });
                    }}
                    className="rounded-xl border border-indigo-200/70 bg-white px-3 py-2 text-left transition-all hover:border-indigo-400 hover:shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{acct.label}</span>
                      <span className="text-[10px] font-medium text-indigo-600">{acct.scope}</span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                      {acct.email}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}

export default LoginPage;
