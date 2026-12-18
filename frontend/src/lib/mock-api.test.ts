import { beforeEach, describe, expect, it } from 'vitest';
import { handleMockRequest } from './mock-api';
import type {
  AssetItem,
  AttendanceRecord,
  AttendanceSummary,
  AuthSessionResponse,
  DashboardOverview,
  EmployeeListItem,
  LeaveRequestItem,
  OvertimeItem,
  PayrollItem,
  ReimbursementItem,
  TaskItem,
} from '@/types/api';

describe('Offline mock API adapter', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('authenticates Super Admin, serves live dashboard overview, and blocks referenced branch deletion', async () => {
    const loginRes = await handleMockRequest<AuthSessionResponse>('/auth/login', 'POST', {
      email: 'admin@company.local',
      password: 'ChangeMe!12345',
    });
    expect(loginRes.data.user.roles[0]?.code).toBe('SUPER_ADMIN');

    const overview = await handleMockRequest<DashboardOverview>('/dashboard/overview', 'GET');
    expect(overview.data.metrics.total_employees).toBeGreaterThanOrEqual(8);
    expect(overview.data.by_department.length).toBeGreaterThan(0);

    await expect(
      handleMockRequest('/branches/40000000-0000-4000-8000-000000000001', 'DELETE')
    ).rejects.toMatchObject({ status: 409 });
  });

  it('enforces OWN data scope for Employee role and blocks inactive accounts', async () => {
    await expect(
      handleMockRequest('/auth/login', 'POST', {
        email: 'inactive@company.local',
        password: 'ChangeMe!12345',
      })
    ).rejects.toMatchObject({ status: 403 });

    await handleMockRequest('/auth/login', 'POST', {
      email: 'employee@company.local',
      password: 'ChangeMe!12345',
    });

    const empList = await handleMockRequest<EmployeeListItem[]>('/employees', 'GET');
    expect(empList.data).toHaveLength(1);
    expect(empList.data[0]?.employee_number).toBe('EMP-0003');

    await expect(
      handleMockRequest('/employees/80000000-0000-4000-8000-000000000001', 'GET')
    ).rejects.toMatchObject({ status: 403 });
  });

  it('supports self-service clock-in/out and enforces OWN scope on attendance', async () => {
    await handleMockRequest('/auth/login', 'POST', {
      email: 'employee@company.local',
      password: 'ChangeMe!12345',
    });

    const beforeSummary = await handleMockRequest<AttendanceSummary>('/attendance/summary', 'GET');
    expect(beforeSummary.data.my_today).toBeNull();

    const clockInRes = await handleMockRequest<AttendanceRecord>('/attendance/clock-in', 'POST', {
      work_mode: 'WFH',
      notes: 'Working from home',
    });
    expect(clockInRes.data.employee_number).toBe('EMP-0003');
    expect(clockInRes.data.work_mode).toBe('WFH');
    expect(clockInRes.data.clock_in).toBeTruthy();

    const clockOutRes = await handleMockRequest<AttendanceRecord>('/attendance/clock-out', 'POST', {
      notes: 'Done for today',
    });
    expect(clockOutRes.data.clock_out).toBeTruthy();

    const listRes = await handleMockRequest<AttendanceRecord[]>('/attendance', 'GET');
    expect(listRes.data.every((r) => r.employee_number === 'EMP-0003')).toBe(true);
  });

  it('supports leave request submission and manager approval with scope enforcement', async () => {
    await handleMockRequest('/auth/login', 'POST', {
      email: 'employee@company.local',
      password: 'ChangeMe!12345',
    });

    const submitted = await handleMockRequest<LeaveRequestItem>('/leave', 'POST', {
      leave_type: 'ANNUAL',
      start_date: '2026-12-28',
      end_date: '2026-12-29',
      reason: 'Family holiday break',
    });
    expect(submitted.data.status).toBe('PENDING');
    expect(submitted.data.total_days).toBe(2);

    await expect(
      handleMockRequest(`/leave/${submitted.data.id}/approve`, 'POST', {})
    ).rejects.toMatchObject({ status: 403 });

    await handleMockRequest('/auth/login', 'POST', {
      email: 'dept.manager@company.local',
      password: 'ChangeMe!12345',
    });
    const approved = await handleMockRequest<LeaveRequestItem>(
      `/leave/${submitted.data.id}/approve`,
      'POST',
      { review_notes: 'Enjoy your holiday' }
    );
    expect(approved.data.status).toBe('APPROVED');
    expect(approved.data.reviewed_by_name).toBe('Budi Santoso');
  });

  it('enforces OWN scope on employee payroll and allows admin payroll approval', async () => {
    await handleMockRequest('/auth/login', 'POST', {
      email: 'employee@company.local',
      password: 'ChangeMe!12345',
    });
    const ownPayroll = await handleMockRequest<PayrollItem[]>('/payroll?period=2026-12', 'GET');
    expect(ownPayroll.data).toHaveLength(1);
    expect(ownPayroll.data[0]?.employee_number).toBe('EMP-0003');
    expect(ownPayroll.data[0]?.status).toBe('DRAFT');

    await handleMockRequest('/auth/login', 'POST', {
      email: 'admin@company.local',
      password: 'ChangeMe!12345',
    });
    const approved = await handleMockRequest<PayrollItem>(
      `/payroll/${ownPayroll.data[0]!.id}/approve`,
      'POST'
    );
    expect(approved.data.status).toBe('APPROVED');
  });

  it('supports reimbursement claim submission, approval, and disbursement', async () => {
    await handleMockRequest('/auth/login', 'POST', {
      email: 'employee@company.local',
      password: 'ChangeMe!12345',
    });

    const claim = await handleMockRequest<ReimbursementItem>('/reimbursements', 'POST', {
      title: 'Client Taxi Fare',
      category: 'TRAVEL',
      expense_date: '2026-12-16',
      amount: 125_000,
      receipt_name: 'bluebird_receipt.pdf',
    });
    expect(claim.data.status).toBe('PENDING');
    expect(claim.data.employee_number).toBe('EMP-0003');

    await handleMockRequest('/auth/login', 'POST', {
      email: 'hr.manager@company.local',
      password: 'ChangeMe!12345',
    });
    const approved = await handleMockRequest<ReimbursementItem>(
      `/reimbursements/${claim.data.id}/approve`,
      'POST',
      { review_notes: 'Verified' }
    );
    expect(approved.data.status).toBe('APPROVED');

    const paid = await handleMockRequest<ReimbursementItem>(
      `/reimbursements/${claim.data.id}/mark-paid`,
      'POST'
    );
    expect(paid.data.status).toBe('PAID');
  });

  it('supports overtime request submission, calculation, and manager approval', async () => {
    await handleMockRequest('/auth/login', 'POST', {
      email: 'employee@company.local',
      password: 'ChangeMe!12345',
    });

    const ot = await handleMockRequest<OvertimeItem>('/overtime', 'POST', {
      overtime_date: '2026-12-18',
      start_time: '18:00',
      end_time: '20:00',
      rate_type: 'WEEKDAY',
      reason: 'Emergency release hotfix',
    });
    expect(ot.data.status).toBe('PENDING');
    expect(ot.data.total_hours).toBe(2);
    expect(ot.data.estimated_pay).toBeGreaterThan(0);

    await handleMockRequest('/auth/login', 'POST', {
      email: 'dept.manager@company.local',
      password: 'ChangeMe!12345',
    });
    const approved = await handleMockRequest<OvertimeItem>(
      `/overtime/${ot.data.id}/approve`,
      'POST',
      { review_notes: 'Approved hotfix' }
    );
    expect(approved.data.status).toBe('APPROVED');
    expect(approved.data.reviewed_by_name).toBe('Budi Santoso');
  });

  it('supports asset registration, assignment, return, and OWN scope visibility', async () => {
    await handleMockRequest('/auth/login', 'POST', {
      email: 'admin@company.local',
      password: 'ChangeMe!12345',
    });

    const created = await handleMockRequest<AssetItem>('/assets', 'POST', {
      asset_code: 'AST-MON-099',
      asset_name: 'LG UltraWide 34"',
      category: 'MONITOR',
      serial_number: 'LG-34-9981',
      purchase_value: 7_500_000,
      condition: 'NEW',
    });
    expect(created.data.status).toBe('AVAILABLE');

    const assigned = await handleMockRequest<AssetItem>(
      `/assets/${created.data.id}/assign`,
      'POST',
      { employee_id: '80000000-0000-4000-8000-000000000003' }
    );
    expect(assigned.data.status).toBe('ASSIGNED');
    expect(assigned.data.assigned_to_number).toBe('EMP-0003');

    await handleMockRequest('/auth/login', 'POST', {
      email: 'employee@company.local',
      password: 'ChangeMe!12345',
    });
    const ownAssets = await handleMockRequest<AssetItem[]>('/assets', 'GET');
    expect(ownAssets.data.every((a) => a.assigned_to_number === 'EMP-0003')).toBe(true);
    expect(ownAssets.data.some((a) => a.asset_code === 'AST-MON-099')).toBe(true);
  });

  it('supports task creation, status transition, and OWN scope visibility', async () => {
    await handleMockRequest('/auth/login', 'POST', {
      email: 'dept.manager@company.local',
      password: 'ChangeMe!12345',
    });

    const created = await handleMockRequest<TaskItem>('/tasks', 'POST', {
      title: 'Review API Integration',
      assignee_id: '80000000-0000-4000-8000-000000000003',
      priority: 'HIGH',
      due_date: '2026-12-22',
    });
    expect(created.data.status).toBe('TODO');
    expect(created.data.assignee_number).toBe('EMP-0003');

    await handleMockRequest('/auth/login', 'POST', {
      email: 'employee@company.local',
      password: 'ChangeMe!12345',
    });
    const ownTasks = await handleMockRequest<TaskItem[]>('/tasks', 'GET');
    expect(ownTasks.data.every((t) => t.assignee_number === 'EMP-0003')).toBe(true);

    const updated = await handleMockRequest<TaskItem>(
      `/tasks/${created.data.id}/status`,
      'PATCH',
      { status: 'IN_PROGRESS' }
    );
    expect(updated.data.status).toBe('IN_PROGRESS');
  });
});
