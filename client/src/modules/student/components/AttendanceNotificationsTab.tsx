import React, { useCallback, useEffect, useState } from 'react';
import { Award, Bell, CalendarCheck, CheckCheck, Clock, Flame } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Skeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { studentService } from '../studentService';
import {
  StudentAchievementsResponse,
  StudentAttendanceResponse,
  StudentInsights,
  StudentNotificationsResponse,
} from '../types';

const typeVariant = (type: string) => {
  switch (type) {
    case 'SUCCESS':
      return 'success' as const;
    case 'WARNING':
      return 'warning' as const;
    case 'ALERT':
      return 'danger' as const;
    default:
      return 'forest' as const;
  }
};

const statusVariant = (status: string) => {
  switch (status) {
    case 'COMPLETED':
    case 'CHECKED_IN':
      return 'success' as const;
    case 'NO_SHOW':
    case 'CANCELLED':
      return 'danger' as const;
    default:
      return 'neutral' as const;
  }
};

export const AttendanceNotificationsTab: React.FC<{ onChanged?: () => void }> = ({
  onChanged,
}) => {
  const [attendance, setAttendance] = useState<StudentAttendanceResponse | null>(null);
  const [notifData, setNotifData] = useState<StudentNotificationsResponse | null>(null);
  const [notifFilter, setNotifFilter] = useState<'ALL' | 'UNREAD' | 'INFO' | 'SUCCESS' | 'WARNING' | 'ALERT'>('ALL');
  const [insights, setInsights] = useState<StudentInsights | null>(null);
  const [achievements, setAchievements] = useState<StudentAchievementsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [att, notif, ins, ach] = await Promise.all([
        studentService.getAttendance(),
        studentService.getNotifications(),
        studentService.getInsights(),
        studentService.getAchievements(),
      ]);
      setAttendance(att);
      setNotifData(notif);
      setInsights(ins);
      setAchievements(ach);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to load attendance and notifications.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleMarkRead = async (id: string) => {
    setBusyId(id);
    try {
      await studentService.markNotificationRead(id);
      setNotifData((prev) =>
        prev
          ? {
              unreadCount: Math.max(0, prev.unreadCount - 1),
              notifications: prev.notifications.map((n) =>
                n.id === id ? { ...n, isRead: true } : n
              ),
            }
          : prev
      );
      onChanged?.();
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await studentService.markAllNotificationsRead();
      setNotifData((prev) =>
        prev
          ? {
              unreadCount: 0,
              notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
            }
          : prev
      );
      onChanged?.();
    } finally {
      setMarkingAll(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error || !attendance || !notifData) {
    return (
      <ErrorState
        message={error || 'Unable to load attendance and notifications.'}
        onRetry={loadData}
      />
    );
  }

  const filteredNotifs = notifData.notifications.filter((n) => {
    if (notifFilter === 'ALL') return true;
    if (notifFilter === 'UNREAD') return !n.isRead;
    return n.type === notifFilter;
  });

  return (
    <div className="space-y-8">
      {/* Attendance Summary */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Total Sessions
          </p>
          <p className="mt-2 font-serif text-3xl font-bold text-[#17251D]">
            {attendance.summary.totalSessions}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Study Hours
          </p>
          <p className="mt-2 font-serif text-3xl font-bold text-[#17251D]">
            {attendance.summary.totalHours}h
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Completed</p>
          <p className="mt-2 font-serif text-3xl font-bold text-emerald-800">
            {attendance.summary.completed}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            No-Shows / Cancelled
          </p>
          <p className="mt-2 font-serif text-3xl font-bold text-red-700">
            {attendance.summary.noShow + attendance.summary.cancelled}
          </p>
        </Card>
      </div>

      {/* Study Streak & Weekly Focus Chart */}
      {insights && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-[#B89550]" />
              <h3 className="font-serif text-xl font-bold text-[#17251D]">
                Study Streak &amp; Focus Insights
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="gold">{insights.currentStreak}d current streak</Badge>
              <Badge variant="forest">{insights.longestStreak}d best</Badge>
              {insights.peakSlot && <Badge variant="success">Peak: {insights.peakSlot}</Badge>}
            </div>
          </div>

          <div className="mt-5 flex h-32 items-end gap-2 sm:gap-4">
            {(() => {
              const maxH = Math.max(1, ...insights.weeklySeries.map((d) => d.hours));
              return insights.weeklySeries.map((day) => {
                const pct = Math.round((day.hours / maxH) * 100);
                return (
                  <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-[10px] font-semibold text-stone-600">{day.hours}h</span>
                    <div className="flex h-20 w-full items-end rounded-md bg-stone-100 p-0.5">
                      <div
                        className="w-full rounded bg-[#26382B] transition-all"
                        style={{ height: `${Math.max(day.hours > 0 ? 12 : 2, pct)}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-stone-500">{day.label}</span>
                  </div>
                );
              });
            })()}
          </div>
          <p className="mt-3 text-xs text-stone-500">
            Last 30 days: {insights.hoursLast30d}h · Last 90 days: {insights.sessionsLast90d} sessions
          </p>
        </Card>
      )}

      {/* Achievements & Badges */}
      {achievements && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#17251D]">
              <Award className="h-5 w-5 text-[#B89550]" /> Achievements &amp; Badges
            </h3>
            <Badge variant="gold">
              {achievements.unlockedCount} / {achievements.totalCount} unlocked
            </Badge>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.badges.map((b) => (
              <div
                key={b.key}
                className={`rounded-xl border p-3.5 ${
                  b.unlocked
                    ? 'border-[#B89550]/60 bg-[#F5F0E6]/70'
                    : 'border-stone-200 bg-stone-50 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[#17251D]">{b.title}</span>
                  <Badge variant={b.unlocked ? 'success' : 'neutral'}>{b.progress}</Badge>
                </div>
                <p className="mt-1 text-xs text-stone-600">{b.description}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Notifications */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#B89550]" />
            <h3 className="font-serif text-xl font-bold text-[#17251D]">Notifications</h3>
            <Badge variant={notifData.unreadCount > 0 ? 'warning' : 'neutral'}>
              {notifData.unreadCount} unread
            </Badge>
          </div>
          {notifData.unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              isLoading={markingAll}
              onClick={handleMarkAllRead}
            >
              <CheckCheck className="h-4 w-4" /> Mark All Read
            </Button>
          )}
        </div>

        <div className="mt-4">
          {notifData.notifications.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5 text-xs font-medium">
              {(['ALL', 'UNREAD', 'INFO', 'SUCCESS', 'WARNING', 'ALERT'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setNotifFilter(f)}
                  className={`rounded-full border px-3 py-1 cursor-pointer ${
                    notifFilter === f
                      ? 'border-[#26382B] bg-[#26382B] text-white'
                      : 'border-stone-300 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
          {filteredNotifs.length === 0 ? (
            <EmptyState
              title="No notifications"
              description="Booking reminders, membership expiry alerts, and announcements will appear here."
            />
          ) : (
            <div className="space-y-3">
              {filteredNotifs.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-start ${
                    n.isRead
                      ? 'border-stone-200 bg-white'
                      : 'border-[#B89550]/50 bg-[#F5F0E6]/60'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={typeVariant(n.type)}>{n.type}</Badge>
                      {!n.isRead && <Badge variant="warning">New</Badge>}
                      <span className="text-xs text-stone-500">
                        {new Date(n.createdAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 font-semibold text-[#17251D]">{n.title}</p>
                    <p className="mt-0.5 text-sm text-stone-600">{n.message}</p>
                  </div>
                  {!n.isRead && (
                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={busyId === n.id}
                      onClick={() => handleMarkRead(n.id)}
                    >
                      Mark Read
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Check-in / Check-out History */}
      <Card>
        <div className="flex items-center gap-2">
          <CalendarCheck className="h-5 w-5 text-[#B89550]" />
          <h3 className="font-serif text-xl font-bold text-[#17251D]">
            Check-in / Check-out History
          </h3>
        </div>
        <p className="mt-1 text-xs text-stone-500">
          Derived from booking session logs (ready for Team 3 attendance schema sync).
        </p>

        <div className="mt-4">
          {attendance.history.length === 0 ? (
            <EmptyState
              title="No attendance records yet"
              description="Completed and checked-in sessions will show up here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="pb-2 pr-4">Ref</th>
                    <th className="pb-2 pr-4">Space / Seat</th>
                    <th className="pb-2 pr-4">Check-in</th>
                    <th className="pb-2 pr-4">Check-out</th>
                    <th className="pb-2 pr-4">Duration</th>
                    <th className="pb-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {attendance.history.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-4 font-mono text-xs text-stone-600">
                        {item.reference}
                      </td>
                      <td className="py-3 pr-4 font-medium text-[#17251D]">
                        {item.space?.name}
                        {item.seat ? ` · ${item.seat.seatCode}` : ''}
                      </td>
                      <td className="py-3 pr-4 text-xs text-stone-600">
                        {item.checkInTime
                          ? new Date(item.checkInTime).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-stone-600">
                        {item.checkOutTime
                          ? new Date(item.checkOutTime).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-stone-700">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> {item.durationHours}h
                        </span>
                      </td>
                      <td className="py-3">
                        <Badge variant={statusVariant(item.status)}>{item.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
