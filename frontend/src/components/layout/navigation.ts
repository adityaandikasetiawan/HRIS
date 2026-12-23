import type { LucideIcon } from 'lucide-react';
import {
  AlarmClockPlus,
  Archive,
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
  FileClock,
  FilePlus2,
  FileSearch,
  FileText,
  FolderKanban,
  GitBranch,
  ArrowLeftRight,
  KeyRound,
  Layers,
  LayoutDashboard,
  MapPin,
  Network,
  Package,
  Receipt,
  Settings,
  Shield,
  ShieldAlert,
  Target,
  TrendingUp,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  Upload,
  Wallet,
  Workflow,
} from 'lucide-react';

export interface NavChildItemConfig {
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: string;
  enabled?: boolean;
  hideForOwnScope?: boolean;
}

export interface NavItemConfig {
  label: string;
  to?: string;
  icon: LucideIcon;
  permission?: string;
  enabled?: boolean;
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
    label: 'Management',
    icon: Users,
    enabled: true,
    children: [
      {
        label: 'Employees',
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
      {
        label: 'Attendance',
        to: '/attendance',
        icon: Clock,
        permission: 'attendance.read',
      },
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
  // Phase 2+ modules registered for future enablement (hidden in Phase 1 — zero dead UI)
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

export function filterNavigationByPermission(
  items: NavItemConfig[],
  hasPermission: (code: string) => boolean,
  permissionScope?: (code: string) => string | null
): NavItemConfig[] {
  const result: NavItemConfig[] = [];
  for (const item of items) {
    if (item.enabled === false) {
      continue;
    }
    if (item.permission && !hasPermission(item.permission)) {
      continue;
    }
    if (item.children) {
      const visibleChildren = item.children.filter(
        (child) =>
          child.enabled !== false &&
          (!child.permission || hasPermission(child.permission)) &&
          !(
            child.hideForOwnScope &&
            child.permission &&
            permissionScope?.(child.permission) === 'OWN'
          )
      );
      if (visibleChildren.length === 0) {
        continue;
      }
      result.push({ ...item, children: visibleChildren });
    } else {
      result.push(item);
    }
  }
  return result;
}
