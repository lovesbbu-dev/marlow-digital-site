import { AGENCY_CONFIG } from './config';
import { SERVICES } from './data';
import type {
  CommissionRecord,
  CurrencyCode,
  Customer,
  CustomerProfile,
  DashboardMetrics,
  FinancialTransaction,
  InquiryRecord,
  InquiryStatus,
  ManagedService,
  MonthlyPoint,
  Order,
  OrderStatus,
  PaymentStatus,
  PlatformState,
  SupportTicket,
  TeamMember,
  TicketStatus,
  TransactionType,
  WorkspaceSettings,
} from './types';

const STORAGE_KEY = 'marlow_digital_platform_v1';
const STATE_VERSION = 1;

export const CURRENCIES: Record<CurrencyCode, { symbol: string; label: string }> = {
  USD: { symbol: '$', label: 'USD — US Dollar' },
  EUR: { symbol: '€', label: 'EUR — Euro' },
  GBP: { symbol: '£', label: 'GBP — British Pound' },
  AED: { symbol: 'AED ', label: 'AED — UAE Dirham' },
  PKR: { symbol: 'Rs ', label: 'PKR — Pakistani Rupee' },
  INR: { symbol: '₹', label: 'INR — Indian Rupee' },
  CAD: { symbol: 'C$', label: 'CAD — Canadian Dollar' },
  AUD: { symbol: 'A$', label: 'AUD — Australian Dollar' },
};

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

function createInitialState(): PlatformState {
  return {
    version: STATE_VERSION,
    settings: {
      brandName: AGENCY_CONFIG.brandName,
      ownerName: 'Agency Owner',
      email: AGENCY_CONFIG.email,
      whatsappNumber: AGENCY_CONFIG.whatsappNumber,
      whatsappDisplay: AGENCY_CONFIG.whatsappDisplay,
      currency: 'USD',
      defaultCommissionRate: 10,
      defaultRecipient: 'Sales / Partner Pool',
      responseExpectation: AGENCY_CONFIG.responseExpectation,
      serviceRegions: AGENCY_CONFIG.serviceRegions,
      privacyNote:
        'Local Workspace Mode: all data stays strictly inside this browser via localStorage. No passwords are stored and no external cloud server is connected.',
    },
    customerProfile: {
      name: '',
      email: '',
      phone: '',
      company: '',
    },
    // Zero fake financial records, zero fake orders, zero fake customers!
    customers: [],
    orders: [],
    transactions: [],
    commissions: [],
    team: [],
    inquiries: [],
    tickets: [],
    services: SERVICES.map((s) => ({
      id: s.id,
      index: s.index,
      title: s.title,
      summary: s.summary,
      startingPrice: 0,
      active: true,
    })),
    notifications: [],
    activity: [],
  };
}

function sanitizeArray<T>(input: unknown): T[] {
  return Array.isArray(input) ? (input as T[]) : [];
}

function loadState(): PlatformState {
  const base = createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PlatformState> | null;
    if (!parsed || typeof parsed !== 'object') return base;

    return {
      version: STATE_VERSION,
      settings: {
        ...base.settings,
        ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
      },
      customerProfile: {
        ...base.customerProfile,
        ...(parsed.customerProfile && typeof parsed.customerProfile === 'object'
          ? parsed.customerProfile
          : {}),
      },
      customers: sanitizeArray<Customer>(parsed.customers),
      orders: sanitizeArray<Order>(parsed.orders),
      transactions: sanitizeArray<FinancialTransaction>(parsed.transactions),
      commissions: sanitizeArray<CommissionRecord>(parsed.commissions),
      team: sanitizeArray<TeamMember>(parsed.team),
      inquiries: sanitizeArray<InquiryRecord>(parsed.inquiries),
      tickets: sanitizeArray<SupportTicket>(parsed.tickets),
      services:
        Array.isArray(parsed.services) && parsed.services.length > 0
          ? (parsed.services as ManagedService[])
          : base.services,
      notifications: sanitizeArray(parsed.notifications),
      activity: sanitizeArray(parsed.activity),
    };
  } catch {
    return base;
  }
}

let state: PlatformState = loadState();
const listeners = new Set<() => void>();

function persist(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Handle storage quota or disabled localStorage gracefully
  }
  listeners.forEach((fn) => fn());
}

function pushActivity(action: string, detail: string): void {
  state.activity.unshift({
    id: uid('act'),
    action,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (state.activity.length > 150) {
    state.activity = state.activity.slice(0, 150);
  }
}

function pushNotification(title: string, detail: string): void {
  state.notifications.unshift({
    id: uid('ntf'),
    title,
    detail,
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (state.notifications.length > 60) {
    state.notifications = state.notifications.slice(0, 60);
  }
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getState(): PlatformState {
  return state;
}

export function getSettings(): WorkspaceSettings {
  return state.settings;
}

export function formatMoney(amount: number, currency: CurrencyCode = state.settings.currency): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(safe);
  } catch {
    const info = CURRENCIES[currency] ?? CURRENCIES.USD;
    return `${info.symbol}${safe.toFixed(2)}`;
  }
}

export function getEffectiveCommissionRate(overrideRate: number | null): number {
  if (overrideRate !== null && Number.isFinite(overrideRate)) {
    return Math.min(100, Math.max(0, overrideRate));
  }
  return Math.min(100, Math.max(0, state.settings.defaultCommissionRate));
}

export function computeMetrics(): DashboardMetrics {
  let totalRevenue = 0;
  let pendingIncome = 0;
  let totalExpenses = 0;

  for (const tx of state.transactions) {
    if (tx.type === 'Income') {
      if (tx.status === 'Paid') totalRevenue += tx.amount;
      else if (tx.status === 'Pending') pendingIncome += tx.amount;
    } else if (tx.type === 'Expense' && tx.status !== 'Refunded') {
      totalExpenses += tx.amount;
    }
  }

  let pendingOrders = 0;
  let completedOrders = 0;
  for (const order of state.orders) {
    if (order.status === 'Pending' || order.status === 'Processing') pendingOrders += 1;
    if (order.status === 'Completed') completedOrders += 1;
  }

  let earnedCommissions = 0;
  let pendingCommissions = 0;
  let paidCommissions = 0;
  for (const c of state.commissions) {
    if (c.status === 'Paid') paidCommissions += c.amount;
    else if (c.status === 'Earned') earnedCommissions += c.amount;
    else if (c.status === 'Pending') pendingCommissions += c.amount;
  }

  return {
    totalRevenue: roundMoney(totalRevenue),
    totalExpenses: roundMoney(totalExpenses),
    netProfit: roundMoney(totalRevenue - totalExpenses),
    pendingIncome: roundMoney(pendingIncome),
    totalCustomers: state.customers.length,
    totalOrders: state.orders.length,
    pendingOrders,
    completedOrders,
    totalCommissions: roundMoney(earnedCommissions + pendingCommissions + paidCommissions),
    earnedCommissions: roundMoney(earnedCommissions),
    pendingCommissions: roundMoney(pendingCommissions),
    paidCommissions: roundMoney(paidCommissions),
    newInquiries: state.inquiries.filter((i) => i.status === 'New').length,
    openTickets: state.tickets.filter((t) => t.status !== 'Resolved').length,
    unreadNotifications: state.notifications.filter((n) => !n.read).length,
  };
}

export function computeMonthlySeries(monthsCount = 6): MonthlyPoint[] {
  const now = new Date();
  const buckets = new Map<string, MonthlyPoint>();

  for (let i = monthsCount - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short' });
    buckets.set(key, { key, label, revenue: 0, expenses: 0, profit: 0 });
  }

  for (const tx of state.transactions) {
    const key = tx.date.slice(0, 7);
    const point = buckets.get(key);
    if (!point) continue;
    if (tx.type === 'Income' && tx.status === 'Paid') {
      point.revenue = roundMoney(point.revenue + tx.amount);
    } else if (tx.type === 'Expense' && tx.status !== 'Refunded') {
      point.expenses = roundMoney(point.expenses + tx.amount);
    }
    point.profit = roundMoney(point.revenue - point.expenses);
  }

  return Array.from(buckets.values());
}

export function computeYearlySummary(): MonthlyPoint[] {
  const years = new Map<string, MonthlyPoint>();
  for (const tx of state.transactions) {
    const key = tx.date.slice(0, 4);
    if (!key) continue;
    let point = years.get(key);
    if (!point) {
      point = { key, label: key, revenue: 0, expenses: 0, profit: 0 };
      years.set(key, point);
    }
    if (tx.type === 'Income' && tx.status === 'Paid') {
      point.revenue = roundMoney(point.revenue + tx.amount);
    } else if (tx.type === 'Expense' && tx.status !== 'Refunded') {
      point.expenses = roundMoney(point.expenses + tx.amount);
    }
    point.profit = roundMoney(point.revenue - point.expenses);
  }
  return Array.from(years.values()).sort((a, b) => a.key.localeCompare(b.key));
}

/* ============================================================================
   Customers CRUD
   ============================================================================ */


export function saveCustomer(input: {
  id?: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  notes: string;
}): Customer {
  if (input.id) {
    const idx = state.customers.findIndex((c) => c.id === input.id);
    if (idx !== -1) {
      const updated = {
        ...state.customers[idx],
        name: input.name.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        company: input.company.trim(),
        notes: input.notes.trim(),
      };
      state.customers[idx] = updated;
      pushActivity('Customer updated', updated.name);
      persist();
      return updated;
    }
  }

  const created: Customer = {
    id: uid('cus'),
    name: input.name.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    company: input.company.trim(),
    notes: input.notes.trim(),
    createdAt: new Date().toISOString(),
  };
  state.customers.unshift(created);
  pushActivity('Customer added', `${created.name} (${created.email})`);
  persist();
  return created;
}

export function deleteCustomer(customerId: string): void {
  const target = state.customers.find((c) => c.id === customerId);
  if (!target) return;
  state.customers = state.customers.filter((c) => c.id !== customerId);
  pushActivity('Customer removed', target.name);
  persist();
}

/* ============================================================================
   Orders + Automatic Income & Commission Synchronization
   ============================================================================ */
function ensureCustomerRecord(name: string, email: string, phone = '', company = ''): Customer {
  const norm = email.trim().toLowerCase();
  const existing = state.customers.find((c) => c.email.toLowerCase() === norm);
  if (existing) return existing;
  const created: Customer = {
    id: uid('cus'),
    name: name.trim(),
    email: email.trim(),
    phone: phone.trim(),
    company: company.trim(),
    notes: 'Added from order',
    createdAt: new Date().toISOString(),
  };
  state.customers.unshift(created);
  return created;
}

function syncOrderFinancials(order: Order): void {
  const existingTx = state.transactions.find((t) => t.relatedOrderId === order.id && t.type === 'Income');
  const existingComm = state.commissions.find((c) => c.orderId === order.id);

  if (order.status === 'Completed') {
    if (!existingTx) {
      state.transactions.unshift({
        id: uid('tx'),
        type: 'Income',
        category: 'Order Sale',
        description: `Order ${order.id.slice(-6).toUpperCase()}: ${order.itemName} × ${order.quantity} (${order.customerName})`,
        amount: order.totalAmount,
        status: 'Paid',
        date: todayIsoDate(),
        relatedOrderId: order.id,
        createdAt: new Date().toISOString(),
      });
    } else {
      existingTx.amount = order.totalAmount;
      existingTx.status = 'Paid';
    }

    if (!existingComm && order.commissionAmount > 0) {
      state.commissions.unshift({
        id: uid('com'),
        orderId: order.id,
        itemName: order.itemName,
        customerName: order.customerName,
        orderAmount: order.totalAmount,
        ratePercent: order.commissionRate,
        amount: order.commissionAmount,
        status: 'Earned',
        recipient: state.settings.defaultRecipient,
        createdAt: new Date().toISOString(),
      });
    } else if (existingComm && existingComm.status === 'Pending') {
      existingComm.status = 'Earned';
    }
  } else if (order.status === 'Cancelled') {
    if (existingTx) {
      existingTx.status = 'Refunded';
    }
    if (existingComm && existingComm.status !== 'Paid') {
      state.commissions = state.commissions.filter((c) => c.id !== existingComm.id);
    }
  } else {
    // Pending / Processing: keep pending commission preview synced if created
    if (existingComm && existingComm.status === 'Earned') {
      existingComm.status = 'Pending';
    }
  }
}

export function createOrder(input: {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  customerCompany?: string;
  itemName: string;
  unitPrice: number;
  quantity: number;
  commissionRate?: number | null;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  notes?: string;
}): Order | null {
  const itemName = input.itemName.trim();
  if (!itemName) return null;

  const qty = Math.max(1, Math.floor(input.quantity || 1));
  const unitPrice = roundMoney(Math.max(0, input.unitPrice || 0));
  const totalAmount = roundMoney(unitPrice * qty);
  const commissionRate = getEffectiveCommissionRate(input.commissionRate ?? null);
  const commissionAmount = roundMoney((totalAmount * commissionRate) / 100);
  const customer = ensureCustomerRecord(
    input.customerName,
    input.customerEmail,
    input.customerPhone,
    input.customerCompany
  );

  const status: OrderStatus = input.status ?? 'Pending';
  const order: Order = {
    id: uid('ord'),
    customerId: customer.id,
    customerName: customer.name,
    customerEmail: customer.email,
    itemName,
    quantity: qty,
    unitPrice,
    totalAmount,
    commissionRate,
    commissionAmount,
    status,
    paymentStatus: status === 'Completed' ? 'Paid' : input.paymentStatus ?? 'Pending',
    notes: (input.notes ?? '').trim(),
    createdAt: new Date().toISOString(),
    completedAt: status === 'Completed' ? new Date().toISOString() : undefined,
  };

  state.orders.unshift(order);
  syncOrderFinancials(order);

  pushActivity(
    'Order created',
    `${order.itemName} × ${order.quantity} for ${order.customerName} (${formatMoney(order.totalAmount)})`
  );
  if (status === 'Pending') {
    pushNotification(
      'New Order Pending',
      `${order.customerName} ordered ${order.itemName} (${formatMoney(order.totalAmount)}).`
    );
  }
  persist();
  return order;
}

export function updateOrderStatus(orderId: string, status: OrderStatus): void {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return;
  order.status = status;
  if (status === 'Completed') {
    order.paymentStatus = 'Paid';
    order.completedAt = new Date().toISOString();
  } else if (status === 'Cancelled') {
    order.paymentStatus = 'Refunded';
  } else {
    order.paymentStatus = 'Pending';
  }
  syncOrderFinancials(order);
  pushActivity(
    'Order status updated',
    `${order.itemName} (${order.customerName}) marked ${status}`
  );
  persist();
}

export function deleteOrder(orderId: string): void {
  const target = state.orders.find((o) => o.id === orderId);
  if (!target) return;
  state.orders = state.orders.filter((o) => o.id !== orderId);
  state.transactions = state.transactions.filter((t) => t.relatedOrderId !== orderId);
  state.commissions = state.commissions.filter((c) => c.orderId !== orderId);
  pushActivity('Order deleted', `${target.itemName} (${target.customerName})`);
  persist();
}

/* ============================================================================
   Transactions (Income / Expense Ledger)
   ============================================================================ */
export function addTransaction(input: {
  type: TransactionType;
  category: string;
  description: string;
  amount: number;
  status: PaymentStatus;
  date: string;
}): FinancialTransaction {
  const tx: FinancialTransaction = {
    id: uid('tx'),
    type: input.type,
    category: input.category.trim(),
    description: input.description.trim(),
    amount: roundMoney(Math.max(0, input.amount)),
    status: input.status,
    date: input.date || todayIsoDate(),
    createdAt: new Date().toISOString(),
  };
  state.transactions.unshift(tx);
  pushActivity(`${tx.type} recorded`, `${tx.description} (${formatMoney(tx.amount)})`);
  persist();
  return tx;
}

export function updateTransactionStatus(txId: string, status: PaymentStatus): void {
  const tx = state.transactions.find((t) => t.id === txId);
  if (!tx) return;
  tx.status = status;
  pushActivity('Payment status updated', `${tx.description} → ${status}`);
  persist();
}

export function deleteTransaction(txId: string): void {
  const tx = state.transactions.find((t) => t.id === txId);
  if (!tx) return;
  state.transactions = state.transactions.filter((t) => t.id !== txId);
  pushActivity('Transaction removed', `${tx.type}: ${tx.description}`);
  persist();
}

/* ============================================================================
   Commissions
   ============================================================================ */
export function markCommissionPaid(commissionId: string): void {
  const com = state.commissions.find((c) => c.id === commissionId);
  if (!com || com.status === 'Paid') return;
  com.status = 'Paid';
  com.paidAt = new Date().toISOString();

  // Log commission payout as an expense entry automatically so net profit stays accurate
  const existingExpense = state.transactions.find((t) => t.relatedCommissionId === com.id);
  if (!existingExpense) {
    state.transactions.unshift({
      id: uid('tx'),
      type: 'Expense',
      category: 'Commission Payout',
      description: `Commission paid for ${com.itemName} (${com.ratePercent}% · ${com.recipient})`,
      amount: com.amount,
      status: 'Paid',
      date: todayIsoDate(),
      relatedCommissionId: com.id,
      createdAt: new Date().toISOString(),
    });
  }

  pushActivity('Commission paid', `${formatMoney(com.amount)} to ${com.recipient}`);
  persist();
}

/* ============================================================================
   Team, Services, Inquiries, Support, Notifications, Profile & Settings
   ============================================================================ */
export function addTeamMember(input: Omit<TeamMember, 'id' | 'createdAt'>): TeamMember {
  const member: TeamMember = {
    ...input,
    id: uid('tm'),
    name: input.name.trim(),
    role: input.role.trim(),
    email: input.email.trim(),
    department: input.department.trim(),
    commissionSplit: Math.min(100, Math.max(0, input.commissionSplit || 0)),
    createdAt: new Date().toISOString(),
  };
  state.team.unshift(member);
  pushActivity('Team member added', `${member.name} — ${member.role}`);
  persist();
  return member;
}

export function deleteTeamMember(id: string): void {
  const target = state.team.find((m) => m.id === id);
  if (!target) return;
  state.team = state.team.filter((m) => m.id !== id);
  pushActivity('Team member removed', target.name);
  persist();
}

export function updateManagedService(id: string, updates: Partial<Pick<ManagedService, 'title' | 'summary' | 'startingPrice' | 'active'>>): void {
  const svc = state.services.find((s) => s.id === id);
  if (!svc) return;
  Object.assign(svc, updates);
  if (typeof updates.startingPrice === 'number') {
    svc.startingPrice = roundMoney(Math.max(0, updates.startingPrice));
  }
  pushActivity('Service updated', svc.title);
  persist();
}

export function addInquiry(input: {
  name: string;
  email: string;
  service: string;
  timeline: string;
  message: string;
}): InquiryRecord {
  const inquiry: InquiryRecord = {
    id: uid('inq'),
    name: input.name.trim(),
    email: input.email.trim(),
    service: input.service.trim(),
    timeline: input.timeline.trim() || 'Flexible',
    message: input.message.trim(),
    status: 'New',
    createdAt: new Date().toISOString(),
  };
  state.inquiries.unshift(inquiry);
  pushNotification('New Project Inquiry', `${inquiry.name} inquired about ${inquiry.service}.`);
  pushActivity('Inquiry received', `${inquiry.name} (${inquiry.service})`);
  persist();
  return inquiry;
}

export function updateInquiryStatus(id: string, status: InquiryStatus): void {
  const inq = state.inquiries.find((i) => i.id === id);
  if (!inq) return;
  inq.status = status;
  pushActivity('Inquiry updated', `${inq.name} → ${status}`);
  persist();
}

export function deleteInquiry(id: string): void {
  state.inquiries = state.inquiries.filter((i) => i.id !== id);
  persist();
}

export function addSupportTicket(input: {
  customerName: string;
  customerEmail: string;
  subject: string;
  message: string;
}): SupportTicket {
  const ticket: SupportTicket = {
    id: uid('tkt'),
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim(),
    subject: input.subject.trim(),
    message: input.message.trim(),
    status: 'Open',
    createdAt: new Date().toISOString(),
  };
  state.tickets.unshift(ticket);
  pushNotification('Support Request', `${ticket.customerName}: ${ticket.subject}`);
  pushActivity('Support ticket opened', ticket.subject);
  persist();
  return ticket;
}

export function updateTicketStatus(id: string, status: TicketStatus): void {
  const ticket = state.tickets.find((t) => t.id === id);
  if (!ticket) return;
  ticket.status = status;
  pushActivity('Ticket status updated', `${ticket.subject} → ${status}`);
  persist();
}

export function markAllNotificationsRead(): void {
  state.notifications.forEach((n) => {
    n.read = true;
  });
  persist();
}

export function clearNotifications(): void {
  state.notifications = [];
  persist();
}

export function updateSettings(partial: Partial<WorkspaceSettings>): void {
  state.settings = {
    ...state.settings,
    ...partial,
  };
  if (Number.isFinite(state.settings.defaultCommissionRate)) {
    state.settings.defaultCommissionRate = Math.min(100, Math.max(0, state.settings.defaultCommissionRate));
  }
  pushActivity('Settings saved', 'Website & workspace preferences updated');
  persist();
}

export function updateCustomerProfile(profile: CustomerProfile): void {
  state.customerProfile = {
    name: profile.name.trim(),
    email: profile.email.trim(),
    phone: profile.phone.trim(),
    company: profile.company.trim(),
  };
  persist();
}

/* ============================================================================
   CSV & JSON Exports / Import / Reset
   ============================================================================ */
function csvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportFinancialCsv(): void {
  const header = ['Date', 'Type', 'Category', 'Description', 'Amount', 'Currency', 'Status'];
  const rows = state.transactions.map((t) => [
    t.date,
    t.type,
    t.category,
    t.description,
    t.amount.toFixed(2),
    state.settings.currency,
    t.status,
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
  downloadFile(`marlow-digital-finance-${todayIsoDate()}.csv`, csv, 'text/csv;charset=utf-8;');
  pushActivity('Report exported', 'Financial transactions CSV downloaded');
  persist();
}

export function exportCommissionsCsv(): void {
  const header = ['Created', 'Order ID', 'Item', 'Customer', 'Order Amount', 'Rate %', 'Commission', 'Currency', 'Recipient', 'Status'];
  const rows = state.commissions.map((c) => [
    c.createdAt.slice(0, 10),
    c.orderId,
    c.itemName,
    c.customerName,
    c.orderAmount.toFixed(2),
    c.ratePercent.toFixed(2),
    c.amount.toFixed(2),
    state.settings.currency,
    c.recipient,
    c.status,
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
  downloadFile(`marlow-digital-commissions-${todayIsoDate()}.csv`, csv, 'text/csv;charset=utf-8;');
  pushActivity('Report exported', 'Commissions CSV downloaded');
  persist();
}

export function exportJsonBackup(): void {
  downloadFile(
    `marlow-digital-backup-${todayIsoDate()}.json`,
    JSON.stringify(state, null, 2),
    'application/json'
  );
  pushActivity('Backup exported', 'Full workspace JSON backup downloaded');
  persist();
}

export function importJsonBackup(jsonText: string): { ok: boolean; message: string } {
  try {
    const parsed = JSON.parse(jsonText) as Partial<PlatformState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.settings) {
      return { ok: false, message: 'Invalid backup file format.' };
    }
    const base = createInitialState();
    state = {
      version: STATE_VERSION,
      settings: { ...base.settings, ...parsed.settings },
      customerProfile: { ...base.customerProfile, ...(parsed.customerProfile ?? {}) },
      customers: sanitizeArray(parsed.customers),
      orders: sanitizeArray(parsed.orders),
      transactions: sanitizeArray(parsed.transactions),
      commissions: sanitizeArray(parsed.commissions),
      team: sanitizeArray(parsed.team),
      inquiries: sanitizeArray(parsed.inquiries),
      tickets: sanitizeArray(parsed.tickets),
      services: Array.isArray(parsed.services) && parsed.services.length > 0 ? parsed.services : base.services,
      notifications: sanitizeArray(parsed.notifications),
      activity: sanitizeArray(parsed.activity),
    };
    pushActivity('Backup imported', 'Workspace data restored from JSON file');
    persist();
    return { ok: true, message: 'Backup restored successfully.' };
  } catch {
    return { ok: false, message: 'Could not parse JSON backup file.' };
  }
}

export function resetAllLocalData(): void {
  state = createInitialState();
  persist();
}
