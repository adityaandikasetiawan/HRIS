import * as React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { LoadingState } from '@/components/shared';
import { Button } from '@/components/ui/button';

interface ProtectedRouteProps {
  requiredPermission?: string;
  children: React.ReactNode;
}

export function ProtectedRoute({ requiredPermission, children }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, hasPermission } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <LoadingState label="Verifying session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-card">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="mt-4 font-display text-lg font-bold text-slate-900">Access Denied</h2>
        <p className="mt-1.5 max-w-md text-sm text-slate-500">
          You do not have the required permission (
          <code className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-medium text-slate-700">
            {requiredPermission}
          </code>
          ) to view this page.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-5"
          onClick={() => window.history.back()}
        >
          Go Back
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
