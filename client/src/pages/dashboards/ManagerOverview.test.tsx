import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import * as operations from '../../modules/operations/operationsApi';
import { ManagerOverview } from './ManagerOverview';

it('shows loading, reports a failed request and retries without inventing counts', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const request = vi.spyOn(operations, 'fetchTodayOperations').mockRejectedValue(new Error('Offline'));
  const view = render(
    <QueryClientProvider client={client}>
      <ManagerOverview />
    </QueryClientProvider>
  );
  try {
    expect(screen.getByRole('status', { name: /loading operations overview/i })).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/unable to load the operations overview/i)).toBeTruthy();
    expect(view.container.querySelector('dd')).toBeNull();
  } finally {
    view.unmount();
    request.mockRestore();
    client.clear();
  }
});
