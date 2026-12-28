import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, QrCode, RefreshCw, ShieldCheck } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Skeleton } from '../../../components/ui/Skeleton';
import { ErrorState } from '../../../components/ui/ErrorState';
import { useAuth } from '../../../context/AuthContext';
import { studentService } from '../studentService';
import { StudentDigitalPass } from '../types';

const PassMatrixSvg: React.FC<{ seed: string }> = ({ seed }) => {
  const size = 9;
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const code = seed.charCodeAt((r * size + c) % seed.length);
      const isCorner = (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      const filled = isCorner ? !(r === 1 && c === 1) && !(r === 1 && c === size - 2) && !(r === size - 2 && c === 1) : (code + r * 3 + c * 7) % 2 === 0;
      if (filled) {
        cells.push(<rect key={`${r}-${c}`} x={c * 14} y={r * 14} width={12} height={12} rx={2} fill="#17251D" />);
      }
    }
  }
  return (
    <svg width={size * 14} height={size * 14} viewBox={`0 0 ${size * 14} ${size * 14}`} aria-label="Digital pass code pattern">
      {cells}
    </svg>
  );
};

export const DigitalPassTab: React.FC = () => {
  const { user } = useAuth();
  const [pass, setPass] = useState<StudentDigitalPass | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadPass = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setPass(await studentService.getDigitalPass());
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not generate digital pass.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPass();
  }, [loadPass]);

  const handleCopy = async () => {
    if (!pass) return;
    await navigator.clipboard?.writeText(pass.signedToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <Card className="max-w-xl">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-6 h-48 w-full" />
      </Card>
    );
  }

  if (error || !pass) {
    return <ErrorState message={error || 'Unable to load digital pass.'} onRetry={loadPass} />;
  }

  return (
    <div className="max-w-xl space-y-5">
      <Card className="border-[#B89550]/60 bg-gradient-to-br from-white to-[#F5F0E6]/60">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-4">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#B89550]" />
            <span className="font-serif text-lg font-bold text-[#17251D]">THE STUDY CLUB PASS</span>
          </div>
          <Badge variant={pass.isActiveMember ? 'success' : 'warning'}>
            {pass.isActiveMember ? 'ACTIVE MEMBER' : 'NO ACTIVE PLAN'}
          </Badge>
        </div>

        <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <div className="rounded-xl border border-stone-200 bg-white p-3 shadow-xs">
            <PassMatrixSvg seed={pass.signedToken} />
          </div>

          <div className="flex-1 space-y-2 text-sm">
            <p className="font-serif text-xl font-bold text-[#17251D]">{user?.fullName}</p>
            <p className="font-mono text-xs font-semibold text-stone-600">{pass.passCode}</p>
            {pass.membership?.plan && (
              <p className="text-stone-700">
                Plan: <span className="font-semibold">{pass.membership.plan.name}</span>
              </p>
            )}
            {pass.nextBooking ? (
              <p className="text-stone-700">
                Next Seat:{' '}
                <span className="font-semibold">
                  {pass.nextBooking.space.name}
                  {pass.nextBooking.seat ? ` · ${pass.nextBooking.seat.seatCode}` : ''}
                </span>{' '}
                <span className="font-mono text-xs">({pass.nextBooking.reference})</span>
              </p>
            ) : (
              <p className="text-xs text-stone-500">No upcoming seat booking linked.</p>
            )}
            <p className="flex items-center gap-1 text-xs text-stone-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              Expires at{' '}
              {new Date(pass.expiresAt).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-lg border border-stone-200 bg-white p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
            Signed Check-In Token (HMAC-SHA256)
          </p>
          <p className="mt-1 break-all font-mono text-xs text-[#17251D]">{pass.signedToken}</p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" onClick={handleCopy}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Token'}
          </Button>
          <Button size="sm" variant="outline" onClick={loadPass}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Pass
          </Button>
        </div>
      </Card>
    </div>
  );
};
