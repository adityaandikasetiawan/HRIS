import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, User } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type { DashboardOverview } from '@/types/api';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface HeaderProps {
  onOpenMobileSidebar: () => void;
}

function buildBreadcrumbs(pathname: string): Array<{ label: string; path: string }> {
  const segments = pathname.split('/').filter(Boolean);
  const labels: Record<string, string> = {
    dashboard: 'Dashboard',
    organization: 'Organization',
    branches: 'Branches',
    departments: 'Departments',
    divisions: 'Divisions',
    positions: 'Positions',
    'job-levels': 'Job Levels',
    employees: 'Employees',
    'change-requests': 'Data Change Approvals',
    import: 'Import',
    employment: 'Employment',
    contracts: 'Contracts',
    expiring: 'Expiring',
    transactions: 'Transactions',
    'decision-letters': 'Decision Letters',
    documents: 'Documents',
    upload: 'Upload',
    categories: 'Categories',
    templates: 'Templates',
    letters: 'Letters',
    attendance: 'Attendance',
    'my-recap': 'My Recap',
    team: 'Team Recap',
    company: 'Company Recap',
    corrections: 'Corrections',
    biometric: 'Biometric Devices',
    'period-lock': 'Period Lock',
    shifts: 'Shift & Roster',
    definitions: 'Shift Definitions',
    roster: 'Shift Roster',
    swaps: 'Shift Swaps',
    holidays: 'Holiday Calendar',
    leave: 'Leave',
    overtime: 'Overtime',
    payroll: 'Payroll',
    reimbursement: 'Reimbursement',
    inventory: 'Inventory',
    tasks: 'Task Management',
    career: 'Career',
    recruitment: 'Recruitment',
    new: 'Create Employee',
    edit: 'Edit Employee',
    history: 'History',
    settings: 'Settings',
    users: 'Users',
    roles: 'Role Management',
    permissions: 'Permission',
    'audit-logs': 'Audit Logs',
    security: 'Account Security',
    profile: 'Profile',
  };

  if (pathname === '/settings/permissions' || pathname === '/settings/roles/permissions') {
    return [
      { label: 'Settings', path: '/settings/roles' },
      { label: 'Role Management', path: '/settings/roles' },
      { label: 'Permission', path: pathname },
    ];
  }

  const managementRoots = new Set([
    'employees',
    'attendance',
    'leave',
    'overtime',
    'payroll',
    'reimbursement',
    'inventory',
    'tasks',
    'career',
    'recruitment',
  ]);

  const crumbs: Array<{ label: string; path: string }> = [];
  if (segments[0] && managementRoots.has(segments[0])) {
    crumbs.push({ label: 'Management', path: '#' });
  }

  let acc = '';
  for (const seg of segments) {
    acc += `/${seg}`;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(seg);
    crumbs.push({
      label: isUuid ? 'Detail' : labels[seg] ?? seg,
      path: acc,
    });
  }
  return crumbs;
}

export function Header({ onOpenMobileSidebar }: HeaderProps) {
  const { user, hasPermission, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const actionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const canReadDashboard = hasPermission('dashboard.read');

  const { data: overview } = useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: async () => (await apiRequest<DashboardOverview>('/dashboard/overview')).data,
    enabled: canReadDashboard,
    staleTime: 60_000,
  });

  const breadcrumbs = buildBreadcrumbs(location.pathname);
  const activityCount = overview?.recent_activities?.length ?? 0;

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 truncate text-sm">
            {breadcrumbs.map((crumb, idx) => (
              <span
                key={`${idx}-${crumb.label}-${crumb.path}`}
                className="flex items-center gap-1.5 truncate"
              >
                {idx > 0 ? <ChevronRight className="h-3.5 w-3.5 text-slate-300" /> : null}
                {idx === breadcrumbs.length - 1 ? (
                  <span className="truncate font-semibold text-slate-900">{crumb.label}</span>
                ) : crumb.path === '#' ? (
                  <span className="truncate text-slate-500">{crumb.label}</span>
                ) : (
                  <Link
                    to={crumb.path}
                    className="truncate text-slate-500 transition-colors hover:text-indigo-600"
                  >
                    {crumb.label}
                  </Link>
                )}
              </span>
            ))}
          </nav>
        </div>

        <div ref={actionsRef} className="flex items-center gap-2.5">
          {canReadDashboard ? (
            <div className="relative">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Recent HR activities"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                className="relative"
              >
                <Bell className="h-4 w-4 text-slate-600" />
                {activityCount > 0 ? (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-indigo-600 ring-2 ring-white" />
                ) : null}
              </Button>
              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3.5 animate-in fade-in-0 zoom-in-95">
                  <div className="flex items-center justify-between pb-2">
                    <p className="text-xs font-semibold text-slate-900">Recent HR Activities</p>
                    <Badge variant="info">{activityCount}</Badge>
                  </div>
                  <div className="max-h-72 space-y-1.5 overflow-y-auto">
                    {overview?.recent_activities?.length ? (
                      overview.recent_activities.slice(0, 5).map((act) => (
                        <Link
                          key={act.id}
                          to={`/employees/${act.employee_id}`}
                          onClick={() => setNotifOpen(false)}
                          className="flex items-start gap-2.5 rounded-xl p-2 text-xs transition-colors hover:bg-slate-50"
                        >
                          <UserAvatar name={act.employee_name} size="xs" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-semibold text-slate-900">
                                {act.employee_name}
                              </span>
                              <Badge variant="outline" className="text-[10px]">
                                {act.change_type}
                              </Badge>
                            </div>
                            <p className="mt-0.5 text-slate-500 tabular-nums">
                              Effective {formatDateDMY(act.effective_date)}
                              {act.changed_by_name ? ` • ${act.changed_by_name}` : ''}
                            </p>
                          </div>
                        </Link>
                      ))
                    ) : (
                      <p className="py-6 text-center text-xs text-slate-400">
                        No recent employee changes.
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 text-left transition-all hover:border-slate-300 hover:bg-slate-50"
            >
              <UserAvatar name={user?.full_name ?? 'User'} size="xs" />
              <div className="hidden sm:block">
                <p className="text-xs font-semibold leading-none text-slate-900">
                  {user?.full_name}
                </p>
                <p className="mt-0.5 text-[11px] leading-none text-slate-500">
                  {user?.roles.map((r) => r.name).join(', ') || 'No Role'}
                </p>
              </div>
              <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
            </button>

            {profileOpen ? (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3.5 animate-in fade-in-0 zoom-in-95">
                <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                  <UserAvatar name={user?.full_name ?? 'User'} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {user?.full_name}
                    </p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1 border-b border-slate-100 pb-2.5">
                  {user?.roles.map((role) => (
                    <Badge key={role.id} variant="info">
                      {role.name}
                    </Badge>
                  ))}
                </div>
                <div className="mt-2 space-y-1">
                  <Link
                    to="/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    <User className="h-4 w-4 text-slate-400" />
                    Profile
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      setProfileOpen(false);
                      await logout();
                      navigate('/login', { replace: true });
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </header>
    </>
  );
}
