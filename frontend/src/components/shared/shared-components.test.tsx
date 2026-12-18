import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  ConfirmationDialog,
  DataTable,
  ErrorState,
  Pagination,
  StatusBadge,
} from './index';

describe('Shared UI components', () => {
  it('renders StatusBadge for boolean and enum statuses', () => {
    render(
      <div>
        <StatusBadge status={true} />
        <StatusBadge status={false} />
        <StatusBadge status="ON_LEAVE" />
      </div>
    );
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Inactive')).toBeInTheDocument();
    expect(screen.getByText('ON LEAVE')).toBeInTheDocument();
  });

  it('triggers sorting callback on sortable DataTable headers', async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();

    render(
      <DataTable
        columns={[{ key: 'name', header: 'Name', sortKey: 'full_name', render: (r) => r.name }]}
        data={[{ id: '1', name: 'Alice' }]}
        rowKey={(r) => r.id}
        sortBy="full_name"
        sortDir="asc"
        onSortChange={onSort}
      />
    );

    expect(screen.getByText('Alice')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Name/i }));
    expect(onSort).toHaveBeenCalledWith('full_name');
  });

  it('handles Pagination navigation and ErrorState retry', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    const onRetry = vi.fn();

    render(
      <div>
        <Pagination
          meta={{ page: 2, per_page: 10, total: 35, total_pages: 4 }}
          onPageChange={onPageChange}
        />
        <ErrorState onRetry={onRetry} />
      </div>
    );

    await user.click(screen.getByRole('button', { name: /Next/i }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    await user.click(screen.getByRole('button', { name: /Previous/i }));
    expect(onPageChange).toHaveBeenCalledWith(1);

    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('fires ConfirmationDialog confirm callback', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(
      <ConfirmationDialog
        open={true}
        onOpenChange={() => {}}
        title="Deactivate User"
        description="Confirm action"
        confirmLabel="Confirm Action"
        onConfirm={onConfirm}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Confirm Action' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
