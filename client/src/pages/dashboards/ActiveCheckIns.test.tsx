import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import * as operations from '../../modules/operations/operationsApi';
import { ActiveCheckIns } from './ActiveCheckIns';

it('requests active attendance only and retries without displaying stale rows', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const request = vi.spyOn(operations, 'fetchAttendanceHistory').mockRejectedValue(new Error('Offline'));
  const view = render(
    <QueryClientProvider client={client}>
      <ActiveCheckIns />
    </QueryClientProvider>
  );
  try {
    expect(screen.getByRole('status', { name: /loading active check-ins/i })).toBeTruthy();
    expect(await screen.findByText(/unable to load active check-ins/i)).toBeTruthy();
    expect(request).toHaveBeenCalledWith({ status: 'ACTIVE', page: 1, limit: 10 });
    expect(screen.queryByRole('table')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  } finally {
    view.unmount();
    request.mockRestore();
    client.clear();
  }
});
