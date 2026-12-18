import { NavLink, useLocation } from 'react-router-dom';
import { Sparkles, X } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { filterNavigationByPermission, SIDEBAR_NAVIGATION } from './navigation';
import { cn } from '@/lib/utils';

interface SidebarProps {
  openMobile: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ openMobile, onCloseMobile }: SidebarProps) {
  const { hasPermission, permissionScope } = useAuth();
  const location = useLocation();
  const navItems = filterNavigationByPermission(SIDEBAR_NAVIGATION, hasPermission, permissionScope);

  const navContent = (
    <div className="flex h-full flex-col bg-white text-slate-700">
      <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/30">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-sm font-bold leading-none tracking-tight text-slate-900">
              Enterprise HRIS
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-400">People Workspace</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-6 overflow-y-auto px-3.5 py-5">
        {navItems.map((item) => {
          if (item.children) {
            return (
              <div key={item.label} className="space-y-1">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {item.label}
                </p>
                <div className="space-y-0.5">
                  {item.children.map((child) => {
                    const ChildIcon = child.icon;
                    return (
                      <NavLink
                        key={child.to}
                        to={child.to}
                        onClick={onCloseMobile}
                        className={({ isActive }) => {
                          const active =
                            isActive ||
                            (child.to === '/settings/roles' &&
                              location.pathname.startsWith('/settings/permissions'));
                          return cn(
                            'group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all',
                            active
                              ? 'bg-blue-600 font-semibold text-white'
                              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                          );
                        }}
                      >
                        {({ isActive }) => {
                          const active =
                            isActive ||
                            (child.to === '/settings/roles' &&
                              location.pathname.startsWith('/settings/permissions'));
                          return (
                            <>
                              <ChildIcon
                                className={cn(
                                  'h-4 w-4 shrink-0 transition-colors',
                                  active
                                    ? 'text-white'
                                    : 'text-slate-400 group-hover:text-slate-600'
                                )}
                              />
                              <span>{child.label}</span>
                            </>
                          );
                        }}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          }

          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to ?? '/dashboard'}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                  isActive
                    ? 'bg-blue-600 font-semibold text-white'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'
                    )}
                  />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden w-[260px] shrink-0 border-r border-slate-200/80 bg-white lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>
      {openMobile ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[268px] shadow-2xl">{navContent}</aside>
        </div>
      ) : null}
    </>
  );
}
