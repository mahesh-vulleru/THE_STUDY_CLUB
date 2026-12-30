import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useTodayOperations } from '../../modules/operations/useTodayOperations';

export function ManagerOverview() {
  const { data, isLoading, isError, refetch } = useTodayOperations();
  const summary = data?.summary;

  return (
    <Card className="sm:col-span-2">
      <h2 className="mb-4 font-serif text-xl font-bold text-[#17251D]">Operations Overview</h2>
      {isLoading ? (
        <div role="status" aria-label="Loading operations overview">
          <Skeleton className="h-20 w-full" />
        </div>
      ) : isError || !summary ? (
        <ErrorState message="Unable to load the operations overview." onRetry={() => void refetch()} />
      ) : (
        <dl className="grid grid-cols-2 gap-4 text-sm font-medium text-stone-600 md:grid-cols-4">
          <div>
            <dt>Today’s Bookings</dt>
            <dd className="mt-1 font-serif text-3xl font-bold text-[#28170F]">
              {summary.todayTotalBookings}
            </dd>
            <dd className="text-xs">Upcoming: {summary.upcomingBookings}</dd>
          </div>
          <div>
            <dt>Active Check-ins</dt>
            <dd className="mt-1 font-serif text-3xl font-bold text-[#28170F]">
              {summary.activeCheckIns}
            </dd>
          </div>
          <div>
            <dt>Occupancy</dt>
            <dd className="mt-1 font-serif text-3xl font-bold text-[#28170F]">
              {summary.occupancyPercentage}%
            </dd>
          </div>
          <div>
            <dt>Open Incidents</dt>
            <dd className="mt-2 text-stone-500">Unavailable</dd>
          </div>
        </dl>
      )}
    </Card>
  );
}
