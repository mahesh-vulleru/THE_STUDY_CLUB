import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import * as operations from '../../modules/operations/operationsApi';
import { ArrivalMonitoring } from './ArrivalMonitoring';
import { ManagerOverview } from './ManagerOverview';

it('shares the overview request and avoids displaying counts when it fails', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const request = vi.spyOn(operations, 'fetchTodayOperations').mockRejectedValue(new Error('Offline'));
  const view = render(
    <QueryClientProvider client={client}>
      <ManagerOverview />
      <ArrivalMonitoring />
    </QueryClientProvider>
  );
  try {
    expect(screen.getByRole('status', { name: /loading today’s arrivals/i })).toBeTruthy();
    expect(await screen.findByText('Unable to load today’s arrivals.')).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(1);
    expect(view.container.querySelector('dd')).toBeNull();
  } finally {
    view.unmount();
    request.mockRestore();
    client.clear();
  }
});
