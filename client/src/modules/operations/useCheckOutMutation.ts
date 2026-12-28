import { useMutation, useQueryClient } from '@tanstack/react-query';
import { checkOutCheckIn, StudentCheckOutResult } from './operationsApi';

export const useCheckOutMutation = () => {
  const queryClient = useQueryClient();

  return useMutation<StudentCheckOutResult, Error, string>({
    mutationFn: (checkInId: string) => checkOutCheckIn(checkInId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['operations'] });
    },
    onError: async (error) => {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 409) {
        await queryClient.invalidateQueries({ queryKey: ['operations'] });
      }
    },
  });
};
