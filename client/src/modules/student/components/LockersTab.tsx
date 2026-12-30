import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Skeleton } from '../../../components/ui/Skeleton';
import { ErrorState } from '../../../components/ui/ErrorState';
import { studentService } from '../studentService';
import { LockersResponse } from '../types';

export const LockersTab: React.FC = () => {
  const [data, setData] = useState<LockersResponse | null>(null);
  const [days, setDays] = useState(7);
  const [isLoading, setIsLoading] = useState(true);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadLockers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setData(await studentService.getLockers());
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load lockers.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLockers();
  }, [loadLockers]);

  const handleReserve = async (code: string) => {
    setBusyCode(code);
    setError(null);
    setMsg(null);
    try {
      await studentService.reserveLocker(code, days);
      setMsg(`Locker ${code} reserved for ${days} day(s).`);
      await loadLockers();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not reserve locker.'
      );
    } finally {
      setBusyCode(null);
    }
  };

  const handleCancel = async (id: string) => {
    setError(null);
    setMsg(null);
    await studentService.cancelLocker(id);
    setMsg('Locker released.');
    await loadLockers();
  };

  if (isLoading) return <Skeleton className="h-56 w-full" />;
  if (!data) return <ErrorState message={error || 'Unable to load lockers.'} onRetry={loadLockers} />;

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#17251D]">
              <Lock className="h-5 w-5 text-[#B89550]" /> Locker Reservations
            </h3>
            <p className="text-sm text-stone-600">Select an available locker (active membership required).</p>
          </div>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium"
          >
            <option value={1}>1 Day</option>
            <option value={7}>7 Days</option>
            <option value={30}>30 Days</option>
          </select>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        {msg && <p className="mt-3 text-sm text-emerald-700">{msg}</p>}

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {data.lockers.map((lk) => (
            <div
              key={lk.code}
              className={`rounded-xl border p-3 text-center ${
                lk.status === 'MINE'
                  ? 'border-[#B89550] bg-[#F5F0E6]'
                  : lk.status === 'AVAILABLE'
                    ? 'border-emerald-200 bg-emerald-50'
                    : 'border-stone-200 bg-stone-100 opacity-75'
              }`}
            >
              <div className="flex items-center justify-center gap-1 font-mono text-sm font-bold text-[#17251D]">
                {lk.status === 'AVAILABLE' ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                {lk.code}
              </div>
              <Badge
                variant={
                  lk.status === 'MINE' ? 'gold' : lk.status === 'AVAILABLE' ? 'success' : 'neutral'
                }
                className="mt-2"
              >
                {lk.status}
              </Badge>
              <div className="mt-2">
                {lk.status === 'AVAILABLE' && (
                  <Button
                    size="sm"
                    className="w-full"
                    isLoading={busyCode === lk.code}
                    onClick={() => handleReserve(lk.code)}
                  >
                    Reserve
                  </Button>
                )}
                {lk.status === 'MINE' && lk.reservationId && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => handleCancel(lk.reservationId!)}
                  >
                    Release
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
