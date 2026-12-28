import { useQuery } from '@tanstack/react-query';
import {
  fetchOperationsMembers,
  OperationsMembersData,
} from './operationsApi';

export const MEMBER_SEARCH_QUERY_KEY = ['operations', 'members'] as const;

export const useMemberSearch = (query: string | null, page: number, limit = 5) => {
  return useQuery<OperationsMembersData, Error>({
    queryKey: [...MEMBER_SEARCH_QUERY_KEY, query, page, limit],
    queryFn: () =>
      fetchOperationsMembers({
        q: query!,
        page,
        limit,
      }),
    enabled: Boolean(query),
  });
};
