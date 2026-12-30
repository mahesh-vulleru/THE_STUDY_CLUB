import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CalendarPlus, MapPin, Users } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { studentService } from '../studentService';
import { StudentEventItem } from '../types';

const toIcsDate = (date: Date) =>
  date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

const downloadIcs = (event: StudentEventItem) => {
  const start = new Date(event.date);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Study Club//Student Dashboard//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}@thestudyclub`,
    `DTSTART:${toIcsDate(start)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${event.title}`,
    `LOCATION:${event.location}`,
    `DESCRIPTION:${event.description.replace(/\n/g, ' ')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${event.slug}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export const EventsTab: React.FC = () => {
  const [events, setEvents] = useState<StudentEventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setEvents(await studentService.getEvents());
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load events.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleRsvp = async (event: StudentEventItem) => {
    setBusyId(event.id);
    setActionError(null);
    try {
      if (event.isRegistered) {
        await studentService.cancelEventRsvp(event.id);
      } else {
        await studentService.rsvpEvent(event.id);
      }
      await loadEvents();
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not update RSVP.'
      );
    } finally {
      setBusyId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadEvents} />;
  }

  return (
    <div className="space-y-5">
      {actionError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {events.length === 0 ? (
        <EmptyState
          title="No upcoming workshops"
          description="Check back soon for study club talks, bootcamps, and community sessions."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {events.map((ev) => {
            const closed = ev.status !== 'UPCOMING' && ev.status !== 'ONGOING';
            const full = ev.seatsLeft === 0 && !ev.isRegistered;
            return (
              <Card key={ev.id} hover className="flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="gold">{ev.category}</Badge>
                    <Badge
                      variant={
                        ev.isRegistered
                          ? 'success'
                          : closed
                            ? 'neutral'
                            : full
                              ? 'danger'
                              : 'forest'
                      }
                    >
                      {ev.isRegistered
                        ? ev.myRsvpStatus || 'CONFIRMED'
                        : full
                          ? 'FULL'
                          : ev.status}
                    </Badge>
                  </div>
                  <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">{ev.title}</h3>
                  {ev.speaker && (
                    <p className="text-xs font-medium text-stone-500">By {ev.speaker}</p>
                  )}
                  <p className="mt-2 text-sm text-stone-600">{ev.description}</p>
                  <div className="mt-4 space-y-1.5 text-xs text-stone-600">
                    <p className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#B89550]" />
                      {new Date(ev.date).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#B89550]" /> {ev.location}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[#B89550]" />
                      {ev.seatsLeft} / {ev.capacity} seats left ·{' '}
                      {ev.isFree ? 'Free' : `INR ${ev.price}`}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={ev.isRegistered ? 'outline' : 'primary'}
                    disabled={closed || full}
                    isLoading={busyId === ev.id}
                    onClick={() => handleRsvp(ev)}
                  >
                    {ev.isRegistered ? 'Cancel RSVP' : full ? 'Full' : 'RSVP Now'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => downloadIcs(ev)}>
                    <CalendarPlus className="h-3.5 w-3.5" /> Add to Calendar
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
