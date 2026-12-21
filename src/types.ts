import type { ServiceId } from './data';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'AED' | 'PKR' | 'INR' | 'CAD' | 'AUD';

export type PaymentStatus = 'Paid' | 'Pending' | 'Refunded';
export type TransactionType = 'Income' | 'Expense';
export type OrderStatus = 'Pending' | 'Processing' | 'Completed' | 'Cancelled';
export type CommissionStatus = 'Pending' | 'Earned' | 'Paid';
export type InquiryStatus = 'New' | 'In Review' | 'Replied' | 'Archived';
export type TicketStatus = 'Open' | 'In Progress' | 'Resolved';

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  notes: string;
  createdAt: string;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  commissionRate: number;
  commissionAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  notes: string;
  createdAt: string;
  completedAt?: string;
}

export interface FinancialTransaction {
  id: string;
  type: TransactionType;
  category: string;
  description: string;
  amount: number;
  status: PaymentStatus;
  date: string; // YYYY-MM-DD
  relatedOrderId?: string;
  relatedCommissionId?: string;
  createdAt: string;
}

export interface CommissionRecord {
  id: string;
  orderId: string;
  itemName: string;
  customerName: string;
  orderAmount: number;
  ratePercent: number;
  amount: number;
  status: CommissionStatus;
  recipient: string;
  createdAt: string;
  paidAt?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  email: string;
  department: string;
  commissionSplit: number;
  status: 'Active' | 'Inactive';
  createdAt: string;
}

export interface InquiryRecord {
  id: string;
  name: string;
  email: string;
  service: string;
  timeline: string;
  message: string;
  status: InquiryStatus;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  message: string;
  status: TicketStatus;
  createdAt: string;
}

export interface ManagedService {
  id: ServiceId | string;
  index: string;
  title: string;
  summary: string;
  startingPrice: number;
  active: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  read: boolean;
  createdAt: string;
}

export interface ActivityEntry {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface WorkspaceSettings {
  brandName: string;
  ownerName: string;
  email: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  currency: CurrencyCode;
  defaultCommissionRate: number;
  defaultRecipient: string;
  responseExpectation: string;
  serviceRegions: string;
  privacyNote: string;
}

export interface CustomerProfile {
  name: string;
  email: string;
  phone: string;
  company: string;
}

export interface PlatformState {
  version: number;
  settings: WorkspaceSettings;
  customerProfile: CustomerProfile;
  customers: Customer[];
  orders: Order[];
  transactions: FinancialTransaction[];
  commissions: CommissionRecord[];
  team: TeamMember[];
  inquiries: InquiryRecord[];
  tickets: SupportTicket[];
  services: ManagedService[];
  notifications: NotificationItem[];
  activity: ActivityEntry[];
}

export interface DashboardMetrics {
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  pendingIncome: number;
  totalCustomers: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  totalCommissions: number;
  earnedCommissions: number;
  pendingCommissions: number;
  paidCommissions: number;
  newInquiries: number;
  openTickets: number;
  unreadNotifications: number;
}

export interface MonthlyPoint {
  key: string; // YYYY-MM
  label: string;
  revenue: number;
  expenses: number;
  profit: number;
}
