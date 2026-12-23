import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlarmClockPlus,
  ArrowUpRight,
  CalendarCheck,
  CheckSquare,
  Clock,
  Receipt,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  AttendanceRecord,
  LeaveOverview,
  OvertimeOverview,
  PayrollItem,
  ReimbursementOverview,
  TaskItem,
} from '@/types/api';
import { EmptyState, PageHeader, StatusBadge } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function EmployeeDashboard() {
  const { user, hasPermission } = useAuth();
  const canViewAttendance = hasPermission('attendance.read');
  const canViewLeave = hasPermission('leave.read');
  const canViewOvertime = hasPermission('overtime.read');
  const canViewReimbursement = hasPermission('reimbursement.read');
  const canViewPayroll = hasPermission('payroll.read');
  const canViewTasks = hasPermission('task.read');

  const attendanceQuery = useQuery({
    queryKey: ['dashboard', 'emp-attendance'],
    queryFn: async () =>
      (await apiRequest<AttendanceRecord[]>('/attendance?per_page=5&sort_by=attendance_date&sort_dir=desc')).data,
    enabled: canViewAttendance,
  });

  const leaveQuery = useQuery({
    queryKey: ['dashboard', 'emp-leave'],
    queryFn: async () => (await apiRequest<LeaveOverview>('/leave/overview')).data,
    enabled: canViewLeave,
  });

  const overtimeQuery = useQuery({
    queryKey: ['dashboard', 'emp-overtime'],
    queryFn: async () => (await apiRequest<OvertimeOverview>('/overtime/overview')).data,
    enabled: canViewOvertime,
  });

  const reimbursementQuery = useQuery({
    queryKey: ['dashboard', 'emp-reimbursement'],
    queryFn: async () =>
      (await apiRequest<ReimbursementOverview>('/reimbursements/overview')).data,
    enabled: canViewReimbursement,
  });

  const payrollQuery = useQuery({
    queryKey: ['dashboard', 'emp-payroll'],
    queryFn: async () => (await apiRequest<PayrollItem[]>('/payroll?per_page=1')).data,
    enabled: canViewPayroll,
  });

  const tasksQuery = useQuery({
    queryKey: ['dashboard', 'emp-tasks'],
    queryFn: async () =>
      (await apiRequest<TaskItem[]>('/tasks?per_page=5&sort_by=due_date&sort_dir=asc')).data,
    enabled: canViewTasks,
  });

  const attendanceLogs = attendanceQuery.data ?? [];
  const todayLog = attendanceLogs.find((r) => r.attendance_date === todayIso()) ?? null;
  const balances = leaveQuery.data?.my_balances ?? [];
  const annualBalance = balances.find((b) => b.leave_type === 'ANNUAL') ?? balances[0];
  const tasks = tasksQuery.data ?? [];
  const activeTasksCount = tasks.filter((t) => t.status !== 'DONE').length;
  const latestPayslip = payrollQuery.data?.[0] ?? null;

  const pendingLeaveCount = leaveQuery.data?.pending_count ?? 0;
  const pendingOvertimeCount = overtimeQuery.data?.pending_count ?? 0;
  const pendingReimbCount = reimbursementQuery.data?.pending_count ?? 0;
  const totalPendingRequests = pendingLeaveCount + pendingOvertimeCount + pendingReimbCount;

  const kpis = [
    {
      label: "Today's Attendance",
      value: todayLog ? (todayLog.clock_out ? 'Completed' : 'Clocked In') : 'Not Clocked In',
      sub: todayLog?.clock_in
        ? `In ${todayLog.clock_in}${todayLog.clock_out ? ` · Out ${todayLog.clock_out}` : ''} (${todayLog.work_mode})`
        : 'Record your attendance today',
      icon: Clock,
      iconBg: todayLog ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Annual Leave Balance',
      value: annualBalance ? `${annualBalance.remaining_days} days` : '-',
      sub: annualBalance
        ? `${annualBalance.used_days} used · ${annualBalance.entitled_days} entitled`
        : 'No balance data',
      icon: CalendarCheck,
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'My Pending Requests',
      value: totalPendingRequests,
      sub: `${pendingLeaveCount} leave · ${pendingOvertimeCount} OT · ${pendingReimbCount} claims`,
      icon: AlarmClockPlus,
      iconBg: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'My Open Tasks',
      value: activeTasksCount,
      sub: `${tasks.length} assigned tasks`,
      icon: CheckSquare,
      iconBg: 'bg-violet-50 text-violet-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="animate-dash-fade-up">
        <PageHeader
          title={`Hello, ${user?.full_name?.split(' ')[0] ?? 'there'}`}
          description="Your personal attendance, leave balances, tasks, and recent requests."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {canViewAttendance ? (
                <Button asChild size="sm">
                  <Link to="/attendance">
                    <Clock className="h-4 w-4" />
                    Attendance
                  </Link>
                </Button>
              ) : null}
              {canViewLeave ? (
                <Button asChild variant="outline" size="sm">
                  <Link to="/leave">
                    Request Leave
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              ) : null}
            </div>
          }
        />
      </div>

      {/* Personal KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <Card
              key={kpi.label}
              className="animate-dash-fade-up group relative overflow-hidden"
              style={{ animationDelay: `${idx * 70}ms` }}
            >
              <CardContent className="p-5 pt-5 sm:p-5 sm:pt-5">
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                    <p className="mt-2 truncate font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {kpi.value}
                    </p>
                    <p className="mt-1.5 truncate text-[11px] font-medium text-slate-400">
                      {kpi.sub}
                    </p>
                  </div>
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${kpi.iconBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 3-Column Row: Leave Balances | My Tasks | My Requests & Payroll */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="animate-dash-fade-up" style={{ animationDelay: '220ms' }}>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>My Leave Balances</CardTitle>
              <CardDescription>Remaining quota across leave categories.</CardDescription>
            </div>
            {canViewLeave ? (
              <Link
                to="/leave"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Manage
              </Link>
            ) : null}
          </CardHeader>
          <CardContent>
            {balances.length === 0 ? (
              <EmptyState title="No leave balance data" />
            ) : (
              <div className="space-y-4">
                {balances.map((bal, idx) => {
                  const pct =
                    bal.entitled_days > 0
                      ? Math.min(100, Math.round((bal.remaining_days / bal.entitled_days) * 100))
                      : 0;
                  return (
                    <div key={bal.leave_type} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{bal.label}</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {bal.remaining_days}{' '}
                          <span className="font-normal text-slate-400">
                            / {bal.entitled_days} days
                          </span>
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="animate-bar-grow-x h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                          style={{ width: `${pct}%`, animationDelay: `${300 + idx * 60}ms` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="animate-dash-fade-up" style={{ animationDelay: '300ms' }}>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>My Assigned Tasks</CardTitle>
              <CardDescription>Upcoming deliverables assigned to you.</CardDescription>
            </div>
            {canViewTasks ? (
              <Link
                to="/tasks"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View all
              </Link>
            ) : null}
          </CardHeader>
          <CardContent>
            {tasks.length === 0 ? (
              <EmptyState title="No assigned tasks" description="You're all caught up." />
            ) : (
              <div className="divide-y divide-slate-100">
                {tasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">{task.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {task.task_code} · Due {formatDateDMY(task.due_date)}
                      </p>
                    </div>
                    <StatusBadge status={task.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="animate-dash-fade-up" style={{ animationDelay: '380ms' }}>
          <CardHeader>
            <CardTitle>My Requests &amp; Payroll</CardTitle>
            <CardDescription>Quick access to your submissions and payslips.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {[
              {
                label: 'Leave Requests',
                sub: `${pendingLeaveCount} pending`,
                to: '/leave',
                icon: CalendarCheck,
                iconBg: 'bg-amber-50 text-amber-600',
                visible: canViewLeave,
              },
              {
                label: 'Overtime Submissions',
                sub: `${pendingOvertimeCount} pending`,
                to: '/overtime',
                icon: AlarmClockPlus,
                iconBg: 'bg-indigo-50 text-indigo-600',
                visible: canViewOvertime,
              },
              {
                label: 'Reimbursement Claims',
                sub: `${pendingReimbCount} pending`,
                to: '/reimbursement',
                icon: Receipt,
                iconBg: 'bg-sky-50 text-sky-600',
                visible: canViewReimbursement,
              },
              {
                label: 'Latest Payslip',
                sub: latestPayslip
                  ? `${formatIdr(latestPayslip.net_salary)} (${latestPayslip.period})`
                  : 'View payslips',
                to: '/payroll',
                icon: Wallet,
                iconBg: 'bg-emerald-50 text-emerald-600',
                visible: canViewPayroll,
              },
            ]
              .filter((item) => item.visible)
              .map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    className="group flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${item.iconBg}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-800 group-hover:text-indigo-700">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-400">{item.sub}</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600" />
                  </Link>
                );
              })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
