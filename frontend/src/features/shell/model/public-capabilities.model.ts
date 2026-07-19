'use client';

import { useQuery } from '@tanstack/react-query';
import { http, type StatusAggregateView } from '@/shared/api';

export interface PublicCapabilitiesVM {
  checkinEnabled: boolean;
}

export function usePublicCapabilities() {
  return useQuery({
    queryKey: ['public', 'status'],
    queryFn: () => http.get<StatusAggregateView>('/api/status'),
    select: (status): PublicCapabilitiesVM => ({
      checkinEnabled: status.checkin_enabled === true,
    }),
    staleTime: 60_000,
  });
}
