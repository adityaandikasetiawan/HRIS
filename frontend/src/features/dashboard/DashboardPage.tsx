import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlarmClockPlus,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarCheck,
  ClipboardCheck,
  Clock,
  Crown,
  Receipt,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest } from '@/lib/api-client';
import type {
  AttendanceCorrectionItem,
  DashboardOverview,
  ShiftSwapRequestItem,
} from '@/types/api';
import { EmployeeDashboard } from './EmployeeDashboard';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const STATUS_STROKES: Record<string, string> = {
  ACTIVE: '#10b981',
  PROBATION: '#f59e0b',
  ON_LEAVE: '#6366f1',
  RESIGNED: '#94a3b8',
  TERMINATED: '#f43f5e',
  INACTIVE: '#cbd5e1',
};

function StatusDonutChart({
  data,
  total,
}: {
  data: Array<{ employment_status: string; count: number }>;
  total: number;
}) {
  const [hoveredStatus, setHoveredStatus] = useState<string | null>(null);
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  const hoveredItem = hoveredStatus
    ? data.find((d) => d.employment_status === hoveredStatus) ?? null
    : null;
  const hoveredPct =
    hoveredItem && total > 0 ? Math.round((hoveredItem.count / total) * 100) : 0;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="animate-donut-in relative flex h-56 w-56 shrink-0 items-center justify-center" style={{ animationDelay: '340ms' }}>
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth="20"
          />
          {data.map((slice) => {
            const pct = total > 0 ? slice.count / total : 0;
            const dash = pct * circumference;
            const currentOffset = offsetAcc;
            offsetAcc += dash;
            const isHovered = hoveredStatus === slice.employment_status;
            const isDimmed = Boolean(hoveredStatus && !isHovered);
            return (
              <circle
                key={slice.employment_status}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={STATUS_STROKES[slice.employment_status] ?? '#6366f1'}
                strokeWidth={isHovered ? 24 : 20}
                strokeDasharray={`${Math.max(dash - 2, 0)} ${circumference}`}
                strokeDashoffset={-currentOffset}
                strokeLinecap="butt"
                className="cursor-pointer transition-[stroke-width,opacity] duration-300 ease-out"
                style={{ opacity: isDimmed ? 0.3 : 1 }}
                onMouseEnter={() => setHoveredStatus(slice.employment_status)}
                onMouseLeave={() => setHoveredStatus(null)}
              />
            );
          })}
        </svg>
        <div
          key={hoveredItem ? hoveredItem.employment_status : 'total'}
          className="animate-dash-fade-up pointer-events-none absolute max-w-[110px] text-center"
          style={{ animationDuration: '220ms' }}
        >
          {hoveredItem ? (
            <>
              <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                {hoveredItem.count}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                {hoveredItem.employment_status.replace(/_/g, ' ')}
              </p>
              <p className="text-[11px] font-medium text-slate-400 tabular-nums">{hoveredPct}%</p>
            </>
          ) : (
            <>
              <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">{total}</p>
              <p className="mt-0.5 text-xs font-medium text-slate-500">Headcount</p>
            </>
          )}
        </div>
      </div>

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        {data.map((item) => {
          const isHovered = hoveredStatus === item.employment_status;
          return (
            <button
              key={item.employment_status}
              type="button"
              onMouseEnter={() => setHoveredStatus(item.employment_status)}
              onMouseLeave={() => setHoveredStatus(null)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition-all duration-300 ease-out ${isHovered
                ? 'scale-105 bg-slate-100 text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: STATUS_STROKES[item.employment_status] ?? '#6366f1' }}
              />
              <span>{item.employment_status.replace(/_/g, ' ')}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TodayAttendanceByDepartmentChart({
  data,
}: {
  data: DashboardOverview['attendance_today_by_department'];
}) {
  const maxTotal = Math.max(...data.map((d) => d.total_employees), 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          Present
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          Late
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          Leave / Absent
        </span>
      </div>

      <div className="space-y-3.5">
        {data.map((dept, idx) => {
          const checkedIn = dept.present + dept.late;
          const presentPct = Math.round((dept.present / maxTotal) * 100);
          const latePct = Math.round((dept.late / maxTotal) * 100);
          const leavePct = Math.round((dept.leave_or_absent / maxTotal) * 100);

          return (
            <div key={dept.department_name} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{dept.department_name}</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {checkedIn}{' '}
                  <span className="font-normal text-slate-400">/ {dept.total_employees} active</span>
                </span>
              </div>
              <div
                title={`${dept.department_name}: ${dept.present} present, ${dept.late} late, ${dept.leave_or_absent} leave/absent`}
                className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100"
              >
                <div
                  className="animate-bar-grow-x flex h-full w-full"
                  style={{ animationDelay: `${500 + idx * 70}ms` }}
                >
                  {presentPct > 0 ? (
                    <div className="h-full bg-emerald-500 transition-all" style={{ width: `${presentPct}%` }} />
                  ) : null}
                  {latePct > 0 ? (
                    <div className="h-full bg-amber-400 transition-all" style={{ width: `${latePct}%` }} />
                  ) : null}
                  {leavePct > 0 ? (
                    <div className="h-full bg-rose-400 transition-all" style={{ width: `${leavePct}%` }} />
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { hasPermission, permissionScope } = useAuth();
  const dashScope = permissionScope('dashboard.read');
  const canViewEmployees = hasPermission('employee.read');
  const canViewAttendance = hasPermission('attendance.read');
  const canViewLeave = hasPermission('leave.read');
  const canViewOvertime = hasPermission('overtime.read');
  const canViewReimbursement = hasPermission('reimbursement.read');
  const canApproveShiftSwap =
    hasPermission('attendance.update') && permissionScope('attendance.update') !== 'OWN';

  const overviewQuery = useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: async () => (await apiRequest<DashboardOverview>('/dashboard/overview')).data,
  });

  const pendingSwapsQuery = useQuery({
    queryKey: ['shifts', 'swaps', 'pending-count'],
    enabled: canApproveShiftSwap && dashScope !== 'OWN',
    queryFn: async () =>
      (await apiRequest<ShiftSwapRequestItem[]>('/shifts/swaps?status=PENDING')).data ?? [],
  });

  const pendingCorrectionsQuery = useQuery({
    queryKey: ['attendance', 'corrections', 'pending-count'],
    enabled: canApproveShiftSwap && dashScope !== 'OWN',
    queryFn: async () =>
      (await apiRequest<AttendanceCorrectionItem[]>('/attendance/corrections?status=PENDING')).data ??
      [],
  });

  if (overviewQuery.isLoading) {
    return <LoadingState label="Loading HR dashboard..." />;
  }

  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <ErrorState
        title="Failed to load dashboard"
        message={overviewQuery.error instanceof Error ? overviewQuery.error.message : undefined}
        onRetry={() => void overviewQuery.refetch()}
      />
    );
  }

  if (dashScope === 'OWN') {
    return <EmployeeDashboard />;
  }

  const {
    metrics,
    by_department,
    by_employment_status,
    pending_approvals,
    attendance_today_by_department = [],
    kpi_ranking = [],
  } = overviewQuery.data;

  const maxDeptCount = Math.max(...by_department.map((d) => d.count), 1);
  const activeRate =
    metrics.total_employees > 0
      ? Math.round((metrics.active_employees / metrics.total_employees) * 100)
      : 0;

  const kpis = [
    {
      label: 'Total Employees',
      value: metrics.total_employees,
      sub: 'Across visible scope',
      icon: Users,
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Active Workforce',
      value: metrics.active_employees,
      sub: `${activeRate}% active ratio`,
      icon: UserCheck,
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Inactive / Offboarded',
      value: metrics.inactive_employees,
      sub: 'Resigned or inactive',
      icon: UserX,
      iconBg: 'bg-rose-50 text-rose-600',
    },
    {
      label: 'New Hires (30d)',
      value: metrics.new_hires_30d,
      sub: 'Joined in last 30 days',
      icon: UserPlus,
      iconBg: 'bg-amber-50 text-amber-600',
    },
  ];

  const actionItems = [
    canViewLeave
      ? {
        label: 'Pending Leave Requests',
        count: pending_approvals?.leave ?? 0,
        to: '/leave',
        icon: CalendarCheck,
        tone: 'bg-amber-50 text-amber-700',
      }
      : null,
    canViewOvertime
      ? {
        label: 'Pending Overtime',
        count: pending_approvals?.overtime ?? 0,
        to: '/overtime',
        icon: AlarmClockPlus,
        tone: 'bg-indigo-50 text-indigo-700',
      }
      : null,
    canViewReimbursement
      ? {
        label: 'Pending Reimbursements',
        count: pending_approvals?.reimbursement ?? 0,
        to: '/reimbursement',
        icon: Receipt,
        tone: 'bg-sky-50 text-sky-700',
      }
      : null,
    canApproveShiftSwap
      ? {
        label: 'Pending Attendance Corrections',
        count: pendingCorrectionsQuery.data?.length ?? 0,
        to: '/attendance/corrections',
        icon: ClipboardCheck,
        tone: 'bg-emerald-50 text-emerald-700',
      }
      : null,
    canApproveShiftSwap
      ? {
        label: 'Pending Shift Swaps',
        count: pendingSwapsQuery.data?.length ?? pending_approvals?.shift_swap ?? 0,
        to: '/shifts/swaps',
        icon: ArrowLeftRight,
        tone: 'bg-violet-50 text-violet-700',
      }
      : null,
  ].filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <div className="space-y-6">
      <div className="animate-dash-fade-up">
        <PageHeader
          title="Executive Summary"
          description="Live headcount snapshot, attendance trends, pending approvals, and compensation overview."
        />
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12 xl:gap-5">
        {/* Top-Left Bento: KPI Strip */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:col-span-6 xl:col-span-8">
          {kpis.map((kpi, idx) => {
            const Icon = kpi.icon;
            const isHero = idx === 0;
            return (
              <Card
                key={kpi.label}
                className={`animate-dash-fade-up group relative overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${isHero
                  ? 'border-indigo-200/80 bg-gradient-to-br from-indigo-50/80 via-white to-blue-50/40 hover:border-indigo-300'
                  : 'hover:border-indigo-200'
                  }`}
                style={{ animationDelay: `${idx * 70}ms` }}
              >
                <CardContent className="p-4 pt-4 sm:p-5 sm:pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-500">{kpi.label}</p>
                      <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
                        {kpi.value}
                      </p>
                      <p className="mt-1 truncate text-[11px] text-slate-400">{kpi.sub}</p>
                    </div>
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${kpi.iconBg}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Right Tall Bento: Pending Approvals */}
        <Card
          className="animate-dash-fade-up flex flex-col rounded-2xl transition-all duration-200 hover:border-indigo-200 hover:shadow-md md:col-span-6 xl:col-span-4 xl:row-span-2"
          style={{ animationDelay: '380ms' }}
        >
          <CardHeader>
            <CardTitle>Pending Approvals</CardTitle>
            <CardDescription>Items awaiting review across HR modules.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 space-y-2.5">
            {actionItems.length === 0 ? (
              <EmptyState title="No pending approvals" />
            ) : (
              actionItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    className="group flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-3 transition-all hover:border-indigo-200 hover:bg-indigo-50/40"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.tone}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-800 group-hover:text-indigo-700">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-400">Click to review</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-lg font-bold text-slate-900 tabular-nums">
                        {item.count}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-slate-300 transition-colors group-hover:text-indigo-600" />
                    </div>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Middle-Left Bento: Employees by Department */}
        <Card
          className="animate-dash-fade-up rounded-2xl transition-all duration-200 hover:border-indigo-200 hover:shadow-md md:col-span-3 xl:col-span-4"
          style={{ animationDelay: '220ms' }}
        >
          <CardHeader>
            <CardTitle>Employees by Department</CardTitle>
            <CardDescription>Headcount distribution across active departments.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {by_department.length === 0 ? (
              <EmptyState title="No department data yet" />
            ) : (
              by_department.map((dept, idx) => {
                const widthPct = Math.round((dept.count / maxDeptCount) * 100);
                const sharePct =
                  metrics.total_employees > 0
                    ? Math.round((dept.count / metrics.total_employees) * 100)
                    : 0;
                return (
                  <div key={dept.department_id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{dept.department_name}</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {dept.count}{' '}
                        <span className="font-normal text-slate-400">({sharePct}%)</span>
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="animate-bar-grow-x h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
                        style={{ width: `${widthPct}%`, animationDelay: `${300 + idx * 60}ms` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Middle-Center Bento: Employment Status Breakdown */}
        <Card
          className="animate-dash-fade-up rounded-2xl transition-all duration-200 hover:border-indigo-200 hover:shadow-md md:col-span-3 xl:col-span-4"
          style={{ animationDelay: '300ms' }}
        >
          <CardHeader>
            <CardTitle>Employment Status Breakdown</CardTitle>
            <CardDescription>Proportional distribution by current status.</CardDescription>
          </CardHeader>
          <CardContent>
            {by_employment_status.length === 0 ? (
              <EmptyState title="No employment status data" />
            ) : (
              <StatusDonutChart data={by_employment_status} total={metrics.total_employees} />
            )}
          </CardContent>
        </Card>

        {/* Bottom-Left Bento: Today's Attendance by Dept */}
        {canViewAttendance && attendance_today_by_department.length > 0 ? (
          <Card
            className="animate-dash-fade-up rounded-2xl transition-all duration-200 hover:border-indigo-200 hover:shadow-md md:col-span-6 xl:col-span-5"
            style={{ animationDelay: '440ms' }}
          >
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-emerald-600" />
                  Today&apos;s Attendance by Dept
                </CardTitle>
                <CardDescription>Present, late, and leave counts per department today.</CardDescription>
              </div>
              <Link
                to="/attendance"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                View logs
              </Link>
            </CardHeader>
            <CardContent>
              <TodayAttendanceByDepartmentChart data={attendance_today_by_department} />
            </CardContent>
          </Card>
        ) : null}

        {/* Bottom-Right Bento: Employee KPI Ranking */}
        <Card
          className={
            canViewAttendance && attendance_today_by_department.length > 0
              ? 'animate-dash-fade-up rounded-2xl transition-all duration-200 hover:border-indigo-200 hover:shadow-md md:col-span-6 xl:col-span-7'
              : 'animate-dash-fade-up rounded-2xl transition-all duration-200 hover:border-indigo-200 hover:shadow-md md:col-span-6 xl:col-span-12'
          }
          style={{ animationDelay: '520ms' }}
        >
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Trophy className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>Employee KPI Ranking</CardTitle>
                <CardDescription>
                  Top performers by attendance discipline and task completion.
                </CardDescription>
              </div>
            </div>
            {canViewEmployees ? (
              <Button variant="ghost" size="sm" asChild>
                <Link to="/employees">View all</Link>
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {kpi_ranking.length === 0 ? (
              <EmptyState title="No KPI ranking data" />
            ) : (
              <div className="space-y-3">
                <div className="flex gap-3 pt-2">
                  {/* Y-Axis Scale */}
                  <div className="flex h-52 flex-col justify-between pb-0.5 text-right text-[11px] font-medium text-slate-400 tabular-nums select-none">
                    <span>100</span>
                    <span>75</span>
                    <span>50</span>
                    <span>25</span>
                    <span>0</span>
                  </div>

                  {/* Plot Area + Vertical Bars */}
                  <div className="relative flex-1">
                    {/* Horizontal Gridlines */}
                    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                      {[100, 75, 50, 25, 0].map((tick) => (
                        <div
                          key={tick}
                          className={`w-full border-t ${tick === 0 ? 'border-slate-200' : 'border-dashed border-slate-100'
                            }`}
                        />
                      ))}
                    </div>

                    <div className="relative z-10 grid h-52 grid-cols-5 items-end gap-2 sm:gap-4 px-1 sm:px-3">
                      {kpi_ranking.map((item, idx) => {
                        const barTone =
                          item.rank === 1
                            ? 'from-orange-500 via-amber-500 to-amber-400 shadow-sm shadow-amber-200/70'
                            : item.rank === 2
                              ? 'from-indigo-600 to-blue-500 shadow-sm shadow-blue-200/60'
                              : item.rank === 3
                                ? 'from-violet-500 to-indigo-400 shadow-sm shadow-indigo-200/60'
                                : 'from-slate-500 to-slate-400';
                        const heightPct = Math.max(12, Math.min(100, item.kpi_score));

                        return (
                          <div
                            key={item.employee_id}
                            className="group flex h-full flex-col items-center justify-end"
                            title={`${item.employee_name} · KPI ${item.kpi_score} (Att ${item.attendance_score}%, Task ${item.task_completion_rate}%)`}
                          >
                            <span className="mb-1.5 font-display text-xs font-bold text-slate-800 tabular-nums">
                              {item.kpi_score}
                            </span>
                            <div
                              className={`animate-bar-grow-y w-full max-w-[44px] rounded-t-xl bg-gradient-to-t transition-all duration-300 group-hover:brightness-105 ${barTone}`}
                              style={{ height: `${heightPct}%`, animationDelay: `${580 + idx * 80}ms` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* X-Axis Labels */}
                <div className="flex gap-3">
                  <div className="w-6 shrink-0" />
                  <div className="grid flex-1 grid-cols-5 gap-2 sm:gap-4 px-1 sm:px-3">
                    {kpi_ranking.map((item) => {
                      const badgeTone =
                        item.rank === 1
                          ? 'bg-amber-100 text-amber-800 ring-amber-200'
                          : item.rank === 2
                            ? 'bg-blue-100 text-blue-800 ring-blue-200'
                            : item.rank === 3
                              ? 'bg-indigo-100 text-indigo-800 ring-indigo-200'
                              : 'bg-slate-100 text-slate-600 ring-slate-200';

                      return (
                        <div
                          key={item.employee_id}
                          className="flex min-w-0 flex-col items-center text-center"
                        >
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ring-1 tabular-nums ${badgeTone}`}
                          >
                            {item.rank === 1 ? <Crown className="h-2.5 w-2.5" /> : null}
                            #{item.rank}
                          </span>
                          <Link
                            to={`/employees/${item.employee_id}`}
                            className="mt-1.5 w-full truncate text-xs font-semibold text-slate-900 transition-colors hover:text-indigo-600"
                            title={item.employee_name}
                          >
                            {item.employee_name}
                          </Link>
                          <span
                            className="w-full truncate text-[10px] text-slate-400"
                            title={`${item.position_name} (${item.department_name})`}
                          >
                            {item.department_name}
                          </span>
                          <span className="mt-0.5 hidden text-[10px] font-medium text-slate-500 tabular-nums sm:inline">
                            Att {item.attendance_score}% · Task {item.task_completion_rate}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default DashboardPage;
