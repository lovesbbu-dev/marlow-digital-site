import {
  deleteAdminInquiry,
  fetchAdminInquiries,
  fetchAdminUsers,
  fetchMyInquiries,
  loginWithEmail,
  logoutUser,
  registerWithEmail,
  resendVerificationEmail,
  sendResetEmail,
  subscribeAuthState,
  updateAdminInquiryStatus,
  updateCustomerAccountProfile,
  type AuthStateSnapshot,
  type FirebaseUserProfile,
  type FirestoreInquiry,
} from './firebaseAuth';
import { showToast, openWorkspace } from './platform';
import type { InquiryStatus } from './types';

type AuthFormTab = 'login' | 'register' | 'reset';
type DashTab = 'profile' | 'my-inquiries' | 'admin-inquiries' | 'admin-users';

let authSnapshot: AuthStateSnapshot = {
  configured: false,
  ready: false,
  user: null,
  profile: null,
};

let isAuthShellOpen = false;
let formTab: AuthFormTab = 'login';
let dashTab: DashTab = 'profile';
let noticeMessage = '';
let noticeKind: 'info' | 'error' | 'ok' = 'info';
let showResendHint = false;
let isBusy = false;

let myInquiries: FirestoreInquiry[] = [];
let adminInquiries: FirestoreInquiry[] = [];
let adminUsers: FirebaseUserProfile[] = [];
let dataLoading = false;

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function setNotice(kind: 'info' | 'error' | 'ok', message: string): void {
  noticeKind = kind;
  noticeMessage = message;
}

function syncHeaderButtons(): void {
  const isSignedIn = Boolean(authSnapshot.user && authSnapshot.profile);
  const label = isSignedIn
    ? authSnapshot.profile?.isAdmin
      ? 'Admin'
      : 'Account'
    : 'Sign In';

  document.querySelectorAll<HTMLElement>('[data-auth-btn-label]').forEach((el) => {
    el.textContent = label;
  });
}

async function loadDashboardData(): Promise<void> {
  if (!authSnapshot.user || !authSnapshot.profile) return;
  dataLoading = true;
  renderAuthShell();

  try {
    myInquiries = await fetchMyInquiries();
    if (authSnapshot.profile.isAdmin) {
      const [inqs, users] = await Promise.all([fetchAdminInquiries(), fetchAdminUsers()]);
      adminInquiries = inqs;
      adminUsers = users;
    }
  } finally {
    dataLoading = false;
    if (isAuthShellOpen) renderAuthShell();
  }
}

function renderUnconfiguredBanner(): string {
  return `
    <div class="auth-alert auth-alert-info" role="status">
      <strong>Firebase is not connected yet.</strong>
      <p>
        Real Gmail verification, login, password reset, and Firestore dashboards require your free
        <strong>Firebase Spark plan</strong> web configuration. No fake login is active, and submit buttons
        remain disabled until configured.
      </p>
      <p class="auth-alert-steps">
        Add <code>VITE_FIREBASE_API_KEY</code>, <code>VITE_FIREBASE_AUTH_DOMAIN</code>,
        <code>VITE_FIREBASE_PROJECT_ID</code>, <code>VITE_FIREBASE_STORAGE_BUCKET</code>,
        <code>VITE_FIREBASE_MESSAGING_SENDER_ID</code>, and <code>VITE_FIREBASE_APP_ID</code>
        to your local <code>.env</code> or Netlify Environment Variables, enable
        <strong>Email/Password</strong> in Firebase Console, and deploy <code>firestore.rules</code>.
      </p>
    </div>
  `;
}

function renderSignedOutView(): string {
  const disabledAttr = authSnapshot.configured && !isBusy ? '' : ' disabled';
  const alertHtml = noticeMessage
    ? `<div class="auth-alert auth-alert-${noticeKind}" role="${noticeKind === 'error' ? 'alert' : 'status'}">${esc(noticeMessage)}</div>`
    : '';

  let formHtml = '';

  if (formTab === 'login') {
    formHtml = `
      <form id="fb-login-form" class="auth-form" novalidate>
        <div class="form-field">
          <label for="fb-login-email">Email Address (Gmail recommended)</label>
          <input type="email" id="fb-login-email" autocomplete="email" placeholder="you@gmail.com" required${disabledAttr} />
        </div>
        <div class="form-field">
          <label for="fb-login-password">Password</label>
          <div class="password-wrap">
            <input type="password" id="fb-login-password" autocomplete="current-password" placeholder="Enter your password" required${disabledAttr} />
            <button type="button" class="password-toggle" data-toggle-pw="fb-login-password" aria-label="Show or hide password">Show</button>
          </div>
        </div>
        <div class="auth-links-row">
          <button type="button" class="btn-inline" data-auth-tab="reset">Forgot password?</button>
          <button type="button" class="btn-inline" id="fb-resend-btn"${disabledAttr}>Resend verification email</button>
        </div>
        <button type="submit" class="btn btn-primary btn-block"${disabledAttr}>${isBusy ? 'Signing in...' : 'Sign In'}</button>
        ${
          showResendHint
            ? `<p class="auth-hint">Already clicked the verification link in Gmail? Tap <strong>Sign In</strong> again to refresh your status.</p>`
            : ''
        }
      </form>
    `;
  } else if (formTab === 'register') {
    formHtml = `
      <form id="fb-register-form" class="auth-form" novalidate>
        <div class="form-field">
          <label for="fb-reg-name">Full Name</label>
          <input type="text" id="fb-reg-name" autocomplete="name" placeholder="Your full name" required${disabledAttr} />
        </div>
        <div class="form-field">
          <label for="fb-reg-email">Email Address (Gmail recommended)</label>
          <input type="email" id="fb-reg-email" autocomplete="email" placeholder="you@gmail.com" required${disabledAttr} />
        </div>
        <div class="form-field">
          <label for="fb-reg-password">Password (minimum 8 characters)</label>
          <div class="password-wrap">
            <input type="password" id="fb-reg-password" autocomplete="new-password" placeholder="Create a strong password" required${disabledAttr} />
            <button type="button" class="password-toggle" data-toggle-pw="fb-reg-password" aria-label="Show or hide password">Show</button>
          </div>
        </div>
        <div class="form-field">
          <label for="fb-reg-confirm">Confirm Password</label>
          <input type="password" id="fb-reg-confirm" autocomplete="new-password" placeholder="Re-enter password" required${disabledAttr} />
        </div>
        <p class="auth-hint">
          A real verification link will be sent via Firebase Authentication. Accounts stay inactive until the email is verified. New accounts are always created with the <strong>customer</strong> role.
        </p>
        <button type="submit" class="btn btn-primary btn-block"${disabledAttr}>${isBusy ? 'Creating account...' : 'Create Account'}</button>
      </form>
    `;
  } else {
    formHtml = `
      <form id="fb-reset-form" class="auth-form" novalidate>
        <p class="auth-hint">
          Enter the email registered with your Marlow Digital account. If it exists, Firebase will send a real password reset link.
        </p>
        <div class="form-field">
          <label for="fb-reset-email">Registered Email</label>
          <input type="email" id="fb-reset-email" autocomplete="email" placeholder="you@gmail.com" required${disabledAttr} />
        </div>
        <button type="submit" class="btn btn-primary btn-block"${disabledAttr}>${isBusy ? 'Sending reset link...' : 'Send Password Reset Email'}</button>
        <button type="button" class="btn-inline" data-auth-tab="login">&larr; Back to Sign In</button>
      </form>
    `;
  }

  return `
    <div class="auth-card">
      <div class="auth-card-head">
        <p class="section-kicker">Marlow Digital Account</p>
        <h2 class="auth-title">${formTab === 'login' ? 'Sign in to your account' : formTab === 'register' ? 'Create a customer account' : 'Reset your password'}</h2>
      </div>
      ${!authSnapshot.configured ? renderUnconfiguredBanner() : ''}
      ${authSnapshot.error ? `<div class="auth-alert auth-alert-error" role="alert"><strong>Connection issue</strong><p>${esc(authSnapshot.error)}</p></div>` : ''}
      ${alertHtml}
      <div class="auth-tabs" role="tablist" aria-label="Authentication mode">
        <button type="button" class="auth-tab${formTab === 'login' ? ' active' : ''}" role="tab" aria-selected="${formTab === 'login'}" data-auth-tab="login">Sign In</button>
        <button type="button" class="auth-tab${formTab === 'register' ? ' active' : ''}" role="tab" aria-selected="${formTab === 'register'}" data-auth-tab="register">Create Account</button>
        <button type="button" class="auth-tab${formTab === 'reset' ? ' active' : ''}" role="tab" aria-selected="${formTab === 'reset'}" data-auth-tab="reset">Reset</button>
      </div>
      ${formHtml}
    </div>
  `;
}

function renderDashboardView(): string {
  const profile = authSnapshot.profile!;
  const isAdmin = profile.isAdmin;

  const tabs: { id: DashTab; label: string }[] = [
    { id: 'profile', label: 'My Profile' },
    { id: 'my-inquiries', label: `My Inquiries (${myInquiries.length})` },
  ];
  if (isAdmin) {
    tabs.push({ id: 'admin-inquiries', label: `Admin: Inquiries (${adminInquiries.length})` });
    tabs.push({ id: 'admin-users', label: `Admin: Users (${adminUsers.length})` });
  }

  let bodyHtml = '';

  if (dashTab === 'profile') {
    bodyHtml = `
      <div class="ws-panel">
        <h3 class="ws-panel-title" style="margin-bottom:6px;">Account Profile</h3>
        <p class="ws-panel-sub" style="margin-bottom:18px;">
          Verified email: <strong>${esc(profile.email)}</strong> · Role: <strong>${isAdmin ? 'Admin' : 'Customer'}</strong>
        </p>
        <form id="fb-profile-form" class="ws-form-grid cols-2">
          <div class="form-field">
            <label for="fb-prof-name">Full Name</label>
            <input type="text" id="fb-prof-name" value="${esc(profile.displayName)}" required />
          </div>
          <div class="form-field">
            <label for="fb-prof-phone">Phone / WhatsApp</label>
            <input type="text" id="fb-prof-phone" value="${esc(profile.phone)}" placeholder="Your phone or WhatsApp number" />
          </div>
          <div class="form-field">
            <label for="fb-prof-company">Company</label>
            <input type="text" id="fb-prof-company" value="${esc(profile.company)}" placeholder="Company name" />
          </div>
          <div class="form-field">
            <label>Verification Status</label>
            <input type="text" value="Verified via Firebase Auth" readonly />
          </div>
          <div class="form-actions-inline">
            <button type="submit" class="btn btn-primary btn-sm"${isBusy ? ' disabled' : ''}>Save Profile</button>
            ${isAdmin ? '<button type="button" class="btn btn-outline btn-sm" id="fb-open-local-ws">Open Owner Workspace</button>' : ''}
          </div>
        </form>
      </div>
    `;
  } else if (dashTab === 'my-inquiries') {
    bodyHtml =
      myInquiries.length === 0
        ? `<div class="ws-panel"><div class="ws-empty"><h4>No submitted inquiries yet</h4><p>Inquiries you send via the Contact Form while signed in appear here.</p></div></div>`
        : `<div class="ws-panel"><div class="ws-list">${myInquiries
            .map(
              (i) => `
            <div class="ws-list-item">
              <div style="flex:1;min-width:200px;">
                <strong>${esc(i.service)} · ${esc(i.status)}</strong>
                <p>${esc(i.message)}</p>
              </div>
              <span class="ws-list-time">${esc(fmtDate(i.createdAt))}</span>
            </div>`
            )
            .join('')}</div></div>`;
  } else if (dashTab === 'admin-inquiries' && isAdmin) {
    bodyHtml =
      adminInquiries.length === 0
        ? `<div class="ws-panel"><div class="ws-empty"><h4>No contact form inquiries in Firestore</h4><p>Public website submissions will appear here automatically.</p></div></div>`
        : `<div class="ws-panel"><div class="ws-list">${adminInquiries
            .map(
              (i) => `
            <div class="ws-list-item">
              <div style="flex:1;min-width:220px;">
                <strong>${esc(i.name)} · ${esc(i.service)}</strong>
                <p>${esc(i.email)} · ${esc(i.timeline)} · ${esc(fmtDate(i.createdAt))}</p>
                <p style="margin-top:6px;color:var(--text-primary);">${esc(i.message)}</p>
              </div>
              <div class="ws-row-actions">
                <select class="ws-inline-select" data-fb-inq-status="${esc(i.id)}" aria-label="Inquiry status">
                  ${(['New', 'In Review', 'Replied', 'Archived'] as InquiryStatus[])
                    .map((s) => `<option value="${s}"${i.status === s ? ' selected' : ''}>${s}</option>`)
                    .join('')}
                </select>
                <a class="btn btn-outline btn-xs" href="mailto:${encodeURIComponent(i.email)}?subject=${encodeURIComponent(`Re: ${i.service}`)}">Email</a>
                <button type="button" class="btn-inline" data-fb-inq-delete="${esc(i.id)}">Delete</button>
              </div>
            </div>`
            )
            .join('')}</div></div>`;
  } else if (dashTab === 'admin-users' && isAdmin) {
    bodyHtml =
      adminUsers.length === 0
        ? `<div class="ws-panel"><div class="ws-empty"><h4>No registered users found</h4></div></div>`
        : `<div class="ws-panel"><div class="ws-table-wrap"><table class="ws-table"><thead><tr><th>Name</th><th>Email</th><th>Company</th><th>Verified</th></tr></thead><tbody>${adminUsers
            .map(
              (u) => `
            <tr>
              <td><strong>${esc(u.displayName)}</strong></td>
              <td>${esc(u.email)}</td>
              <td>${esc(u.company || '—')}</td>
              <td><span class="ws-status-text ${u.emailVerified ? 'ok' : 'warn'}">${u.emailVerified ? 'Verified' : 'Unverified'}</span></td>
            </tr>`
            )
            .join('')}</tbody></table></div></div>`;
  }

  return `
    <div class="auth-dash">
      <div class="ws-page-head">
        <div>
          <p class="section-kicker">${isAdmin ? 'Protected Admin Dashboard' : 'Protected Customer Dashboard'}</p>
          <h2 class="ws-page-title">Welcome, ${esc(profile.displayName)}</h2>
          <p class="ws-page-sub">${esc(profile.email)} · Verified Firebase Session</p>
        </div>
        <div class="ws-head-actions">
          <button type="button" class="btn btn-outline btn-sm" id="fb-refresh-data"${dataLoading ? ' disabled' : ''}>${dataLoading ? 'Loading...' : 'Refresh'}</button>
          <button type="button" class="btn btn-outline btn-sm" id="fb-logout-btn">Sign Out</button>
        </div>
      </div>
      <div class="auth-tabs" role="tablist" style="margin-bottom:20px;">
        ${tabs
          .map(
            (t) => `<button type="button" class="auth-tab${dashTab === t.id ? ' active' : ''}" role="tab" aria-selected="${dashTab === t.id}" data-dash-tab="${t.id}">${esc(t.label)}</button>`
          )
          .join('')}
      </div>
      ${bodyHtml}
    </div>
  `;
}

function renderAuthShell(): void {
  const shell = document.getElementById('auth-shell');
  if (!shell || !isAuthShellOpen) return;

  shell.innerHTML = `
    <header class="ws-topbar">
      <div class="ws-brand-wrap">
        <span class="ws-brand">Marlow Digital</span>
        <span class="ws-panel-sub">${authSnapshot.profile ? (authSnapshot.profile.isAdmin ? 'Admin Portal' : 'Customer Portal') : 'Account'}</span>
      </div>
      <div class="ws-topbar-actions">
        <button type="button" class="btn btn-outline btn-xs" data-close-auth>Back to Site</button>
      </div>
    </header>
    <div class="auth-shell-main">
      ${authSnapshot.user && authSnapshot.profile ? renderDashboardView() : renderSignedOutView()}
    </div>
  `;
}

export function openAuthShell(tab?: AuthFormTab): void {
  const shell = document.getElementById('auth-shell');
  if (!shell) return;
  if (tab) formTab = tab;
  isAuthShellOpen = true;
  shell.hidden = false;
  document.body.classList.add('modal-open');
  renderAuthShell();
  if (authSnapshot.user && authSnapshot.profile) {
    void loadDashboardData();
  }
}

export function closeAuthShell(): void {
  const shell = document.getElementById('auth-shell');
  if (!shell) return;
  isAuthShellOpen = false;
  shell.hidden = true;
  if (document.getElementById('workspace-shell')?.hidden !== false) {
    document.body.classList.remove('modal-open');
  }
}

export function initAuthUi(): void {
  subscribeAuthState((snap) => {
    authSnapshot = snap;
    syncHeaderButtons();
    if (snap.user && snap.profile) {
      if (isAuthShellOpen) void loadDashboardData();
    } else {
      myInquiries = [];
      adminInquiries = [];
      adminUsers = [];
      dashTab = 'profile';
      if (isAuthShellOpen) renderAuthShell();
    }
  });

  document.addEventListener('click', async (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    if (target.closest('[data-open-auth]')) {
      const btn = target.closest<HTMLElement>('[data-open-auth]');
      openAuthShell(btn?.dataset.openAuth as AuthFormTab | undefined);
      return;
    }

    if (target.closest('[data-close-auth]')) {
      closeAuthShell();
      return;
    }

    const togglePw = target.closest<HTMLElement>('[data-toggle-pw]');
    if (togglePw) {
      const input = document.getElementById(togglePw.dataset.togglePw!) as HTMLInputElement | null;
      if (input) {
        const nextType = input.type === 'password' ? 'text' : 'password';
        input.type = nextType;
        togglePw.textContent = nextType === 'password' ? 'Show' : 'Hide';
      }
      return;
    }

    const aTab = target.closest<HTMLElement>('[data-auth-tab]');
    if (aTab) {
      formTab = aTab.dataset.authTab as AuthFormTab;
      noticeMessage = '';
      showResendHint = false;
      renderAuthShell();
      return;
    }

    const dTab = target.closest<HTMLElement>('[data-dash-tab]');
    if (dTab) {
      dashTab = dTab.dataset.dashTab as DashTab;
      renderAuthShell();
      return;
    }

    if (target.id === 'fb-resend-btn') {
      const email = (document.getElementById('fb-login-email') as HTMLInputElement | null)?.value ?? '';
      const password = (document.getElementById('fb-login-password') as HTMLInputElement | null)?.value ?? '';
      isBusy = true;
      renderAuthShell();
      try {
        const res = await resendVerificationEmail(email, password);
        setNotice(res.ok ? 'ok' : 'error', res.message);
        showResendHint = res.ok;
      } catch (err) {
        setNotice('error', err instanceof Error ? err.message : 'Could not resend verification email.');
      } finally {
        isBusy = false;
        renderAuthShell();
      }
      return;
    }

    if (target.id === 'fb-logout-btn') {
      try {
        await logoutUser();
        setNotice('info', 'You have been signed out securely.');
        showToast('Signed out.');
      } catch {
        showToast('Could not complete sign out. Please refresh.', true);
      }
      renderAuthShell();
      return;
    }

    if (target.id === 'fb-refresh-data') {
      void loadDashboardData();
      return;
    }

    if (target.id === 'fb-open-local-ws') {
      if (!authSnapshot.profile?.isAdmin) return;
      closeAuthShell();
      openWorkspace();
      return;
    }

    const delInq = target.closest<HTMLElement>('[data-fb-inq-delete]');
    if (delInq) {
      try {
        const ok = await deleteAdminInquiry(delInq.dataset.fbInqDelete!);
        if (ok) {
          adminInquiries = adminInquiries.filter((i) => i.id !== delInq.dataset.fbInqDelete);
          showToast('Inquiry deleted from Firestore.');
          renderAuthShell();
        } else {
          showToast('Could not delete inquiry.', true);
        }
      } catch {
        showToast('Could not delete inquiry.', true);
      }
    }
  });

  document.addEventListener('change', async (event) => {
    const target = event.target as HTMLElement | null;
    if (!target || !target.matches('[data-fb-inq-status]')) return;
    const select = target as HTMLSelectElement;
    const id = select.dataset.fbInqStatus!;
    const status = select.value as InquiryStatus;
    try {
      const ok = await updateAdminInquiryStatus(id, status);
      if (ok) {
        const item = adminInquiries.find((i) => i.id === id);
        if (item) item.status = status;
        showToast(`Inquiry updated to ${status}.`);
      } else {
        showToast('Permission denied or update failed.', true);
      }
    } catch {
      showToast('Permission denied or update failed.', true);
    }
  });

  document.addEventListener('submit', async (event) => {
    const form = event.target as HTMLFormElement | null;
    if (!form) return;

    if (form.id === 'fb-login-form') {
      event.preventDefault();
      const email = (document.getElementById('fb-login-email') as HTMLInputElement).value;
      const password = (document.getElementById('fb-login-password') as HTMLInputElement).value;
      isBusy = true;
      renderAuthShell();
      try {
        const res = await loginWithEmail(email, password);
        if (res.ok) {
          setNotice('ok', res.message);
          showResendHint = false;
          showToast('Signed in successfully.');
        } else {
          setNotice('error', res.message);
          showResendHint = res.code === 'unverified';
        }
      } catch (err) {
        setNotice('error', err instanceof Error ? err.message : 'Sign in failed. Please try again.');
      } finally {
        isBusy = false;
        renderAuthShell();
      }
    } else if (form.id === 'fb-register-form') {
      event.preventDefault();
      const displayName = (document.getElementById('fb-reg-name') as HTMLInputElement).value;
      const email = (document.getElementById('fb-reg-email') as HTMLInputElement).value;
      const password = (document.getElementById('fb-reg-password') as HTMLInputElement).value;
      const confirm = (document.getElementById('fb-reg-confirm') as HTMLInputElement).value;

      if (password !== confirm) {
        setNotice('error', 'Passwords do not match. Please re-enter carefully.');
        renderAuthShell();
        return;
      }

      isBusy = true;
      renderAuthShell();
      try {
        const res = await registerWithEmail({ displayName, email, password });
        if (res.ok) {
          formTab = 'login';
          showResendHint = true;
          setNotice('ok', res.message);
        } else {
          setNotice('error', res.message);
        }
      } catch (err) {
        setNotice('error', err instanceof Error ? err.message : 'Registration failed. Please try again.');
      } finally {
        isBusy = false;
        renderAuthShell();
      }
    } else if (form.id === 'fb-reset-form') {
      event.preventDefault();
      const email = (document.getElementById('fb-reset-email') as HTMLInputElement).value;
      isBusy = true;
      renderAuthShell();
      try {
        const res = await sendResetEmail(email);
        setNotice(res.ok ? 'ok' : 'error', res.message);
      } catch (err) {
        setNotice('error', err instanceof Error ? err.message : 'Could not send reset email.');
      } finally {
        isBusy = false;
        renderAuthShell();
      }
    } else if (form.id === 'fb-profile-form') {
      event.preventDefault();
      const displayName = (document.getElementById('fb-prof-name') as HTMLInputElement).value;
      const phone = (document.getElementById('fb-prof-phone') as HTMLInputElement).value;
      const company = (document.getElementById('fb-prof-company') as HTMLInputElement).value;
      isBusy = true;
      renderAuthShell();
      try {
        const res = await updateCustomerAccountProfile({ displayName, phone, company });
        if (res.ok && authSnapshot.profile) {
          authSnapshot.profile.displayName = displayName.trim();
          authSnapshot.profile.phone = phone.trim();
          authSnapshot.profile.company = company.trim();
        }
        showToast(res.message, !res.ok);
      } catch {
        showToast('Could not update profile. Please try again.', true);
      } finally {
        isBusy = false;
        renderAuthShell();
      }
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isAuthShellOpen) {
      closeAuthShell();
    }
  });
}
