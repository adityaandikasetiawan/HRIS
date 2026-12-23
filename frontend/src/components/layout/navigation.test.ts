import { describe, expect, it } from 'vitest';
import { filterNavigationByPermission, SIDEBAR_NAVIGATION } from './navigation';

describe('Permission-based sidebar navigation', () => {
  it('shows only permitted Phase 1 modules for an Employee role and excludes disabled Phase 2+ modules', () => {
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

    const labels = visible.map((v) => v.label);
    expect(labels).toEqual(['Dashboard', 'Management']);

    const managementChildren = visible.find((v) => v.label === 'Management')?.children ?? [];
    expect(managementChildren.map((c) => c.label)).toEqual([
      'Attendance',
      'Shift Roster',
      'Shift Swaps',
      'Holiday Calendar',
      'Leave',
      'Overtime',
      'Reimbursement',
      'Task Management',
      'Career',
    ]);
  });

  it('hides Organization, Management, and Settings when user has zero HR permissions', () => {
    const visible = filterNavigationByPermission(SIDEBAR_NAVIGATION, () => false);
    expect(visible).toEqual([]);
  });

  it('shows full Settings administration links for Super Admin without exposing Phase 2 placeholders', () => {
    const visible = filterNavigationByPermission(SIDEBAR_NAVIGATION, () => true);
    expect(visible.map((v) => v.label)).toEqual([
      'Dashboard',
      'Organization',
      'Management',
      'Settings',
    ]);
    const managementChildren = visible.find((v) => v.label === 'Management')?.children ?? [];
    expect(managementChildren.map((c) => c.label)).toContain('Recruitment');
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
});
