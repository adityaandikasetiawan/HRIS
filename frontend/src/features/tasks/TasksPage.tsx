import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowRight,
  Calendar,
  Download,
  Edit2,
  Kanban,
  Plus,
  Table2,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { cn, formatDateDMY } from '@/lib/utils';
import type {
  DepartmentItem,
  EmployeeListItem,
  TaskItem,
  TaskStatus,
} from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  Pagination,
  SearchableSelect,
  SearchInput,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const STATUS_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'To Do', value: 'TODO' },
  { label: 'In Progress', value: 'IN_PROGRESS' },
  { label: 'In Review', value: 'IN_REVIEW' },
  { label: 'Done', value: 'DONE' },
];

const BOARD_COLUMNS: Array<{ key: TaskStatus; label: string; dot: string }> = [
  { key: 'TODO', label: 'To Do', dot: 'bg-slate-400' },
  { key: 'IN_PROGRESS', label: 'In Progress', dot: 'bg-indigo-500' },
  { key: 'IN_REVIEW', label: 'In Review', dot: 'bg-amber-500' },
  { key: 'DONE', label: 'Done', dot: 'bg-emerald-500' },
];

const NEXT_STATUS: Record<TaskStatus, { status: TaskStatus; label: string } | null> = {
  TODO: { status: 'IN_PROGRESS', label: 'Start' },
  IN_PROGRESS: { status: 'IN_REVIEW', label: 'Review' },
  IN_REVIEW: { status: 'DONE', label: 'Done' },
  DONE: null,
};

const createTaskSchema = z.object({
  title: z.string().min(3, 'Task title is required').max(150),
  description: z.string().optional(),
  assignee_id: z.string().optional(),
  priority: z.string().min(1, 'Priority is required'),
  due_date: z.string().optional(),
});

const editTaskSchema = z.object({
  title: z.string().min(3, 'Task title is required').max(150),
  description: z.string().optional(),
  assignee_id: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
  status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']),
  due_date: z.string().optional(),
});

type CreateTaskValues = z.infer<typeof createTaskSchema>;
type EditTaskValues = z.infer<typeof editTaskSchema>;

export function TasksPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('task.create');
  const canUpdate = hasPermission('task.update');
  const readScope = permissionScope('task.read');

  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [sortBy, setSortBy] = useState('due_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<TaskItem | null>(null);

  const filterParams = {
    search,
    status: statusFilter || undefined,
    priority: priorityFilter || undefined,
    department_id: departmentFilter || undefined,
  };

  const queryString = buildQueryString({
    page: viewMode === 'board' ? 1 : page,
    per_page: viewMode === 'board' ? 100 : perPage,
    sort_by: sortBy,
    sort_dir: sortDir,
    ...filterParams,
  });

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'list', viewMode, page, perPage, sortBy, sortDir, filterParams],
    queryFn: async () => apiRequest<TaskItem[]>(`/tasks${queryString}`),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'task-filter'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
    enabled: readScope === 'ALL',
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'task-lookup'],
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
    enabled: canCreate || canUpdate,
  });

  const invalidateTasks = async () => {
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  const createForm = useForm<CreateTaskValues>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      title: '',
      description: '',
      assignee_id: '',
      priority: '',
      due_date: '',
    },
  });

  const editForm = useForm<EditTaskValues>({
    resolver: zodResolver(editTaskSchema),
    defaultValues: {
      title: '',
      description: '',
      assignee_id: '',
      priority: 'MEDIUM',
      status: 'TODO',
      due_date: '',
    },
  });

  const onCreateSubmit = async (values: CreateTaskValues) => {
    try {
      await apiRequest('/tasks', {
        method: 'POST',
        body: {
          ...values,
          assignee_id: values.assignee_id || null,
          due_date: values.due_date || null,
        },
      });
      notifySuccess('Task created');
      setCreateOpen(false);
      createForm.reset();
      await invalidateTasks();
    } catch (err) {
      notifyError('Failed to create task', err instanceof ApiError ? err.message : undefined);
    }
  };

  const onEditSubmit = async (values: EditTaskValues) => {
    if (!editTarget) return;
    try {
      await apiRequest(`/tasks/${editTarget.id}`, {
        method: 'PUT',
        body: {
          ...values,
          assignee_id: values.assignee_id || null,
          due_date: values.due_date || null,
        },
      });
      notifySuccess('Task updated');
      setEditTarget(null);
      await invalidateTasks();
    } catch (err) {
      notifyError('Failed to update task', err instanceof ApiError ? err.message : undefined);
    }
  };

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: TaskStatus }) =>
      apiRequest<TaskItem>(`/tasks/${id}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: async () => {
      notifySuccess('Task status updated');
      await invalidateTasks();
    },
    onError: (err) => {
      notifyError('Status update failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const handleExport = async () => {
    try {
      await apiDownload(`/tasks/export${buildQueryString(filterParams)}`, 'tasks.csv');
      notifySuccess('Tasks CSV exported');
    } catch (err) {
      notifyError('Export failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  const handleSortChange = (key: string) => {
    setPage(1);
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
  };

  const openEditModal = (task: TaskItem) => {
    setEditTarget(task);
    editForm.reset({
      title: task.title,
      description: task.description ?? '',
      assignee_id: task.assignee_id ?? '',
      priority: task.priority,
      status: task.status,
      due_date: task.due_date ?? '',
    });
  };

  const columns: ColumnDef<TaskItem>[] = [
    {
      key: 'title',
      header: 'Task',
      sortKey: 'title',
      render: (t) => (
        <div className="max-w-[300px]">
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
              {t.task_code}
            </span>
            <span className="truncate font-semibold text-slate-900" title={t.title}>
              {t.title}
            </span>
          </div>
          {t.description ? (
            <p className="mt-0.5 truncate text-xs text-slate-500" title={t.description}>
              {t.description}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'assignee',
      header: 'Assignee',
      render: (t) =>
        t.assignee_id && t.assignee_name ? (
          <div className="flex items-center gap-2.5">
            <UserAvatar name={t.assignee_name} size="xs" />
            <div className="min-w-0 text-xs">
              <Link
                to={`/employees/${t.assignee_id}`}
                className="block truncate font-semibold text-slate-900 hover:text-indigo-600"
              >
                {t.assignee_name}
              </Link>
              <p className="truncate text-slate-500">{t.department_name}</p>
            </div>
          </div>
        ) : (
          <span className="text-xs italic text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortKey: 'priority',
      render: (t) => <StatusBadge status={t.priority} />,
    },
    {
      key: 'due_date',
      header: 'Due Date',
      sortKey: 'due_date',
      render: (t) => (
        <span className="font-mono text-xs font-medium text-slate-700 tabular-nums">
          {formatDateDMY(t.due_date)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (t) => <StatusBadge status={t.status} />,
    },
    ...(canUpdate
      ? [
          {
            key: 'actions',
            header: 'Actions',
            className: 'text-right',
            render: (t: TaskItem) => {
              const next = NEXT_STATUS[t.status];
              return (
                <div className="flex justify-end gap-1">
                  {next ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-indigo-700 hover:bg-indigo-50"
                      disabled={statusMutation.isPending}
                      onClick={() => statusMutation.mutate({ id: t.id, status: next.status })}
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                      {next.label}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-slate-600 hover:bg-slate-100"
                    onClick={() => openEditModal(t)}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </div>
              );
            },
          },
        ]
      : []),
  ];

  const hasFilters = Boolean(search || statusFilter || priorityFilter || departmentFilter);
  const items = tasksQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task Management"
        description="Assign operational tasks, track sprint or HR deliverables, and monitor deadlines."
        actions={
          <>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('board')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  viewMode === 'board'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <Kanban className="h-3.5 w-3.5" />
                Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  viewMode === 'table'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <Table2 className="h-3.5 w-3.5" />
                Table
              </button>
            </div>
            <Button type="button" variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            {canCreate ? (
              <Button
                type="button"
                onClick={() => {
                  createForm.reset({
                    title: '',
                    description: '',
                    assignee_id: '',
                    priority: '',
                    due_date: '',
                  });
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                New Task
              </Button>
            ) : null}
          </>
        }
      />

      {/* Filters */}
      <FilterPanel
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setStatusFilter('');
          setPriorityFilter('');
          setDepartmentFilter('');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search code, title, or assignee..."
        />
        <SearchableSelect
          ariaLabel="Filter by task status"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          placeholder="All Statuses"
          searchPlaceholder="Search status..."
          allowClear
          className="min-w-[160px]"
          options={STATUS_OPTIONS.filter((o) => o.value !== '')}
        />
        <SearchableSelect
          ariaLabel="Filter by priority"
          value={priorityFilter}
          onChange={(val) => {
            setPriorityFilter(val);
            setPage(1);
          }}
          placeholder="All Priorities"
          searchPlaceholder="Search priority..."
          allowClear
          className="min-w-[160px]"
          options={[
            { value: 'LOW', label: 'Low' },
            { value: 'MEDIUM', label: 'Medium' },
            { value: 'HIGH', label: 'High' },
            { value: 'URGENT', label: 'Urgent' },
          ]}
        />
        {readScope === 'ALL' ? (
          <SearchableSelect
            ariaLabel="Filter by department"
            value={departmentFilter}
            onChange={(val) => {
              setDepartmentFilter(val);
              setPage(1);
            }}
            placeholder="All Departments"
            searchPlaceholder="Search department..."
            allowClear
            className="min-w-[190px]"
            options={(departmentsQuery.data ?? []).map((d) => ({
              value: d.id,
              label: d.department_name,
              description: d.department_code,
            }))}
          />
        ) : null}
      </FilterPanel>

      {tasksQuery.isLoading ? (
        <LoadingState variant="table" label="Loading tasks..." />
      ) : tasksQuery.isError ? (
        <ErrorState onRetry={() => void tasksQuery.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No tasks found"
          description="Create a new task or adjust your active filters."
        />
      ) : viewMode === 'board' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {BOARD_COLUMNS.map((col) => {
            const colTasks = items.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                className="flex flex-col rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2 w-2 rounded-full', col.dot)} />
                    <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-700">
                      {col.label}
                    </span>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums border border-slate-200/80">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                      No tasks
                    </p>
                  ) : (
                    colTasks.map((task) => {
                      const next = NEXT_STATUS[task.status];
                      return (
                        <div
                          key={task.id}
                          className="rounded-xl border border-slate-200/90 bg-white p-3.5 transition-colors hover:border-indigo-200"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-slate-400">
                              {task.task_code}
                            </span>
                            <StatusBadge status={task.priority} />
                          </div>

                          <p className="mt-2 text-sm font-semibold leading-snug text-slate-900">
                            {task.title}
                          </p>
                          {task.description ? (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                              {task.description}
                            </p>
                          ) : null}

                          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                            {task.assignee_name ? (
                              <div className="flex items-center gap-2 min-w-0">
                                <UserAvatar name={task.assignee_name} size="xs" />
                                <span className="truncate text-xs font-medium text-slate-700">
                                  {task.assignee_name}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs italic text-slate-400">Unassigned</span>
                            )}

                            {task.due_date ? (
                              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-slate-500 tabular-nums">
                                <Calendar className="h-3 w-3" />
                                {formatDateDMY(task.due_date)}
                              </span>
                            ) : null}
                          </div>

                          {canUpdate ? (
                            <div className="mt-2.5 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-slate-500 hover:bg-slate-100"
                                onClick={() => openEditModal(task)}
                              >
                                Edit
                              </Button>
                              {next ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 px-2 text-xs text-indigo-700 hover:bg-indigo-50"
                                  disabled={statusMutation.isPending}
                                  onClick={() =>
                                    statusMutation.mutate({ id: task.id, status: next.status })
                                  }
                                >
                                  {next.label}
                                  <ArrowRight className="h-3 w-3" />
                                </Button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={items}
            rowKey={(r) => r.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
          />
          {tasksQuery.data?.meta ? (
            <Pagination
              meta={tasksQuery.data.meta}
              onPageChange={setPage}
              perPage={perPage}
              onPerPageChange={(next) => {
                setPerPage(next);
                setPage(1);
              }}
            />
          ) : null}
        </>
      )}

      {/* Create Task Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Task</DialogTitle>
            <DialogDescription>Assign work and set a target deadline.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
            <FormField
              label="Task Title"
              htmlFor="tsk-title"
              error={createForm.formState.errors.title?.message}
              required
            >
              <Input
                id="tsk-title"
                placeholder="e.g., Prepare Q1 onboarding schedule"
                {...createForm.register('title')}
              />
            </FormField>

            <FormField label="Description" htmlFor="tsk-desc">
              <Input
                id="tsk-desc"
                placeholder="Optional task details..."
                {...createForm.register('description')}
              />
            </FormField>

            <FormField label="Assignee" htmlFor="tsk-assignee">
              <SearchableSelect
                id="tsk-assignee"
                value={createForm.watch('assignee_id') ?? ''}
                onChange={(val) => createForm.setValue('assignee_id', val)}
                placeholder="Unassigned"
                searchPlaceholder="Search employee..."
                allowClear
                options={(employeesQuery.data ?? []).map((emp) => ({
                  value: emp.id,
                  label: emp.full_name,
                  description: `${emp.employee_number} · ${emp.department_name}`,
                }))}
              />
            </FormField>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Priority" htmlFor="tsk-priority" required error={createForm.formState.errors.priority?.message}>
                <SearchableSelect
                  id="tsk-priority"
                  value={createForm.watch('priority')}
                  onChange={(val) =>
                    createForm.setValue('priority', val, {
                      shouldValidate: true,
                    })
                  }
                  placeholder="Select priority"
                  searchPlaceholder="Search priority..."
                  options={[
                    { value: 'LOW', label: 'Low' },
                    { value: 'MEDIUM', label: 'Medium' },
                    { value: 'HIGH', label: 'High' },
                    { value: 'URGENT', label: 'Urgent' },
                  ]}
                />
              </FormField>
              <FormField label="Due Date" htmlFor="tsk-due">
                <Input id="tsk-due" type="date" {...createForm.register('due_date')} />
              </FormField>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createForm.formState.isSubmitting}>
                {createForm.formState.isSubmitting ? 'Creating...' : 'Create Task'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Task Modal */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Task — {editTarget?.task_code}</DialogTitle>
            <DialogDescription>Update task assignment, priority, or status.</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
            <FormField
              label="Task Title"
              htmlFor="edit-tsk-title"
              error={editForm.formState.errors.title?.message}
              required
            >
              <Input id="edit-tsk-title" {...editForm.register('title')} />
            </FormField>

            <FormField label="Description" htmlFor="edit-tsk-desc">
              <Input id="edit-tsk-desc" {...editForm.register('description')} />
            </FormField>

            <FormField label="Assignee" htmlFor="edit-tsk-assignee">
              <SearchableSelect
                id="edit-tsk-assignee"
                value={editForm.watch('assignee_id') ?? ''}
                onChange={(val) => editForm.setValue('assignee_id', val)}
                placeholder="Unassigned"
                searchPlaceholder="Search employee..."
                allowClear
                options={(employeesQuery.data ?? []).map((emp) => ({
                  value: emp.id,
                  label: emp.full_name,
                  description: `${emp.employee_number} · ${emp.department_name}`,
                }))}
              />
            </FormField>

            <div className="grid gap-3 sm:grid-cols-3">
              <FormField label="Status" htmlFor="edit-tsk-status" required>
                <SearchableSelect
                  id="edit-tsk-status"
                  value={editForm.watch('status')}
                  onChange={(val) =>
                    editForm.setValue('status', val as TaskStatus, {
                      shouldValidate: true,
                    })
                  }
                  searchPlaceholder="Search status..."
                  options={[
                    { value: 'TODO', label: 'To Do' },
                    { value: 'IN_PROGRESS', label: 'In Progress' },
                    { value: 'IN_REVIEW', label: 'In Review' },
                    { value: 'DONE', label: 'Done' },
                  ]}
                />
              </FormField>
              <FormField label="Priority" htmlFor="edit-tsk-priority" required>
                <SearchableSelect
                  id="edit-tsk-priority"
                  value={editForm.watch('priority')}
                  onChange={(val) =>
                    editForm.setValue('priority', val as TaskItem['priority'], {
                      shouldValidate: true,
                    })
                  }
                  searchPlaceholder="Search priority..."
                  options={[
                    { value: 'LOW', label: 'Low' },
                    { value: 'MEDIUM', label: 'Medium' },
                    { value: 'HIGH', label: 'High' },
                    { value: 'URGENT', label: 'Urgent' },
                  ]}
                />
              </FormField>
              <FormField label="Due Date" htmlFor="edit-tsk-due">
                <Input id="edit-tsk-due" type="date" {...editForm.register('due_date')} />
              </FormField>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting}>
                {editForm.formState.isSubmitting ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default TasksPage;
