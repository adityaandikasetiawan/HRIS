import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Sparkles, X } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import {
  filterNavigationByPermission,
  resolveActiveNavPath,
  SIDEBAR_NAVIGATION,
  type NavChildItemConfig,
  type NavItemConfig,
} from './navigation';
import { cn } from '@/lib/utils';

interface SidebarProps {
  openMobile: boolean;
  onCloseMobile: () => void;
}

function getGroupKey(sectionLabel: string, childLabel?: string): string {
  return childLabel ? `${sectionLabel}::${childLabel}` : sectionLabel;
}

function collectActiveGroupKeys(items: NavItemConfig[], activePath: string | null): string[] {
  if (!activePath) return [];
  const keys: string[] = [];
  for (const item of items) {
    if (!item.children) continue;
    let sectionHasActive = false;
    for (const child of item.children) {
      if (child.children) {
        if (child.children.some((sub) => sub.to === activePath)) {
          keys.push(getGroupKey(item.label, child.label));
          sectionHasActive = true;
        }
      } else if (child.to === activePath) {
        sectionHasActive = true;
      }
    }
    if (sectionHasActive && item.collapsible) {
      keys.push(getGroupKey(item.label));
    }
  }
  return keys;
}

export function Sidebar({ openMobile, onCloseMobile }: SidebarProps) {
  const { hasPermission, permissionScope } = useAuth();
  const location = useLocation();

  const navItems = useMemo(
    () => filterNavigationByPermission(SIDEBAR_NAVIGATION, hasPermission, permissionScope),
    [hasPermission, permissionScope]
  );

  const activePath = useMemo(
    () => resolveActiveNavPath(location.pathname, navItems),
    [location.pathname, navItems]
  );

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const key of collectActiveGroupKeys(navItems, activePath)) {
      initial[key] = true;
    }
    return initial;
  });

  useEffect(() => {
    const activeKeys = collectActiveGroupKeys(navItems, activePath);
    const next: Record<string, boolean> = {};
    for (const key of activeKeys) {
      next[key] = true;
    }
    setExpandedGroups(next);
  }, [navItems, activePath]);

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderLeafLink = (
    to: string,
    label: string,
    Icon: NavChildItemConfig['icon'],
    nested = false
  ) => {
    const isActive = activePath === to;
    return (
      <Link
        key={to}
        to={to}
        onClick={onCloseMobile}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'group flex items-center gap-2.5 rounded-lg transition-all',
          nested ? 'py-1.5 pl-3 pr-2.5 text-[13px]' : 'px-3 py-2 text-sm',
          isActive
            ? 'bg-blue-600 font-semibold text-white shadow-xs'
            : 'font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
        )}
      >
        <Icon
          className={cn(
            'shrink-0 transition-colors',
            nested ? 'h-3.5 w-3.5' : 'h-4 w-4',
            isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'
          )}
        />
        <span className="truncate">{label}</span>
      </Link>
    );
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white text-slate-700">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-5">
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

      <nav aria-label="Main navigation" className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          if (item.children && item.collapsible) {
            const SectionIcon = item.icon;
            const sectionKey = getGroupKey(item.label);
            const isOpen = Boolean(expandedGroups[sectionKey]);
            const hasActiveChild = item.children.some((c) => c.to === activePath);

            return (
              <div key={item.label} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleGroup(sectionKey)}
                  aria-expanded={isOpen}
                  className={cn(
                    'group flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    hasActiveChild && !isOpen
                      ? 'bg-blue-50/80 font-semibold text-blue-700'
                      : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <SectionIcon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        hasActiveChild
                          ? 'text-blue-600'
                          : 'text-slate-400 group-hover:text-slate-600'
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ease-in-out',
                      isOpen ? 'rotate-180 text-slate-600' : ''
                    )}
                  />
                </button>
                <div
                  aria-hidden={!isOpen}
                  className={cn(
                    'grid transition-[grid-template-rows,opacity] duration-300 ease-in-out',
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'
                  )}
                >
                  <div className="overflow-hidden">
                    <div className="ml-4 space-y-0.5 border-l border-slate-200/80 pl-2.5 pt-0.5">
                      {item.children.map((child) =>
                        child.to ? renderLeafLink(child.to, child.label, child.icon, true) : null
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          if (item.children) {
            return (
              <div key={item.label} className="space-y-1 pt-1">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {item.label}
                </p>
                <div className="space-y-0.5">
                  {item.children.map((child) => {
                    if (child.children) {
                      const ChildIcon = child.icon;
                      const groupKey = getGroupKey(item.label, child.label);
                      const isOpen = Boolean(expandedGroups[groupKey]);
                      const hasActiveSub = child.children.some((sub) => sub.to === activePath);

                      return (
                        <div key={child.label} className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => toggleGroup(groupKey)}
                            aria-expanded={isOpen}
                            className={cn(
                              'group flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                              hasActiveSub && !isOpen
                                ? 'bg-blue-50/80 font-semibold text-blue-700'
                                : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900'
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <ChildIcon
                                className={cn(
                                  'h-4 w-4 shrink-0',
                                  hasActiveSub
                                    ? 'text-blue-600'
                                    : 'text-slate-400 group-hover:text-slate-600'
                                )}
                              />
                              <span className="truncate">{child.label}</span>
                            </span>
                            <ChevronDown
                              className={cn(
                                'h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ease-in-out',
                                isOpen ? 'rotate-180 text-slate-600' : ''
                              )}
                            />
                          </button>
                          <div
                            aria-hidden={!isOpen}
                            className={cn(
                              'grid transition-[grid-template-rows,opacity] duration-300 ease-in-out',
                              isOpen ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'
                            )}
                          >
                            <div className="overflow-hidden">
                              <div className="ml-4 space-y-0.5 border-l border-slate-200/80 pl-2.5 pt-0.5">
                                {child.children.map((sub) =>
                                  renderLeafLink(sub.to, sub.label, sub.icon, true)
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    if (!child.to) return null;
                    return renderLeafLink(child.to, child.label, child.icon);
                  })}
                </div>
              </div>
            );
          }

          return renderLeafLink(item.to ?? '/dashboard', item.label, item.icon);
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
