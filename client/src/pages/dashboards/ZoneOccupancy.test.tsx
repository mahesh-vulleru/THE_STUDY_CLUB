import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import * as operations from '../../modules/operations/operationsApi';
import { ZoneOccupancy } from './ZoneOccupancy';

it('loads occupancy and offers a retry without showing counts on failure', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const request = vi.spyOn(operations, 'fetchOperationsOccupancy').mockRejectedValue(new Error('Offline'));
  const view = render(
    <QueryClientProvider client={client}>
      <ZoneOccupancy />
    </QueryClientProvider>
  );
  try {
    expect(screen.getByRole('status', { name: /loading zone occupancy/i })).toBeTruthy();
    expect(await screen.findByText(/unable to load zone occupancy/i)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  } finally {
    view.unmount();
    request.mockRestore();
    client.clear();
  }
});
