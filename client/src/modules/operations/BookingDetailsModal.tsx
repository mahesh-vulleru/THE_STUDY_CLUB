import React from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { OperationalBookingItem } from './operationsApi';

interface BookingDetailsModalProps {
  booking: OperationalBookingItem | null;
  onClose: () => void;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

const getBookingStatusVariant = (
  status: string
): 'forest' | 'gold' | 'success' | 'warning' | 'danger' | 'neutral' => {
  switch (status.toUpperCase()) {
    case 'CONFIRMED':
      return 'gold';
    case 'CHECKED_IN':
      return 'forest';
    case 'COMPLETED':
      return 'success';
    case 'CANCELLED':
    case 'NO_SHOW':
      return 'danger';
    default:
      return 'neutral';
  }
};

export const BookingDetailsModal: React.FC<BookingDetailsModalProps> = ({
  booking,
  onClose,
}) => {
  return (
    <Modal
      isOpen={Boolean(booking)}
      onClose={onClose}
      title="Booking Details"
    >
      {booking && (
        <div className="space-y-4">
          <div className="space-y-2.5 rounded-xl border border-stone-200 bg-[#F5F0E6]/50 p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Student Name</span>
              <span className="font-semibold text-[#17251D]">{booking.studentName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Booking Reference</span>
              <span className="font-mono font-semibold text-[#26382B]">
                {booking.bookingReference}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Workspace</span>
              <span className="font-medium text-[#17251D]">
                {booking.workspace}
                {booking.workspaceFloor ? ` (${booking.workspaceFloor})` : ''}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Seat</span>
              <span className="font-medium text-[#17251D]">
                {booking.seatNumber || 'Unassigned'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Booking Time</span>
              <span className="font-medium text-[#17251D]">
                {formatDate(booking.startTime)} &middot; {formatTime(booking.startTime)} &ndash;{' '}
                {formatTime(booking.endTime)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Status</span>
              <Badge variant={getBookingStatusVariant(booking.status)}>
                {booking.status}
              </Badge>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
