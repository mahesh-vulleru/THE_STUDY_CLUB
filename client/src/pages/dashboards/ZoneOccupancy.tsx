import { Card } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useOperationsOccupancy } from '../../modules/operations/useOperationsOccupancy';

export function ZoneOccupancy() {
  const { data, isLoading, isError, refetch } = useOperationsOccupancy();

  return (
    <Card className="mb-6">
      <h2 className="mb-4 font-serif text-xl font-bold text-[#17251D]">Zone Occupancy</h2>
      {isLoading ? (
        <div role="status" aria-label="Loading zone occupancy">
          <Skeleton className="h-24 w-full" />
        </div>
      ) : isError || !data ? (
        <ErrorState message="Unable to load zone occupancy." onRetry={() => void refetch()} />
      ) : data.workspaces.length === 0 ? (
        <p className="text-sm text-stone-600">No active zones to display.</p>
      ) : (
        <div className="overflow-x-auto">
          <table aria-label="Zone occupancy" className="w-full text-right text-sm tabular-nums">
            <thead className="whitespace-nowrap text-stone-600">
              <tr>
                <th scope="col" className="pb-3 text-left">Zone Name</th>
                <th scope="col" className="pb-3 pl-4">Total Seats</th>
                <th scope="col" className="pb-3 pl-4">Occupied Seats</th>
                <th scope="col" className="pb-3 pl-4">Occupancy</th>
              </tr>
            </thead>
            <tbody>
              {data.workspaces.map(zone => (
                <tr key={zone.id} className="border-t border-stone-200">
                  <th scope="row" className="py-3 text-left font-medium text-[#17251D]">
                    {zone.name}
                  </th>
                  <td className="pl-4">{zone.totalSeats}</td>
                  <td className="pl-4">{zone.occupiedSeats}</td>
                  <td className="pl-4 font-semibold text-[#26382B]">{zone.occupancyPercentage}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
