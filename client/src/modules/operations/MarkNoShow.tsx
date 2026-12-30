import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { markBookingNoShow } from './operationsApi';

export function MarkNoShow({ bookingId, reference }: { bookingId: string; reference: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => markBookingNoShow(bookingId, reason.trim()),
    onSuccess: () => setOpen(false),
    onSettled: () => client.invalidateQueries({ queryKey: ['operations'] }),
  });

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => {
        mutation.reset();
        setReason('');
        setOpen(true);
      }}>Mark No-Show</Button>
      <Modal isOpen={open} title={`Mark ${reference} as no-show?`}
        onClose={() => !mutation.isPending && setOpen(false)}>
        <label className="block text-sm">
          Reason
          <textarea required maxLength={500} value={reason} disabled={mutation.isPending}
            onChange={event => setReason(event.target.value)}
            className="my-3 block w-full rounded-lg border border-stone-300 p-2" />
        </label>
        {mutation.isError && (
          <p role="alert" className="mb-3 text-red-700">Could not mark no-show. Check the booking and try again.</p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={mutation.isPending} onClick={() => setOpen(false)}>Cancel</Button>
          <Button disabled={!reason.trim() || mutation.isPending} isLoading={mutation.isPending}
            onClick={() => mutation.mutate()}>Confirm No-Show</Button>
        </div>
      </Modal>
    </>
  );
}
