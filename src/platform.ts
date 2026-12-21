import { buildMailtoUrl } from './config';
import {
  CURRENCIES,
  addTeamMember,
  addTransaction,
  clearNotifications,
  computeMetrics,
  computeMonthlySeries,
  computeYearlySummary,
  createOrder,
  deleteCustomer,
  deleteInquiry,
  deleteOrder,
  deleteTeamMember,
  deleteTransaction,
  exportCommissionsCsv,
  exportFinancialCsv,
  exportJsonBackup,
  formatMoney,
  getState,
  importJsonBackup,
  markAllNotificationsRead,
  markCommissionPaid,
  resetAllLocalData,
  saveCustomer,
  subscribe,
  updateInquiryStatus,
  updateManagedService,
  updateOrderStatus,
  updateSettings,
  updateTicketStatus,
  updateTransactionStatus,
} from './store';
import type {
  CurrencyCode,
  InquiryStatus,
  OrderStatus,
  PaymentStatus,
  TicketStatus,
  TransactionType,
} from './types';

type OwnerTab =
  | 'overview'
  | 'finance'
  | 'orders'
  | 'commissions'
  | 'customers'
  | 'inquiries'
  | 'services'
  | 'activity'
  | 'settings';

let isOpen = false;
let ownerTab: OwnerTab = 'overview';
let txTypeFilter: 'all' | TransactionType = 'all';
let onSettingsChanged: (() => void) | null = null;
let confirmAction: (() => void) | null = null;

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function showToast(message: string, isError = false): void {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast${isError ? ' toast-error' : ''}`;
  el.textContent = message;
  root.appendChild(el);
  window.setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 180ms ease';
    window.setTimeout(() => el.remove(), 200);
  }, 2800);
}

function openConfirm(title: string, message: string, onConfirm: () => void): void {
  const modal = document.getElementById('confirm-modal');
  const titleEl = document.getElementById('confirm-modal-title');
  const msgEl = document.getElementById('confirm-modal-message');
  if (!modal || !titleEl || !msgEl) return;
  titleEl.textContent = title;
  msgEl.textContent = message;
  confirmAction = onConfirm;
  modal.hidden = false;
  document.body.classList.add('modal-open');
}

function closeConfirm(): void {
  const modal = document.getElementById('confirm-modal');
  if (modal) modal.hidden = true;
  confirmAction = null;
  if (!isOpen && document.getElementById('ws-modal')?.hidden !== false) {
    document.body.classList.remove('modal-open');
  }
}

function openWsModal(html: string): void {
  const modal = document.getElementById('ws-modal');
  const content = document.getElementById('ws-modal-content');
  if (!modal || !content) return;
  content.innerHTML = html;
  modal.hidden = false;
  document.body.classList.add('modal-open');
  modal.querySelector<HTMLElement>('input, select, textarea, .modal-close')?.focus();
}

function closeWsModal(): void {
  const modal = document.getElementById('ws-modal');
  if (modal) modal.hidden = true;
  if (!isOpen && document.getElementById('confirm-modal')?.hidden !== false) {
    document.body.classList.remove('modal-open');
  }
}

function statusClass(status: string): string {
  switch (status) {
    case 'Paid':
    case 'Completed':
    case 'Active':
    case 'Resolved':
    case 'Replied':
      return 'ok';
    case 'Pending':
    case 'Processing':
    case 'Earned':
    case 'Open':
    case 'New':
    case 'In Progress':
    case 'In Review':
      return 'warn';
    case 'Cancelled':
    case 'Refunded':
    case 'Out of Stock':
      return 'err';
    default:
      return 'muted';
  }
}

function buildMonthlyChartSvg(): string {
  const series = computeMonthlySeries(6);
  const maxVal = Math.max(100, ...series.map((p) => Math.max(p.revenue, p.expenses)));
  const w = 560;
  const h = 210;
  const padL = 54;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slotW = plotW / series.length;
  const barW = Math.min(24, slotW * 0.3);

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const y = padT + plotH * (1 - ratio);
      const val = Math.round(maxVal * ratio);
      return `
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="rgba(232,240,235,0.09)" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#829689" font-family="JetBrains Mono, monospace" font-size="10">${esc(val)}</text>
      `;
    })
    .join('');

  const bars = series
    .map((p, idx) => {
      const cx = padL + slotW * idx + slotW / 2;
      const revH = (p.revenue / maxVal) * plotH;
      const expH = (p.expenses / maxVal) * plotH;
      const revY = padT + plotH - revH;
      const expY = padT + plotH - expH;
      return `
        <g>
          <rect x="${cx - barW - 2}" y="${revY}" width="${barW}" height="${Math.max(revH, p.revenue > 0 ? 3 : 1)}" rx="2" fill="#10b981">
            <title>${esc(p.label)} Revenue: ${esc(formatMoney(p.revenue))}</title>
          </rect>
          <rect x="${cx + 2}" y="${expY}" width="${barW}" height="${Math.max(expH, p.expenses > 0 ? 3 : 1)}" rx="2" fill="rgba(232,240,235,0.28)">
            <title>${esc(p.label)} Expenses: ${esc(formatMoney(p.expenses))}</title>
          </rect>
          <text x="${cx}" y="${h - 12}" text-anchor="middle" fill="#b0c0b6" font-family="DM Sans, sans-serif" font-size="11">${esc(p.label)}</text>
        </g>
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="6-month revenue versus expenses bar chart">${gridLines}${bars}</svg>`;
}

function renderOwnerOverview(): string {
  const m = computeMetrics();
  const st = getState();
  const yearly = computeYearlySummary();

  const recentActivity = st.activity.slice(0, 6);
  const activityHtml =
    recentActivity.length === 0
      ? `<div class="ws-empty"><h4>No activity yet</h4><p>Record income, create an order, or submit an inquiry on the website to see real-time updates here.</p></div>`
      : `<div class="ws-list">${recentActivity
          .map(
            (a) => `
          <div class="ws-list-item">
            <div><strong>${esc(a.action)}</strong><p>${esc(a.detail)}</p></div>
            <span class="ws-list-time">${esc(fmtDateTime(a.createdAt))}</span>
          </div>`
          )
          .join('')}</div>`;

  const yearlyHtml =
    yearly.length === 0
      ? `<p class="ws-panel-sub">No recorded transactions yet. Totals calculate automatically once you add income or expenses.</p>`
      : `<div class="ws-table-wrap"><table class="ws-table"><thead><tr><th>Year</th><th>Revenue</th><th>Expenses</th><th>Net Profit</th></tr></thead><tbody>${yearly
          .map(
            (y) => `
          <tr>
            <td><strong>${esc(y.label)}</strong></td>
            <td class="num">${esc(formatMoney(y.revenue))}</td>
            <td class="num">${esc(formatMoney(y.expenses))}</td>
            <td class="num"><span class="ws-status-text ${y.profit >= 0 ? 'ok' : 'err'}">${esc(formatMoney(y.profit))}</span></td>
          </tr>`
          )
          .join('')}</tbody></table></div>`;

  return `
    <div class="ws-view">
      <div class="ws-page-head">
        <div>
          <h2 class="ws-page-title">Owner Dashboard</h2>
          <p class="ws-page-sub">Live business totals calculated exclusively from your recorded entries (${esc(st.settings.currency)}).</p>
        </div>
        <div class="ws-head-actions">
          <button type="button" class="btn btn-outline btn-sm" data-ws-action="new-tx">+ Record Entry</button>
          <button type="button" class="btn btn-primary btn-sm" data-ws-action="new-order">+ Create Order</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Total Revenue</div>
          <div class="kpi-value accent">${esc(formatMoney(m.totalRevenue))}</div>
          <div class="kpi-sub">Pending: ${esc(formatMoney(m.pendingIncome))}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Expenses</div>
          <div class="kpi-value">${esc(formatMoney(m.totalExpenses))}</div>
          <div class="kpi-sub">Includes paid commissions</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Net Profit</div>
          <div class="kpi-value ${m.netProfit < 0 ? 'negative' : 'accent'}">${esc(formatMoney(m.netProfit))}</div>
          <div class="kpi-sub">Revenue minus expenses</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Commissions</div>
          <div class="kpi-value">${esc(formatMoney(m.totalCommissions))}</div>
          <div class="kpi-sub">Paid: ${esc(formatMoney(m.paidCommissions))}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Customers</div>
          <div class="kpi-value">${m.totalCustomers}</div>
          <div class="kpi-sub">Recorded profiles</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Orders</div>
          <div class="kpi-value">${m.totalOrders}</div>
          <div class="kpi-sub">${m.completedOrders} completed</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Pending Orders</div>
          <div class="kpi-value">${m.pendingOrders}</div>
          <div class="kpi-sub">Active fulfillment</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">New Inquiries</div>
          <div class="kpi-value">${m.newInquiries}</div>
          <div class="kpi-sub">${m.openTickets} open support tickets</div>
        </div>
      </div>

      <div class="ws-grid-2">
        <div class="ws-panel">
          <div class="ws-panel-head">
            <div>
              <h3 class="ws-panel-title">Monthly Revenue &amp; Expenses</h3>
              <p class="ws-panel-sub">Last 6 months in ${esc(st.settings.currency)}</p>
            </div>
            <button type="button" class="btn-inline" data-ws-action="export-finance">Download CSV</button>
          </div>
          <div class="chart-wrap">${buildMonthlyChartSvg()}</div>
          <div class="chart-legend">
            <span class="legend-item"><span class="legend-swatch" style="background:#10b981"></span>Revenue (Paid)</span>
            <span class="legend-item"><span class="legend-swatch" style="background:rgba(232,240,235,0.28)"></span>Expenses</span>
          </div>
        </div>

        <div class="ws-panel">
          <div class="ws-panel-head">
            <div>
              <h3 class="ws-panel-title">Yearly Financial Summary</h3>
              <p class="ws-panel-sub">Profit &amp; loss rollup</p>
            </div>
          </div>
          ${yearlyHtml}
        </div>
      </div>

      <div class="ws-panel">
        <div class="ws-panel-head">
          <h3 class="ws-panel-title">Recent Activity</h3>
          <button type="button" class="btn-inline" data-owner-tab="activity">View all</button>
        </div>
        ${activityHtml}
      </div>
    </div>
  `;
}

function renderOwnerFinance(): string {
  const st = getState();
  const m = computeMetrics();
  const list = txTypeFilter === 'all' ? st.transactions : st.transactions.filter((t) => t.type === txTypeFilter);

  const tableHtml =
    list.length === 0
      ? `<div class="ws-empty"><h4>No financial transactions recorded</h4><p>Add real income or expense entries to calculate profit and loss and export monthly CSV reports.</p><button type="button" class="btn btn-primary btn-sm" data-ws-action="new-tx">+ Record Transaction</button></div>`
      : `<div class="ws-table-wrap"><table class="ws-table"><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>${list
          .map(
            (t) => `
          <tr>
            <td class="num">${esc(t.date)}</td>
            <td><span class="ws-status-text ${t.type === 'Income' ? 'ok' : 'muted'}">${esc(t.type)}</span></td>
            <td>${esc(t.category)}</td>
            <td><strong>${esc(t.description)}</strong></td>
            <td class="num">${t.type === 'Expense' ? '-' : ''}${esc(formatMoney(t.amount))}</td>
            <td>
              <select class="ws-inline-select" data-tx-status="${esc(t.id)}" aria-label="Payment status">
                ${(['Paid', 'Pending', 'Refunded'] as PaymentStatus[])
                  .map((s) => `<option value="${s}"${t.status === s ? ' selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </td>
            <td><button type="button" class="btn-inline" data-delete-tx="${esc(t.id)}">Delete</button></td>
          </tr>`
          )
          .join('')}</tbody></table></div>`;

  return `
    <div class="ws-view">
      <div class="ws-page-head">
        <div>
          <h2 class="ws-page-title">Finance Management</h2>
          <p class="ws-page-sub">Track real income, expenses, payment statuses, profit &amp; loss, and CSV reports.</p>
        </div>
        <div class="ws-head-actions">
          <button type="button" class="btn btn-outline btn-sm" data-ws-action="export-finance">Export CSV Report</button>
          <button type="button" class="btn btn-primary btn-sm" data-ws-action="new-tx">+ Add Transaction</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Paid Income</div><div class="kpi-value accent">${esc(formatMoney(m.totalRevenue))}</div></div>
        <div class="kpi-card"><div class="kpi-label">Pending Income</div><div class="kpi-value">${esc(formatMoney(m.pendingIncome))}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Expenses</div><div class="kpi-value">${esc(formatMoney(m.totalExpenses))}</div></div>
        <div class="kpi-card"><div class="kpi-label">Net Profit / Loss</div><div class="kpi-value ${m.netProfit < 0 ? 'negative' : 'accent'}">${esc(formatMoney(m.netProfit))}</div></div>
      </div>

      <div class="ws-panel">
        <div class="ws-panel-head">
          <h3 class="ws-panel-title">Transaction History</h3>
          <div class="filter-bar">
            <button type="button" class="filter-btn${txTypeFilter === 'all' ? ' active' : ''}" data-tx-filter="all">All</button>
            <button type="button" class="filter-btn${txTypeFilter === 'Income' ? ' active' : ''}" data-tx-filter="Income">Income</button>
            <button type="button" class="filter-btn${txTypeFilter === 'Expense' ? ' active' : ''}" data-tx-filter="Expense">Expenses</button>
          </div>
        </div>
        ${tableHtml}
      </div>
    </div>
  `;
}

function renderOwnerOrders(): string {
  const st = getState();
  const tableHtml =
    st.orders.length === 0
      ? `<div class="ws-empty"><h4>No orders yet</h4><p>Create an order here to track client projects. Completing an order automatically logs revenue and calculates commission.</p><button type="button" class="btn btn-primary btn-sm" data-ws-action="new-order">+ Create Order</button></div>`
      : `<div class="ws-table-wrap"><table class="ws-table"><thead><tr><th>Order</th><th>Customer</th><th>Item / Project</th><th>Qty</th><th>Total</th><th>Commission</th><th>Status</th><th>Action</th></tr></thead><tbody>${st.orders
          .map(
            (o) => `
          <tr>
            <td class="num">${esc(o.id.slice(-6).toUpperCase())}</td>
            <td><strong>${esc(o.customerName)}</strong><br><span class="ws-panel-sub">${esc(o.customerEmail)}</span></td>
            <td>${esc(o.itemName)}</td>
            <td class="num">${o.quantity}</td>
            <td class="num">${esc(formatMoney(o.totalAmount))}</td>
            <td class="num">${esc(formatMoney(o.commissionAmount))} (${o.commissionRate}%)</td>
            <td>
              <select class="ws-inline-select" data-order-status="${esc(o.id)}" aria-label="Order status">
                ${(['Pending', 'Processing', 'Completed', 'Cancelled'] as OrderStatus[])
                  .map((s) => `<option value="${s}"${o.status === s ? ' selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </td>
            <td><button type="button" class="btn-inline" data-delete-order="${esc(o.id)}">Delete</button></td>
          </tr>`
          )
          .join('')}</tbody></table></div>`;

  return `
    <div class="ws-view">
      <div class="ws-page-head">
        <div>
          <h2 class="ws-page-title">Orders Management</h2>
          <p class="ws-page-sub">Marking an order Completed automatically records paid income and earned commission.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-ws-action="new-order">+ Create Order</button>
      </div>
      <div class="ws-panel">${tableHtml}</div>
    </div>
  `;
}

function renderOwnerCommissions(): string {
  const st = getState();
  const m = computeMetrics();

  const tableHtml =
    st.commissions.length === 0
      ? `<div class="ws-empty"><h4>No commissions generated yet</h4><p>Commissions are calculated automatically whenever an order is marked Completed using the order override rate or your global default (${st.settings.defaultCommissionRate}%).</p></div>`
      : `<div class="ws-table-wrap"><table class="ws-table"><thead><tr><th>Date</th><th>Order</th><th>Item / Project</th><th>Recipient</th><th>Order Total</th><th>Rate</th><th>Commission</th><th>Status</th><th>Action</th></tr></thead><tbody>${st.commissions
          .map(
            (c) => `
          <tr>
            <td class="num">${esc(fmtDate(c.createdAt))}</td>
            <td class="num">${esc(c.orderId.slice(-6).toUpperCase())}</td>
            <td><strong>${esc(c.itemName)}</strong></td>
            <td>${esc(c.recipient)}</td>
            <td class="num">${esc(formatMoney(c.orderAmount))}</td>
            <td class="num">${c.ratePercent}%</td>
            <td class="num"><strong>${esc(formatMoney(c.amount))}</strong></td>
            <td><span class="ws-status-text ${statusClass(c.status)}">${esc(c.status)}</span></td>
            <td>${
              c.status !== 'Paid'
                ? `<button type="button" class="btn btn-outline btn-xs" data-pay-commission="${esc(c.id)}">Mark Paid</button>`
                : `<span class="ws-panel-sub">${esc(fmtDate(c.paidAt ?? ''))}</span>`
            }</td>
          </tr>`
          )
          .join('')}</tbody></table></div>`;

  return `
    <div class="ws-view">
      <div class="ws-page-head">
        <div>
          <h2 class="ws-page-title">Commission System</h2>
          <p class="ws-page-sub">Automatic commission calculation from completed orders with payout tracking.</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" data-ws-action="export-commissions">Export Commissions CSV</button>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Default Rate</div><div class="kpi-value accent">${st.settings.defaultCommissionRate}%</div></div>
        <div class="kpi-card"><div class="kpi-label">Earned (Unpaid)</div><div class="kpi-value">${esc(formatMoney(m.earnedCommissions))}</div></div>
        <div class="kpi-card"><div class="kpi-label">Pending</div><div class="kpi-value">${esc(formatMoney(m.pendingCommissions))}</div></div>
        <div class="kpi-card"><div class="kpi-label">Paid Out</div><div class="kpi-value accent">${esc(formatMoney(m.paidCommissions))}</div></div>
      </div>

      <div class="ws-panel">
        <h3 class="ws-panel-title" style="margin-bottom:14px;">Global Commission Settings</h3>
        <form id="ws-commission-settings-form" class="ws-form-grid cols-2">
          <div class="form-field">
            <label for="ws-default-rate">Default Commission Rate (%)</label>
            <input type="number" id="ws-default-rate" min="0" max="100" step="0.5" value="${st.settings.defaultCommissionRate}" required />
          </div>
          <div class="form-field">
            <label for="ws-default-recipient">Default Recipient / Pool</label>
            <input type="text" id="ws-default-recipient" value="${esc(st.settings.defaultRecipient)}" required />
          </div>
          <div><button type="submit" class="btn btn-primary btn-sm">Save Commission Settings</button></div>
        </form>
      </div>

      <div class="ws-panel">
        <h3 class="ws-panel-title" style="margin-bottom:14px;">Commission History</h3>
        ${tableHtml}
      </div>
    </div>
  `;
}

function renderOwnerCustomersTeam(): string {
  const st = getState();
  const customersHtml =
    st.customers.length === 0
      ? `<div class="ws-empty"><h4>No customers recorded</h4><p>Add customers manually or they will be created automatically when orders are placed.</p></div>`
      : `<div class="ws-table-wrap"><table class="ws-table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Company</th><th>Orders</th><th>Action</th></tr></thead><tbody>${st.customers
          .map((c) => {
            const count = st.orders.filter((o) => o.customerId === c.id || o.customerEmail.toLowerCase() === c.email.toLowerCase()).length;
            return `
            <tr>
              <td><strong>${esc(c.name)}</strong></td>
              <td>${esc(c.email)}</td>
              <td>${esc(c.phone || '—')}</td>
              <td>${esc(c.company || '—')}</td>
              <td class="num">${count}</td>
              <td><button type="button" class="btn-inline" data-delete-customer="${esc(c.id)}">Remove</button></td>
            </tr>`;
          })
          .join('')}</tbody></table></div>`;

  const teamHtml =
    st.team.length === 0
      ? `<div class="ws-empty"><h4>No team members added</h4><p>Add specialists, editors, developers, or sales partners along with commission splits.</p></div>`
      : `<div class="ws-table-wrap"><table class="ws-table"><thead><tr><th>Name</th><th>Role</th><th>Department</th><th>Email</th><th>Split %</th><th>Action</th></tr></thead><tbody>${st.team
          .map(
            (tm) => `
          <tr>
            <td><strong>${esc(tm.name)}</strong></td>
            <td>${esc(tm.role)}</td>
            <td>${esc(tm.department)}</td>
            <td>${esc(tm.email)}</td>
            <td class="num">${tm.commissionSplit}%</td>
            <td><button type="button" class="btn-inline" data-delete-team="${esc(tm.id)}">Remove</button></td>
          </tr>`
          )
          .join('')}</tbody></table></div>`;

  return `
    <div class="ws-view">
      <div class="ws-page-head">
        <div>
          <h2 class="ws-page-title">Customers &amp; Team</h2>
          <p class="ws-page-sub">Manage client records and internal team collaborators.</p>
        </div>
        <div class="ws-head-actions">
          <button type="button" class="btn btn-outline btn-sm" data-ws-action="new-team">+ Add Team Member</button>
          <button type="button" class="btn btn-primary btn-sm" data-ws-action="new-customer">+ Add Customer</button>
        </div>
      </div>
      <div class="ws-panel"><h3 class="ws-panel-title" style="margin-bottom:14px;">Customer Directory</h3>${customersHtml}</div>
      <div class="ws-panel"><h3 class="ws-panel-title" style="margin-bottom:14px;">Team Members</h3>${teamHtml}</div>
    </div>
  `;
}

function renderOwnerInquiries(): string {
  const st = getState();
  const inqHtml =
    st.inquiries.length === 0
      ? `<div class="ws-empty"><h4>No project inquiries yet</h4><p>Whenever someone prepares an inquiry through your public website Contact Form, it will appear right here for follow-up.</p></div>`
      : `<div class="ws-list">${st.inquiries
          .map(
            (inq) => `
          <div class="ws-list-item">
            <div style="flex:1;min-width:220px;">
              <strong>${esc(inq.name)} · ${esc(inq.service)}</strong>
              <p>${esc(inq.email)} · Timeline: ${esc(inq.timeline)}</p>
              <p style="margin-top:6px;color:var(--text-primary);">${esc(inq.message)}</p>
            </div>
            <div class="ws-row-actions">
              <select class="ws-inline-select" data-inq-status="${esc(inq.id)}" aria-label="Inquiry status">
                ${(['New', 'In Review', 'Replied', 'Archived'] as InquiryStatus[])
                  .map((s) => `<option value="${s}"${inq.status === s ? ' selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
              <a class="btn btn-outline btn-xs" href="${buildMailtoUrl(`Re: ${inq.service}`, `Hello ${inq.name},\n\n`)}">Email</a>
              <button type="button" class="btn-inline" data-delete-inq="${esc(inq.id)}">Remove</button>
            </div>
          </div>`
          )
          .join('')}</div>`;

  const ticketHtml =
    st.tickets.length === 0
      ? `<div class="ws-empty"><h4>No support requests</h4><p>Support requests tracked in this workspace appear here.</p></div>`
      : `<div class="ws-list">${st.tickets
          .map(
            (t) => `
          <div class="ws-list-item">
            <div style="flex:1;min-width:220px;">
              <strong>${esc(t.subject)}</strong>
              <p>${esc(t.customerName)} (${esc(t.customerEmail)})</p>
              <p style="margin-top:6px;color:var(--text-primary);">${esc(t.message)}</p>
            </div>
            <div class="ws-row-actions">
              <select class="ws-inline-select" data-ticket-status="${esc(t.id)}" aria-label="Ticket status">
                ${(['Open', 'In Progress', 'Resolved'] as TicketStatus[])
                  .map((s) => `<option value="${s}"${t.status === s ? ' selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </div>
          </div>`
          )
          .join('')}</div>`;

  return `
    <div class="ws-view">
      <div class="ws-page-head">
        <div>
          <h2 class="ws-page-title">Messages, Inquiries &amp; Support</h2>
          <p class="ws-page-sub">Manage contact form submissions and customer support tickets.</p>
        </div>
      </div>
      <div class="ws-panel"><h3 class="ws-panel-title" style="margin-bottom:14px;">Website Inquiries</h3>${inqHtml}</div>
      <div class="ws-panel"><h3 class="ws-panel-title" style="margin-bottom:14px;">Customer Support Queue</h3>${ticketHtml}</div>
    </div>
  `;
}

function renderOwnerServices(): string {
  const st = getState();
  return `
    <div class="ws-view">
      <div class="ws-page-head">
        <div>
          <h2 class="ws-page-title">Services Management</h2>
          <p class="ws-page-sub">Manage starting rates and active status for your 7 core agency disciplines.</p>
        </div>
      </div>
      <div class="ws-panel">
        <div class="ws-table-wrap">
          <table class="ws-table">
            <thead><tr><th>#</th><th>Service</th><th>Starting Price (${esc(st.settings.currency)})</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              ${st.services
                .map(
                  (svc) => `
                <tr>
                  <td class="num">${esc(svc.index)}</td>
                  <td><strong>${esc(svc.title)}</strong><br><span class="ws-panel-sub">${esc(svc.summary)}</span></td>
                  <td class="num">${svc.startingPrice > 0 ? esc(formatMoney(svc.startingPrice)) : 'Custom quote'}</td>
                  <td><span class="ws-status-text ${svc.active ? 'ok' : 'muted'}">${svc.active ? 'Active' : 'Paused'}</span></td>
                  <td><button type="button" class="btn btn-outline btn-xs" data-edit-service="${esc(svc.id)}">Edit</button></td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderOwnerActivity(): string {
  const st = getState();
  const notifHtml =
    st.notifications.length === 0
      ? `<div class="ws-empty"><h4>All caught up</h4><p>Notifications for new inquiries, orders, and support requests appear here.</p></div>`
      : `<div class="ws-list">${st.notifications
          .map(
            (n) => `
          <div class="ws-list-item${n.read ? '' : ' unread'}">
            <div><strong>${esc(n.title)}${n.read ? '' : ' · New'}</strong><p>${esc(n.detail)}</p></div>
            <span class="ws-list-time">${esc(fmtDateTime(n.createdAt))}</span>
          </div>`
          )
          .join('')}</div>`;

  const actHtml =
    st.activity.length === 0
      ? `<div class="ws-empty"><h4>No activity logged yet</h4><p>Actions taken in the workspace are automatically recorded here.</p></div>`
      : `<div class="ws-list">${st.activity
          .map(
            (a) => `
          <div class="ws-list-item">
            <div><strong>${esc(a.action)}</strong><p>${esc(a.detail)}</p></div>
            <span class="ws-list-time">${esc(fmtDateTime(a.createdAt))}</span>
          </div>`
          )
          .join('')}</div>`;

  return `
    <div class="ws-view">
      <div class="ws-page-head">
        <div>
          <h2 class="ws-page-title">Notifications &amp; Activity History</h2>
          <p class="ws-page-sub">Audit log of workspace actions and incoming alerts.</p>
        </div>
        <div class="ws-head-actions">
          <button type="button" class="btn btn-outline btn-sm" data-ws-action="mark-read">Mark All Read</button>
          <button type="button" class="btn btn-outline btn-sm" data-ws-action="clear-notifs">Clear Alerts</button>
        </div>
      </div>
      <div class="ws-panel"><h3 class="ws-panel-title" style="margin-bottom:14px;">Notifications</h3>${notifHtml}</div>
      <div class="ws-panel"><h3 class="ws-panel-title" style="margin-bottom:14px;">Activity Log</h3>${actHtml}</div>
    </div>
  `;
}

function renderOwnerSettings(): string {
  const s = getState().settings;
  const currencyOpts = (Object.keys(CURRENCIES) as CurrencyCode[])
    .map((code) => `<option value="${code}"${s.currency === code ? ' selected' : ''}>${esc(CURRENCIES[code].label)}</option>`)
    .join('');

  return `
    <div class="ws-view">
      <div class="ws-page-head">
        <div>
          <h2 class="ws-page-title">Website Settings, Profile &amp; Privacy</h2>
          <p class="ws-page-sub">Changes update the live public website immediately inside this browser.</p>
        </div>
      </div>

      <div class="ws-panel">
        <h3 class="ws-panel-title" style="margin-bottom:14px;">Brand, Currency &amp; Contact Settings</h3>
        <form id="ws-settings-form" class="ws-form-grid cols-2">
          <div class="form-field">
            <label for="set-brand">Brand Name</label>
            <input type="text" id="set-brand" value="${esc(s.brandName)}" required />
          </div>
          <div class="form-field">
            <label for="set-owner">Admin / Owner Name</label>
            <input type="text" id="set-owner" value="${esc(s.ownerName)}" required />
          </div>
          <div class="form-field">
            <label for="set-email">Business Email</label>
            <input type="email" id="set-email" value="${esc(s.email)}" required />
          </div>
          <div class="form-field">
            <label for="set-wa-num">WhatsApp Digits (with country code)</label>
            <input type="text" id="set-wa-num" value="${esc(s.whatsappNumber)}" required />
          </div>
          <div class="form-field">
            <label for="set-wa-disp">WhatsApp Display Label</label>
            <input type="text" id="set-wa-disp" value="${esc(s.whatsappDisplay)}" required />
          </div>
          <div class="form-field">
            <label for="set-currency">Default Currency</label>
            <select id="set-currency">${currencyOpts}</select>
          </div>
          <div class="form-field">
            <label for="set-regions">Service Regions Line</label>
            <input type="text" id="set-regions" value="${esc(s.serviceRegions)}" />
          </div>
          <div class="form-field">
            <label for="set-response">Response Expectation Line</label>
            <input type="text" id="set-response" value="${esc(s.responseExpectation)}" />
          </div>
          <div><button type="submit" class="btn btn-primary">Save Website Settings</button></div>
        </form>
      </div>

      <div class="ws-panel">
        <h3 class="ws-panel-title" style="margin-bottom:8px;">Privacy, Security &amp; Data Backup</h3>
        <p class="ws-page-sub" style="margin-bottom:18px;">${esc(s.privacyNote)}</p>
        <div class="ws-head-actions">
          <button type="button" class="btn btn-outline btn-sm" data-ws-action="export-backup">Download JSON Backup</button>
          <label class="btn btn-outline btn-sm" style="cursor:pointer;">
            Restore JSON Backup
            <input type="file" id="ws-import-backup" accept="application/json" hidden />
          </label>
          <button type="button" class="btn btn-danger btn-sm" data-ws-action="reset-data">Clear All Local Data</button>
        </div>
      </div>
    </div>
  `;
}

function renderWorkspace(): void {
  const shell = document.getElementById('workspace-shell');
  if (!shell || !isOpen) return;

  const st = getState();
  const m = computeMetrics();

  const ownerNav: { id: OwnerTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'finance', label: 'Finance' },
    { id: 'orders', label: 'Orders', count: m.pendingOrders || undefined },
    { id: 'commissions', label: 'Commissions' },
    { id: 'customers', label: 'Customers & Team' },
    { id: 'inquiries', label: 'Messages', count: m.newInquiries + m.openTickets || undefined },
    { id: 'services', label: 'Services' },
    { id: 'activity', label: 'Activity', count: m.unreadNotifications || undefined },
    { id: 'settings', label: 'Settings' },
  ];

  const sidebarItems = ownerNav
    .map(
      (n) => `<button type="button" class="ws-nav-item${ownerTab === n.id ? ' active' : ''}" data-owner-tab="${n.id}"><span>${esc(n.label)}</span>${n.count ? `<span class="ws-nav-count">${n.count}</span>` : ''}</button>`
    )
    .join('');

  const mobileTabs = ownerNav
    .map(
      (n) => `<button type="button" class="ws-mobile-tab${ownerTab === n.id ? ' active' : ''}" data-owner-tab="${n.id}">${esc(n.label)}${n.count ? ` (${n.count})` : ''}</button>`
    )
    .join('');

  let content = '';
  switch (ownerTab) {
    case 'overview':
      content = renderOwnerOverview();
      break;
    case 'finance':
      content = renderOwnerFinance();
      break;
    case 'orders':
      content = renderOwnerOrders();
      break;
    case 'commissions':
      content = renderOwnerCommissions();
      break;
    case 'customers':
      content = renderOwnerCustomersTeam();
      break;
    case 'inquiries':
      content = renderOwnerInquiries();
      break;
    case 'services':
      content = renderOwnerServices();
      break;
    case 'activity':
      content = renderOwnerActivity();
      break;
    case 'settings':
      content = renderOwnerSettings();
      break;
  }

  shell.innerHTML = `
    <header class="ws-topbar">
      <div class="ws-brand-wrap">
        <span class="ws-brand">${esc(st.settings.brandName)}</span>
        <span class="ws-panel-sub">Owner Console</span>
      </div>
      <div class="ws-topbar-actions">
        <button type="button" class="btn btn-outline btn-xs" data-close-workspace>Back to Site</button>
      </div>
    </header>
    <div class="ws-notice">
      <span><strong>Local Workspace Mode</strong> — Records are saved only in this browser (no cloud auth, passwords, or backend connected yet).</span>
    </div>
    <div class="ws-body">
      <aside class="ws-sidebar" aria-label="Workspace navigation">${sidebarItems}</aside>
      <div class="ws-main" id="ws-main-scroll">${content}</div>
    </div>
    <nav class="ws-mobile-tabs" aria-label="Mobile workspace tabs">${mobileTabs}</nav>
  `;
}

export function openWorkspace(): void {
  const shell = document.getElementById('workspace-shell');
  if (!shell) return;
  isOpen = true;
  shell.hidden = false;
  document.body.classList.add('modal-open');
  renderWorkspace();
}

export function closeWorkspace(): void {
  const shell = document.getElementById('workspace-shell');
  if (!shell) return;
  isOpen = false;
  shell.hidden = true;
  if (document.getElementById('auth-shell')?.hidden !== false) {
    document.body.classList.remove('modal-open');
  }
}

function openTransactionModal(): void {
  const today = new Date().toISOString().slice(0, 10);
  openWsModal(`
    <p class="section-kicker">Finance Ledger</p>
    <h3 id="ws-modal-title" class="modal-title">Record Transaction</h3>
    <form id="ws-tx-form" class="ws-form-grid">
      <div class="ws-form-grid cols-2">
        <div class="form-field">
          <label for="tx-type">Type</label>
          <select id="tx-type"><option value="Income">Income</option><option value="Expense">Expense</option></select>
        </div>
        <div class="form-field"><label for="tx-amount">Amount (${esc(getState().settings.currency)})</label><input type="number" id="tx-amount" min="0.01" step="0.01" required /></div>
        <div class="form-field"><label for="tx-cat">Category</label><input type="text" id="tx-cat" required placeholder="e.g., Retainer, Software, Ads" /></div>
        <div class="form-field"><label for="tx-date">Date</label><input type="date" id="tx-date" value="${today}" required /></div>
        <div class="form-field">
          <label for="tx-status">Payment Status</label>
          <select id="tx-status"><option value="Paid">Paid</option><option value="Pending">Pending</option><option value="Refunded">Refunded</option></select>
        </div>
      </div>
      <div class="form-field"><label for="tx-desc">Description</label><input type="text" id="tx-desc" required placeholder="Invoice or expense reference" /></div>
      <div class="form-actions-inline">
        <button type="submit" class="btn btn-primary">Save Entry</button>
        <button type="button" class="btn btn-outline" data-close-ws-modal>Cancel</button>
      </div>
    </form>
  `);
}

function openOrderModal(): void {
  const st = getState();
  openWsModal(`
    <p class="section-kicker">Order Management</p>
    <h3 id="ws-modal-title" class="modal-title">Create Order</h3>
    <form id="ws-order-form" class="ws-form-grid">
      <div class="ws-form-grid cols-2">
        <div class="form-field"><label for="ord-name">Customer Name</label><input type="text" id="ord-name" required /></div>
        <div class="form-field"><label for="ord-email">Customer Email</label><input type="email" id="ord-email" required /></div>
        <div class="form-field"><label for="ord-item">Service / Project / Item</label><input type="text" id="ord-item" required placeholder="e.g., Video Editing Package" /></div>
        <div class="form-field"><label for="ord-price">Unit Price (${esc(st.settings.currency)})</label><input type="number" id="ord-price" min="0" step="0.01" required /></div>
        <div class="form-field"><label for="ord-qty">Quantity</label><input type="number" id="ord-qty" min="1" step="1" value="1" required /></div>
        <div class="form-field"><label for="ord-comm">Commission Override % (blank = ${st.settings.defaultCommissionRate}%)</label><input type="number" id="ord-comm" min="0" max="100" step="0.5" placeholder="Use default" /></div>
        <div class="form-field"><label for="ord-status">Initial Status</label><select id="ord-status"><option value="Pending">Pending</option><option value="Processing">Processing</option><option value="Completed">Completed (auto-logs income &amp; commission)</option></select></div>
      </div>
      <div class="form-field"><label for="ord-notes">Notes (Optional)</label><textarea id="ord-notes" rows="2" placeholder="Delivery notes or scope preferences"></textarea></div>
      <div class="form-actions-inline">
        <button type="submit" class="btn btn-primary">Create Order</button>
        <button type="button" class="btn btn-outline" data-close-ws-modal>Cancel</button>
      </div>
    </form>
  `);
}

function openCustomerModal(): void {
  openWsModal(`
    <p class="section-kicker">Customers</p>
    <h3 id="ws-modal-title" class="modal-title">Add Customer</h3>
    <form id="ws-customer-form" class="ws-form-grid">
      <div class="ws-form-grid cols-2">
        <div class="form-field"><label for="cus-name">Name</label><input type="text" id="cus-name" required /></div>
        <div class="form-field"><label for="cus-email">Email</label><input type="email" id="cus-email" required /></div>
        <div class="form-field"><label for="cus-phone">Phone / WhatsApp</label><input type="text" id="cus-phone" /></div>
        <div class="form-field"><label for="cus-company">Company</label><input type="text" id="cus-company" /></div>
      </div>
      <div class="form-field"><label for="cus-notes">Notes</label><textarea id="cus-notes" rows="2"></textarea></div>
      <div class="form-actions-inline">
        <button type="submit" class="btn btn-primary">Save Customer</button>
        <button type="button" class="btn btn-outline" data-close-ws-modal>Cancel</button>
      </div>
    </form>
  `);
}

function openTeamModal(): void {
  openWsModal(`
    <p class="section-kicker">Team</p>
    <h3 id="ws-modal-title" class="modal-title">Add Team Member</h3>
    <form id="ws-team-form" class="ws-form-grid cols-2">
      <div class="form-field"><label for="tm-name">Full Name</label><input type="text" id="tm-name" required /></div>
      <div class="form-field"><label for="tm-role">Role</label><input type="text" id="tm-role" required placeholder="e.g., Video Editor" /></div>
      <div class="form-field"><label for="tm-dept">Department</label><input type="text" id="tm-dept" required placeholder="e.g., Production" /></div>
      <div class="form-field"><label for="tm-email">Email</label><input type="email" id="tm-email" required /></div>
      <div class="form-field"><label for="tm-split">Commission Split %</label><input type="number" id="tm-split" min="0" max="100" step="0.5" value="0" /></div>
      <div class="form-actions-inline" style="align-self:end;">
        <button type="submit" class="btn btn-primary">Add Member</button>
      </div>
    </form>
  `);
}

function openServiceModal(serviceId: string): void {
  const svc = getState().services.find((s) => s.id === serviceId);
  if (!svc) return;
  openWsModal(`
    <p class="section-kicker">Services Management</p>
    <h3 id="ws-modal-title" class="modal-title">Edit ${esc(svc.title)}</h3>
    <form id="ws-service-form" class="ws-form-grid" data-service-id="${esc(svc.id)}">
      <div class="form-field"><label for="svc-title">Title</label><input type="text" id="svc-title" value="${esc(svc.title)}" required /></div>
      <div class="form-field"><label for="svc-price">Starting Price (${esc(getState().settings.currency)}) — 0 = Custom Quote</label><input type="number" id="svc-price" min="0" step="0.01" value="${svc.startingPrice}" /></div>
      <div class="form-field"><label for="svc-summary">Summary</label><textarea id="svc-summary" rows="3" required>${esc(svc.summary)}</textarea></div>
      <div class="form-field">
        <label for="svc-active">Status</label>
        <select id="svc-active">
          <option value="1"${svc.active ? ' selected' : ''}>Active</option>
          <option value="0"${!svc.active ? ' selected' : ''}>Paused</option>
        </select>
      </div>
      <div class="form-actions-inline">
        <button type="submit" class="btn btn-primary">Save Service</button>
        <button type="button" class="btn btn-outline" data-close-ws-modal>Cancel</button>
      </div>
    </form>
  `);
}

export function initPlatform(settingsCallback: () => void): void {
  onSettingsChanged = settingsCallback;

  subscribe(() => {
    if (isOpen) renderWorkspace();
  });

  document.getElementById('confirm-modal-accept')?.addEventListener('click', () => {
    const fn = confirmAction;
    closeConfirm();
    fn?.();
  });

  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const openWs = target.closest<HTMLElement>('[data-open-workspace]');
    if (openWs) {
      openWorkspace();
      return;
    }

    if (target.closest('[data-close-workspace]')) {
      closeWorkspace();
      return;
    }
    if (target.closest('[data-close-ws-modal]')) {
      closeWsModal();
      return;
    }
    if (target.closest('[data-close-confirm]')) {
      closeConfirm();
      return;
    }

    const oTab = target.closest<HTMLElement>('[data-owner-tab]');
    if (oTab) {
      ownerTab = oTab.dataset.ownerTab as OwnerTab;
      renderWorkspace();
      document.getElementById('ws-main-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const txFilt = target.closest<HTMLElement>('[data-tx-filter]');
    if (txFilt) {
      txTypeFilter = txFilt.dataset.txFilter as 'all' | TransactionType;
      renderWorkspace();
      return;
    }

    const actionBtn = target.closest<HTMLElement>('[data-ws-action]');
    if (actionBtn) {
      const action = actionBtn.dataset.wsAction;
      if (action === 'new-tx') openTransactionModal();
      else if (action === 'new-order') openOrderModal();
      else if (action === 'new-customer') openCustomerModal();
      else if (action === 'new-team') openTeamModal();
      else if (action === 'export-finance') {
        exportFinancialCsv();
        showToast('Financial CSV report downloaded.');
      } else if (action === 'export-commissions') {
        exportCommissionsCsv();
        showToast('Commissions CSV report downloaded.');
      } else if (action === 'export-backup') {
        exportJsonBackup();
        showToast('JSON backup downloaded.');
      } else if (action === 'mark-read') {
        markAllNotificationsRead();
        showToast('Notifications marked as read.');
      } else if (action === 'clear-notifs') {
        clearNotifications();
        showToast('Notifications cleared.');
      } else if (action === 'reset-data') {
        openConfirm(
          'Clear All Local Data?',
          'This removes all orders, transactions, commissions, inquiries, and settings stored in this browser. Export a JSON backup first if you want to keep a copy.',
          () => {
            resetAllLocalData();
            onSettingsChanged?.();
            showToast('All local workspace data cleared.');
          }
        );
      }
      return;
    }

    const delOrder = target.closest<HTMLElement>('[data-delete-order]');
    if (delOrder) {
      const id = delOrder.dataset.deleteOrder!;
      openConfirm('Delete Order?', 'This also removes its linked income entry and commission record.', () => {
        deleteOrder(id);
        showToast('Order removed.');
      });
      return;
    }

    const delTx = target.closest<HTMLElement>('[data-delete-tx]');
    if (delTx) {
      const id = delTx.dataset.deleteTx!;
      openConfirm('Delete Transaction?', 'Profit and loss totals will recalculate immediately.', () => {
        deleteTransaction(id);
        showToast('Transaction deleted.');
      });
      return;
    }

    const payCom = target.closest<HTMLElement>('[data-pay-commission]');
    if (payCom) {
      markCommissionPaid(payCom.dataset.payCommission!);
      showToast('Commission marked paid & logged as an expense.');
      return;
    }

    const delCus = target.closest<HTMLElement>('[data-delete-customer]');
    if (delCus) {
      deleteCustomer(delCus.dataset.deleteCustomer!);
      showToast('Customer removed.');
      return;
    }

    const delTeam = target.closest<HTMLElement>('[data-delete-team]');
    if (delTeam) {
      deleteTeamMember(delTeam.dataset.deleteTeam!);
      showToast('Team member removed.');
      return;
    }

    const delInq = target.closest<HTMLElement>('[data-delete-inq]');
    if (delInq) {
      deleteInquiry(delInq.dataset.deleteInq!);
      showToast('Inquiry removed.');
      return;
    }

    const editSvc = target.closest<HTMLElement>('[data-edit-service]');
    if (editSvc) {
      openServiceModal(editSvc.dataset.editService!);
    }
  });

  document.addEventListener('change', async (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    if (target.matches('[data-order-status]')) {
      const el = target as HTMLSelectElement;
      updateOrderStatus(el.dataset.orderStatus!, el.value as OrderStatus);
      showToast(`Order marked ${el.value}.`);
    } else if (target.matches('[data-tx-status]')) {
      const el = target as HTMLSelectElement;
      updateTransactionStatus(el.dataset.txStatus!, el.value as PaymentStatus);
      showToast(`Payment status set to ${el.value}.`);
    } else if (target.matches('[data-inq-status]')) {
      const el = target as HTMLSelectElement;
      updateInquiryStatus(el.dataset.inqStatus!, el.value as InquiryStatus);
      showToast(`Inquiry marked ${el.value}.`);
    } else if (target.matches('[data-ticket-status]')) {
      const el = target as HTMLSelectElement;
      updateTicketStatus(el.dataset.ticketStatus!, el.value as TicketStatus);
      showToast(`Ticket marked ${el.value}.`);
    } else if (target.id === 'ws-import-backup') {
      const input = target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const result = importJsonBackup(text);
        if (result.ok) {
          onSettingsChanged?.();
          showToast(result.message);
        } else {
          showToast(result.message, true);
        }
      } catch {
        showToast('Could not read backup file.', true);
      }
    }
  });

  document.addEventListener('submit', (event) => {
    const form = event.target as HTMLFormElement | null;
    if (!form) return;

    if (form.id === 'ws-tx-form') {
      event.preventDefault();
      addTransaction({
        type: (document.getElementById('tx-type') as HTMLSelectElement).value as TransactionType,
        category: (document.getElementById('tx-cat') as HTMLInputElement).value,
        description: (document.getElementById('tx-desc') as HTMLInputElement).value,
        amount: Number((document.getElementById('tx-amount') as HTMLInputElement).value),
        status: (document.getElementById('tx-status') as HTMLSelectElement).value as PaymentStatus,
        date: (document.getElementById('tx-date') as HTMLInputElement).value,
      });
      closeWsModal();
      showToast('Transaction recorded.');
    } else if (form.id === 'ws-order-form') {
      event.preventDefault();
      const name = (document.getElementById('ord-name') as HTMLInputElement).value;
      const email = (document.getElementById('ord-email') as HTMLInputElement).value;
      const itemName = (document.getElementById('ord-item') as HTMLInputElement).value;
      const unitPrice = Number((document.getElementById('ord-price') as HTMLInputElement).value);
      const quantity = Number((document.getElementById('ord-qty') as HTMLInputElement).value);
      const commRaw = (document.getElementById('ord-comm') as HTMLInputElement).value.trim();
      const notes = (document.getElementById('ord-notes') as HTMLTextAreaElement).value;
      const status = ((document.getElementById('ord-status') as HTMLSelectElement)?.value as OrderStatus) ?? 'Pending';

      const order = createOrder({
        customerName: name,
        customerEmail: email,
        itemName,
        unitPrice,
        quantity,
        commissionRate: commRaw === '' ? null : Number(commRaw),
        status,
        notes,
      });
      if (order) {
        closeWsModal();
        showToast('Order created.');
      }
    } else if (form.id === 'ws-customer-form') {
      event.preventDefault();
      saveCustomer({
        name: (document.getElementById('cus-name') as HTMLInputElement).value,
        email: (document.getElementById('cus-email') as HTMLInputElement).value,
        phone: (document.getElementById('cus-phone') as HTMLInputElement).value,
        company: (document.getElementById('cus-company') as HTMLInputElement).value,
        notes: (document.getElementById('cus-notes') as HTMLTextAreaElement).value,
      });
      closeWsModal();
      showToast('Customer saved.');
    } else if (form.id === 'ws-team-form') {
      event.preventDefault();
      addTeamMember({
        name: (document.getElementById('tm-name') as HTMLInputElement).value,
        role: (document.getElementById('tm-role') as HTMLInputElement).value,
        department: (document.getElementById('tm-dept') as HTMLInputElement).value,
        email: (document.getElementById('tm-email') as HTMLInputElement).value,
        commissionSplit: Number((document.getElementById('tm-split') as HTMLInputElement).value || 0),
        status: 'Active',
      });
      closeWsModal();
      showToast('Team member added.');
    } else if (form.id === 'ws-service-form') {
      event.preventDefault();
      const id = form.dataset.serviceId!;
      updateManagedService(id, {
        title: (document.getElementById('svc-title') as HTMLInputElement).value,
        summary: (document.getElementById('svc-summary') as HTMLTextAreaElement).value,
        startingPrice: Number((document.getElementById('svc-price') as HTMLInputElement).value || 0),
        active: (document.getElementById('svc-active') as HTMLSelectElement).value === '1',
      });
      closeWsModal();
      showToast('Service updated.');
    } else if (form.id === 'ws-commission-settings-form') {
      event.preventDefault();
      updateSettings({
        defaultCommissionRate: Number((document.getElementById('ws-default-rate') as HTMLInputElement).value || 0),
        defaultRecipient: (document.getElementById('ws-default-recipient') as HTMLInputElement).value,
      });
      showToast('Commission settings saved.');
    } else if (form.id === 'ws-settings-form') {
      event.preventDefault();
      updateSettings({
        brandName: (document.getElementById('set-brand') as HTMLInputElement).value.trim() || 'Marlow Digital',
        ownerName: (document.getElementById('set-owner') as HTMLInputElement).value.trim() || 'Agency Owner',
        email: (document.getElementById('set-email') as HTMLInputElement).value.trim(),
        whatsappNumber: (document.getElementById('set-wa-num') as HTMLInputElement).value.trim(),
        whatsappDisplay: (document.getElementById('set-wa-disp') as HTMLInputElement).value.trim(),
        currency: (document.getElementById('set-currency') as HTMLSelectElement).value as CurrencyCode,
        serviceRegions: (document.getElementById('set-regions') as HTMLInputElement).value.trim(),
        responseExpectation: (document.getElementById('set-response') as HTMLInputElement).value.trim(),
      });
      onSettingsChanged?.();
      showToast('Website & currency settings saved.');
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (document.getElementById('confirm-modal')?.hidden === false) {
      closeConfirm();
    } else if (document.getElementById('ws-modal')?.hidden === false) {
      closeWsModal();
    } else if (isOpen) {
      closeWorkspace();
    }
  });
}
