import { describe, expect, it } from 'vitest';
import {
  filterNavigationByPermission,
  flattenNavigationTargets,
  resolveActiveNavPath,
  SIDEBAR_NAVIGATION,
} from './navigation';

describe('Permission-based sidebar navigation', () => {
  it('shows only permitted modules for an Employee role (OWN scope) and hides manager/company-only items', () => {
    const employeePerms = new Set([
      'dashboard.read',
      'employee.read',
      'attendance.read',
      'leave.read',
      'overtime.read',
      'payroll.read',
      'reimbursement.read',
      'asset.read',
      'task.read',
      'career.read',
    ]);
    const visible = filterNavigationByPermission(
      SIDEBAR_NAVIGATION,
      (p) => employeePerms.has(p),
      () => 'OWN'
    );

    expect(visible.map((v) => v.label)).toEqual(['Dashboard', 'Time & Workforce', 'Operations']);

    const timeChildren = visible.find((v) => v.label === 'Time & Workforce')?.children ?? [];
    const attendanceSub = timeChildren.find((c) => c.label === 'Attendance')?.children ?? [];
    expect(attendanceSub.map((c) => c.label)).toEqual([
      'Today Clock In/Out',
      'My Attendance Recap',
      'Corrections',
    ]);

    const shiftSub = timeChildren.find((c) => c.label === 'Shift & Roster')?.children ?? [];
    expect(shiftSub.map((c) => c.label)).toEqual([
      'Shift Roster',
      'Shift Swaps',
      'Holiday Calendar',
    ]);

    const opsChildren = visible.find((v) => v.label === 'Operations')?.children ?? [];
    expect(opsChildren.map((c) => c.label)).toEqual([
      'Reimbursement',
      'Task Management',
      'Career',
    ]);
  });

  it('hides all modules when user has zero HR permissions', () => {
    const visible = filterNavigationByPermission(SIDEBAR_NAVIGATION, () => false);
    expect(visible).toEqual([]);
  });

  it('shows full hierarchical modules for Super Admin (ALL scope) without exposing disabled placeholders', () => {
    const visible = filterNavigationByPermission(
      SIDEBAR_NAVIGATION,
      () => true,
      () => 'ALL'
    );
    expect(visible.map((v) => v.label)).toEqual([
      'Dashboard',
      'Organization',
      'Core HR',
      'Time & Workforce',
      'Operations',
      'Settings',
    ]);

    const targets = flattenNavigationTargets(visible).map((t) => t.to);
    expect(targets).toContain('/attendance/company');
    expect(targets).toContain('/attendance/biometric');
    expect(targets).toContain('/attendance/period-lock');
    expect(targets).toContain('/recruitment');
    expect(targets).not.toContain('/workflow');

    const settingsChildren = visible.find((v) => v.label === 'Settings')?.children ?? [];
    expect(settingsChildren.map((c) => c.label)).toEqual([
      'User Management',
      'Role Management',
      'Permissions',
      'Access Reviews',
      'Audit Logs',
      'Data Subject Requests',
      'Retention Policies',
      'Break-Glass Access',
    ]);
  });

  it('resolves only the most specific active nav path so parent and child never highlight together', () => {
    const visible = filterNavigationByPermission(
      SIDEBAR_NAVIGATION,
      () => true,
      () => 'ALL'
    );

    expect(resolveActiveNavPath('/employees/change-requests', visible)).toBe(
      '/employees/change-requests'
    );
    expect(resolveActiveNavPath('/employees/emp-123', visible)).toBe('/employees');
    expect(resolveActiveNavPath('/attendance/corrections', visible)).toBe(
      '/attendance/corrections'
    );
    expect(resolveActiveNavPath('/attendance', visible)).toBe('/attendance');
    expect(resolveActiveNavPath('/settings/permissions', visible)).toBe('/settings/permissions');
  });
});
