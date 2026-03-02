import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query';

export interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  lensId: string;
  lensSnapshot: {
    modelName: string;
    manufacturerName: string;
    dayPrice: string;
    mountType: string;
  };
  branchCode: string;
  startDate: string;
  endDate: string;
  totalPrice: string;
  status: string;
  createdAt: string;
}

export interface CreateOrderInput {
  customerName: string;
  customerEmail: string;
  lensId: string;
  branchCode: string;
  startDate: string;
  endDate: string;
}

const API_BASE = '/api';

async function fetchOrders(): Promise<Order[]> {
  const res = await fetch(`${API_BASE}/orders`);
  if (!res.ok) throw new Error('Failed to fetch orders');
  return res.json();
}

async function createOrder(input: CreateOrderInput): Promise<Order> {
  const res = await fetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error((error as any).error || 'Failed to create order');
  }
  return res.json();
}

async function cancelOrder(id: string): Promise<Order> {
  const res = await fetch(`${API_BASE}/orders/${id}/cancel`, {
    method: 'PATCH',
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error((error as any).error || 'Failed to cancel order');
  }
  return res.json();
}

export function useOrders() {
  return useQuery({
    queryKey: ['orders'],
    queryFn: fetchOrders,
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
  });
}

export function useCancelOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
  });
}
