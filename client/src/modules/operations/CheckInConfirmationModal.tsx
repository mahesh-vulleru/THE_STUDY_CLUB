import React from 'react';
import { AlertTriangle, LogIn } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';

export interface CheckInTargetBooking {
  id: string;
  bookingReference: string;
  studentName: string;
  workspace: string;
  seatNumber: string | null;
  startTime: string;
  endTime: string;
}

interface CheckInConfirmationModalProps {
  booking: CheckInTargetBooking | null;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

export const CheckInConfirmationModal: React.FC<CheckInConfirmationModalProps> = ({
  booking,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}) => {
  return (
    <Modal
      isOpen={Boolean(booking)}
      onClose={isSubmitting ? () => {} : onClose}
      title="Confirm Student Check-In"
    >
      {booking && (
        <div className="space-y-4">
          <p className="text-sm text-stone-600">
            Review the reservation details below before checking the student into their workspace.
          </p>

          <div className="space-y-2 rounded-xl border border-stone-200 bg-[#F5F0E6]/50 p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Booking Ref</span>
              <span className="font-mono font-semibold text-[#26382B]">
                {booking.bookingReference}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Student Name</span>
              <span className="font-semibold text-[#17251D]">{booking.studentName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Workspace</span>
              <span className="font-medium text-[#17251D]">{booking.workspace}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Seat Number</span>
              <span className="font-medium text-[#17251D]">
                {booking.seatNumber || 'Unassigned'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Booking Window</span>
              <span className="font-medium text-[#17251D]">
                {formatTime(booking.startTime)} &ndash; {formatTime(booking.endTime)}
              </span>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
              disabled={isSubmitting}
              onClick={onConfirm}
            >
              <LogIn className="h-4 w-4" />
              <span>{isSubmitting ? 'Checking In...' : 'Confirm Check-In'}</span>
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
