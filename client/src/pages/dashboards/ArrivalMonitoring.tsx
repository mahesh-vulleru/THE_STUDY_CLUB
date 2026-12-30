import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useTodayOperations } from '../../modules/operations/useTodayOperations';

export function ArrivalMonitoring() {
  const { data, isLoading, isError, refetch } = useTodayOperations();
  const counts = data?.arrivals?.counts;

  return (
    <Card className="mb-6">
      <h2 className="mb-4 font-serif text-xl font-bold text-[#17251D]">Today’s Arrivals</h2>
      {isLoading ? (
        <div role="status" aria-label="Loading today’s arrivals">
          <Skeleton className="h-20 w-full" />
        </div>
      ) : isError || !counts ? (
        <ErrorState message="Unable to load today’s arrivals." onRetry={() => void refetch()} />
      ) : (
        <dl className="grid gap-4 text-sm font-medium text-stone-600 sm:grid-cols-3">
          <div>
            <dt>Expected Arrivals</dt>
            <dd className="mt-1 font-serif text-3xl font-bold text-[#28170F]">{counts.totalExpected}</dd>
            <dd className="text-xs">{counts.pending} still expected</dd>
          </div>
          <div>
            <dt>Completed Arrivals</dt>
            <dd className="mt-1 font-serif text-3xl font-bold text-[#26382B]">{counts.arrived}</dd>
          </div>
          <div>
            <dt>No-Shows</dt>
            <dd className="mt-1 font-serif text-3xl font-bold text-[#28170F]">{counts.noShow}</dd>
          </div>
        </dl>
      )}
    </Card>
  );
}
