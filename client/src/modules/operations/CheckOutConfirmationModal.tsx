import React from 'react';
import { AlertTriangle, LogOut } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';

export interface CheckOutTargetRecord {
  checkInId: string;
  bookingReference: string;
  studentName: string;
  workspace: string;
  seatNumber: string | null;
  checkedInAt?: string | null;
}

interface CheckOutConfirmationModalProps {
  record: CheckOutTargetRecord | null;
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

export const CheckOutConfirmationModal: React.FC<CheckOutConfirmationModalProps> = ({
  record,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}) => {
  return (
    <Modal
      isOpen={Boolean(record)}
      onClose={isSubmitting ? () => {} : onClose}
      title="Confirm Student Check-Out"
    >
      {record && (
        <div className="space-y-4">
          <p className="text-sm text-stone-600">
            Confirm check-out to release the assigned seat and record the student&apos;s session duration.
          </p>

          <div className="space-y-2 rounded-xl border border-stone-200 bg-[#F5F0E6]/50 p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Booking Ref</span>
              <span className="font-mono font-semibold text-[#26382B]">
                {record.bookingReference}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Student Name</span>
              <span className="font-semibold text-[#17251D]">{record.studentName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Workspace</span>
              <span className="font-medium text-[#17251D]">{record.workspace}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Seat Number</span>
              <span className="font-medium text-[#17251D]">
                {record.seatNumber || 'Unassigned'}
              </span>
            </div>
            {record.checkedInAt && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-500">Checked In At</span>
                <span className="font-medium text-[#17251D]">
                  {formatTime(record.checkedInAt)}
                </span>
              </div>
            )}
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
              <LogOut className="h-4 w-4" />
              <span>{isSubmitting ? 'Checking Out...' : 'Confirm Check-Out'}</span>
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
