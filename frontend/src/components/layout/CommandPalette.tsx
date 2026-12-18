import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Search } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest } from '@/lib/api-client';
import type { EmployeeListItem } from '@/types/api';
import { UserAvatar } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { filterNavigationByPermission, SIDEBAR_NAVIGATION } from './navigation';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const canReadEmployees = hasPermission('employee.read');
  const employeesQuery = useQuery({
    queryKey: ['employees', 'command-palette', query],
    queryFn: async () =>
      (
        await apiRequest<EmployeeListItem[]>(
          `/employees?per_page=6&search=${encodeURIComponent(query)}`
        )
      ).data,
    enabled: open && canReadEmployees,
    staleTime: 30_000,
  });

  const navTargets = useMemo(() => {
    const visible = filterNavigationByPermission(SIDEBAR_NAVIGATION, hasPermission);
    const flat: Array<{ label: string; group: string; to: string }> = [];
    for (const item of visible) {
      if (item.children) {
        for (const c of item.children) {
          flat.push({ label: c.label, group: item.label, to: c.to });
        }
      } else if (item.to) {
        flat.push({ label: item.label, group: 'Workspace', to: item.to });
      }
    }
    const q = query.trim().toLowerCase();
    if (!q) return flat;
    return flat.filter(
      (x) => x.label.toLowerCase().includes(q) || x.group.toLowerCase().includes(q)
    );
  }, [hasPermission, query]);

  const go = (to: string) => {
    onOpenChange(false);
    navigate(to);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Quick Command Search</DialogTitle>
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page or search employee by name / ID..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {navTargets.length > 0 ? (
            <div className="mb-2">
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Navigation
              </p>
              <div className="space-y-0.5">
                {navTargets.map((item) => (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => go(item.to)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-indigo-50/70 hover:text-indigo-700"
                  >
                    <div>
                      <span className="font-medium">{item.label}</span>
                      <span className="ml-2 text-xs text-slate-400">{item.group}</span>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 opacity-50" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {canReadEmployees && (employeesQuery.data?.length ?? 0) > 0 ? (
            <div>
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Employees
              </p>
              <div className="space-y-0.5">
                {employeesQuery.data!.map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => go(`/employees/${emp.id}`)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-indigo-50/70"
                  >
                    <div className="flex items-center gap-2.5">
                      <UserAvatar name={emp.full_name} size="xs" />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{emp.full_name}</p>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono">{emp.employee_number}</span> •{' '}
                          {emp.position_name}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {navTargets.length === 0 && (employeesQuery.data?.length ?? 0) === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No matching pages or employees found.
            </p>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
