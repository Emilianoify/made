/** An order waiting on the counter, without what it is worth. */
export interface DashboardPendingOrder {
  id: string;
  orderNumber: number;
  customerName: string | null;
  createdAt: string;
}

export interface AdminDashboardPendingOrder extends DashboardPendingOrder {
  total: number;
}

/** What any account sees: order counts only. */
export interface StaffDashboardSummary {
  pendingOrders: number;
  ordersToday: number;
  acceptedToday: number;
  recentPending: DashboardPendingOrder[];
}

/** The owner's copy adds the money. */
export interface AdminDashboardSummary extends StaffDashboardSummary {
  salesThisMonth: number;
  salesLastMonth: number;
  /** Null when last month sold nothing and there is nothing to compare with. */
  salesChangePct: number | null;
  recentPending: AdminDashboardPendingOrder[];
}

export type DashboardSummary = StaffDashboardSummary | AdminDashboardSummary;
