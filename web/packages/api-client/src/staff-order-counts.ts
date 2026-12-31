/* Orders in each state (GET /v1/staff/orders/counts); `open` is paid and not yet complete. */
import { z } from 'zod';

export const StaffOrderCountsSchema = z.object({
  pendingPayment: z.number().int(),
  placed: z.number().int(),
  inProgress: z.number().int(),
  completed: z.number().int(),
  cancelled: z.number().int(),
  open: z.number().int()
});
export type StaffOrderCounts = z.infer<typeof StaffOrderCountsSchema>;
