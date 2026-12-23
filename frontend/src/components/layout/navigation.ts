import type { LucideIcon } from 'lucide-react';
import {
  AlarmClockPlus,
  Archive,
  ArrowLeftRight,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  CheckSquare,
  ClipboardCheck,
  Clock,
  FileBadge2,
  FileBarChart2,
  FileCheck2,
  FileClock,
  FilePlus2,
  FileSearch,
  FileText,
  Fingerprint,
  FolderKanban,
  GitBranch,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  MapPin,
  Network,
  Package,
  Receipt,
  Settings,
  Shield,
  ShieldAlert,
  Target,
  TrendingUp,
  Upload,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  Workflow,
} from 'lucide-react';

export interface NavLeafItemConfig {
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: string;
  enabled?: boolean;
  hideForOwnScope?: boolean;
  requireAllScope?: boolean;
}

export interface NavChildItemConfig {
  label: string;
  to?: string;
  icon: LucideIcon;
  permission?: string;
  enabled?: boolean;
  hideForOwnScope?: boolean;
  requireAllScope?: boolean;
  children?: NavLeafItemConfig[];
}

export interface NavItemConfig {
  label: string;
  to?: string;
  icon: LucideIcon;
  permission?: string;
  enabled?: boolean;
  collapsible?: boolean;
  children?: NavChildItemConfig[];
}

export const SIDEBAR_NAVIGATION: NavItemConfig[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    permission: 'dashboard.read',
    enabled: true,
  },
  {
    label: 'Organization',
    icon: Building2,
    permission: 'organization.read',
    enabled: true,
    collapsible: true,
    children: [
      {
        label: 'Branches',
        to: '/organization/branches',
        icon: MapPin,
        permission: 'organization.read',
      },
      {
        label: 'Departments',
        to: '/organization/departments',
        icon: Building2,
        permission: 'organization.read',
      },
      {
        label: 'Divisions',
        to: '/organization/divisions',
        icon: GitBranch,
        permission: 'organization.read',
      },
      {
        label: 'Positions',
        to: '/organization/positions',
        icon: Briefcase,
        permission: 'organization.read',
      },
      {
        label: 'Job Levels',
        to: '/organization/job-levels',
        icon: Layers,
        permission: 'organization.read',
      },
      {
        label: 'Org Structure',
        to: '/organization/structure',
        icon: Network,
        permission: 'organization.read',
      },
      {
        label: 'Placements & Reporting',
        to: '/organization/placements',
        icon: UserCheck,
        permission: 'organization.read',
      },
    ],
  },
  {
    label: 'Core HR',
    icon: Users,
    enabled: true,
    children: [
      {
        label: 'Employees',
        icon: Users,
        permission: 'employee.read',
        hideForOwnScope: true,
        children: [
          {
            label: 'Employee Directory',
            to: '/employees',
            icon: Users,
            permission: 'employee.read',
            hideForOwnScope: true,
          },
          {
            label: 'Data Change Approvals',
            to: '/employees/change-requests',
            icon: ClipboardCheck,
            permission: 'employee.read',
            hideForOwnScope: true,
          },
          {
            label: 'Import Employees',
            to: '/employees/import',
            icon: Upload,
            permission: 'employee.create',
          },
        ],
      },
      {
        label: 'Employment',
        icon: FileText,
        permission: 'employee.read',
        hideForOwnScope: true,
        children: [
          {
            label: 'Contracts',
            to: '/employment/contracts',
            icon: FileText,
            permission: 'employee.read',
            hideForOwnScope: true,
          },
          {
            label: 'Expiring Contracts',
            to: '/employment/expiring',
            icon: CalendarClock,
            permission: 'employee.read',
            hideForOwnScope: true,
          },
          {
            label: 'Employment Transactions',
            to: '/employment/transactions',
            icon: ArrowLeftRight,
            permission: 'employee.read',
            hideForOwnScope: true,
          },
          {
            label: 'Decision Letters (SK)',
            to: '/employment/decision-letters',
            icon: FileBadge2,
            permission: 'employee.read',
            hideForOwnScope: true,
          },
        ],
      },
      {
        label: 'Documents',
        icon: FolderKanban,
        permission: 'employee_document.read',
        children: [
          {
            label: 'Document Repository',
            to: '/documents',
            icon: FolderKanban,
            permission: 'employee_document.read',
          },
          {
            label: 'Upload Document',
            to: '/documents/upload',
            icon: Upload,
            permission: 'employee_document.create',
          },
          {
            label: 'Document Categories',
            to: '/documents/categories',
            icon: Layers,
            permission: 'employee_document.read',
            hideForOwnScope: true,
          },
          {
            label: 'Letter Templates',
            to: '/documents/templates',
            icon: FileText,
            permission: 'employee_document.read',
            hideForOwnScope: true,
          },
          {
            label: 'Generate Letter',
            to: '/documents/letters',
            icon: FilePlus2,
            permission: 'employee_document.read',
            hideForOwnScope: true,
          },
          {
            label: 'Expiring Documents',
            to: '/documents/expiring',
            icon: FileClock,
            permission: 'employee_document.read',
            hideForOwnScope: true,
          },
        ],
      },
    ],
  },
  {
    label: 'Time & Workforce',
    icon: Clock,
    enabled: true,
    children: [
      {
        label: 'Attendance',
        icon: Clock,
        permission: 'attendance.read',
        children: [
          {
            label: 'Today Clock In/Out',
            to: '/attendance',
            icon: Clock,
            permission: 'attendance.read',
          },
          {
            label: 'My Attendance Recap',
            to: '/attendance/my-recap',
            icon: CalendarCheck,
            permission: 'attendance.read',
          },
          {
            label: 'Team Recap',
            to: '/attendance/team',
            icon: Users,
            permission: 'attendance.read',
            hideForOwnScope: true,
          },
          {
            label: 'Company Recap',
            to: '/attendance/company',
            icon: Building2,
            permission: 'attendance.read',
            requireAllScope: true,
          },
          {
            label: 'Corrections',
            to: '/attendance/corrections',
            icon: FileCheck2,
            permission: 'attendance.read',
          },
          {
            label: 'Biometric Devices',
            to: '/attendance/biometric',
            icon: Fingerprint,
            permission: 'attendance.read',
            requireAllScope: true,
          },
          {
            label: 'Period Lock',
            to: '/attendance/period-lock',
            icon: Lock,
            permission: 'attendance.read',
            requireAllScope: true,
          },
        ],
      },
      {
        label: 'Shift & Roster',
        icon: CalendarDays,
        permission: 'attendance.read',
        children: [
          {
            label: 'Shift Definitions',
            to: '/shifts/definitions',
            icon: Clock,
            permission: 'attendance.read',
            hideForOwnScope: true,
          },
          {
            label: 'Shift Roster',
            to: '/shifts/roster',
            icon: CalendarDays,
            permission: 'attendance.read',
          },
          {
            label: 'Shift Swaps',
            to: '/shifts/swaps',
            icon: ArrowLeftRight,
            permission: 'attendance.read',
          },
          {
            label: 'Holiday Calendar',
            to: '/shifts/holidays',
            icon: CalendarOff,
            permission: 'attendance.read',
          },
        ],
      },
      {
        label: 'Leave',
        to: '/leave',
        icon: CalendarCheck,
        permission: 'leave.read',
      },
      {
        label: 'Overtime',
        to: '/overtime',
        icon: AlarmClockPlus,
        permission: 'overtime.read',
      },
    ],
  },
  {
    label: 'Operations',
    icon: Briefcase,
    enabled: true,
    children: [
      {
        label: 'Payroll',
        to: '/payroll',
        icon: Wallet,
        permission: 'payroll.read',
        hideForOwnScope: true,
      },
      {
        label: 'Reimbursement',
        to: '/reimbursement',
        icon: Receipt,
        permission: 'reimbursement.read',
      },
      {
        label: 'Asset Inventory',
        to: '/inventory',
        icon: Package,
        permission: 'asset.read',
        hideForOwnScope: true,
      },
      {
        label: 'Task Management',
        to: '/tasks',
        icon: CheckSquare,
        permission: 'task.read',
      },
      {
        label: 'Career',
        to: '/career',
        icon: TrendingUp,
        permission: 'career.read',
      },
      {
        label: 'Recruitment',
        to: '/recruitment',
        icon: UserPlus,
        permission: 'recruitment.read',
      },
    ],
  },
  // Future modules registered for later enablement (hidden — zero dead UI)
  {
    label: 'Workflow',
    to: '/workflow',
    icon: Workflow,
    permission: 'workflow.read',
    enabled: false,
  },
  {
    label: 'Performance',
    to: '/performance',
    icon: Target,
    permission: 'performance.read',
    enabled: false,
  },
  {
    label: 'Reports',
    to: '/reports',
    icon: FileBarChart2,
    permission: 'reports.read',
    enabled: false,
  },
  {
    label: 'Settings',
    icon: Settings,
    enabled: true,
    collapsible: true,
    children: [
      {
        label: 'User Management',
        to: '/settings/users',
        icon: UserCog,
        permission: 'user.read',
      },
      {
        label: 'Role Management',
        to: '/settings/roles',
        icon: Shield,
        permission: 'role.read',
      },
      {
        label: 'Permissions',
        to: '/settings/permissions',
        icon: KeyRound,
        permission: 'permission.read',
      },
      {
        label: 'Access Reviews',
        to: '/settings/access-reviews',
        icon: ClipboardCheck,
        permission: 'role.read',
      },
      {
        label: 'Audit Logs',
        to: '/settings/audit-logs',
        icon: FileClock,
        permission: 'audit.read',
      },
      {
        label: 'Data Subject Requests',
        to: '/settings/dsar',
        icon: FileSearch,
        permission: 'audit.read',
      },
      {
        label: 'Retention Policies',
        to: '/settings/retention-policies',
        icon: Archive,
        permission: 'audit.read',
      },
      {
        label: 'Break-Glass Access',
        to: '/settings/break-glass',
        icon: ShieldAlert,
        permission: 'audit.read',
      },
    ],
  },
];

function isLeafVisible(
  leaf: {
    enabled?: boolean;
    permission?: string;
    hideForOwnScope?: boolean;
    requireAllScope?: boolean;
  },
  hasPermission: (code: string) => boolean,
  permissionScope?: (code: string) => string | null
): boolean {
  if (leaf.enabled === false) return false;
  if (leaf.permission && !hasPermission(leaf.permission)) return false;
  if (leaf.permission && permissionScope) {
    const scope = permissionScope(leaf.permission);
    if (leaf.hideForOwnScope && scope === 'OWN') return false;
    if (leaf.requireAllScope && scope !== 'ALL') return false;
  }
  return true;
}

export function filterNavigationByPermission(
  items: NavItemConfig[],
  hasPermission: (code: string) => boolean,
  permissionScope?: (code: string) => string | null
): NavItemConfig[] {
  const result: NavItemConfig[] = [];
  for (const item of items) {
    if (item.enabled === false) continue;
    if (item.permission && !hasPermission(item.permission)) continue;

    if (item.children) {
      const visibleChildren: NavChildItemConfig[] = [];
      for (const child of item.children) {
        if (!isLeafVisible(child, hasPermission, permissionScope)) continue;
        if (child.children) {
          const visibleSub = child.children.filter((sub) =>
            isLeafVisible(sub, hasPermission, permissionScope)
          );
          if (visibleSub.length === 0) continue;
          visibleChildren.push({ ...child, children: visibleSub });
        } else {
          visibleChildren.push(child);
        }
      }
      if (visibleChildren.length === 0) continue;
      result.push({ ...item, children: visibleChildren });
    } else {
      result.push(item);
    }
  }
  return result;
}

export function flattenNavigationTargets(
  items: NavItemConfig[]
): Array<{ label: string; group: string; to: string }> {
  const flat: Array<{ label: string; group: string; to: string }> = [];
  for (const item of items) {
    if (item.children) {
      for (const child of item.children) {
        if (child.children) {
          for (const sub of child.children) {
            flat.push({ label: sub.label, group: `${item.label} / ${child.label}`, to: sub.to });
          }
        } else if (child.to) {
          flat.push({ label: child.label, group: item.label, to: child.to });
        }
      }
    } else if (item.to) {
      flat.push({ label: item.label, group: 'Workspace', to: item.to });
    }
  }
  return flat;
}

/**
 * Resolves the single best matching nav path for a given URL pathname.
 * Prevents sibling/parent routes (e.g., `/employees` and `/employees/change-requests`)
 * from both appearing active simultaneously.
 */
export function resolveActiveNavPath(pathname: string, items: NavItemConfig[]): string | null {
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const targets = flattenNavigationTargets(items);
  let bestMatch: string | null = null;
  for (const target of targets) {
    const isExact = normalized === target.to;
    const isPrefix = normalized.startsWith(`${target.to}/`);
    if (isExact || isPrefix) {
      if (!bestMatch || target.to.length > bestMatch.length) {
        bestMatch = target.to;
      }
    }
  }
  return bestMatch;
}
