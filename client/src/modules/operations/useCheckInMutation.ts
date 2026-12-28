import { useMutation, useQueryClient } from '@tanstack/react-query';
import { checkInBooking, StudentCheckInResult } from './operationsApi';

export const useCheckInMutation = () => {
  const queryClient = useQueryClient();

  return useMutation<StudentCheckInResult, Error, string>({
    mutationFn: (bookingId: string) => checkInBooking(bookingId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['operations'] });
    },
  });
};
