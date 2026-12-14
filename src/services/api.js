async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(
      data?.message || `Request failed with status ${response.status}`
    );
    err.status = response.status;
    throw err;
  }

  return data;
}

// Authentication & Account
export function fetchMe() {
  return request('/api/auth/me');
}

export function registerFamily(payload) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginFamily(payload) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutFamily() {
  return request('/api/auth/logout', {
    method: 'POST',
  });
}

export function changePassword(payload) {
  return request('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function sendDeleteAccountOtp(currentPassword) {
  return request('/api/auth/delete-account/send-otp', {
    method: 'POST',
    body: JSON.stringify({ currentPassword }),
  });
}

export function confirmDeleteAccount({ currentPassword, otp }) {
  return request('/api/auth/delete-account/confirm', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, otp }),
  });
}

export function sendForgotPasswordOtp(recoveryEmail) {
  return request('/api/auth/forgot-password/send-otp', {
    method: 'POST',
    body: JSON.stringify({ recoveryEmail }),
  });
}

export function verifyForgotPasswordOtp({ recoveryEmail, otp }) {
  return request('/api/auth/forgot-password/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ recoveryEmail, otp }),
  });
}

export function resetForgotPassword(payload) {
  return request('/api/auth/forgot-password/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Invitations
export function validateInviteToken(token) {
  return request(`/api/invitations/validate/${encodeURIComponent(token)}`);
}

export function fetchInvitations() {
  return request('/api/invitations');
}

export function createInvitation(label = 'WhatsApp Family Invite') {
  return request('/api/invitations', {
    method: 'POST',
    body: JSON.stringify({ label }),
  });
}

export function revokeInvitation(id) {
  return request(`/api/invitations/${id}/revoke`, {
    method: 'POST',
  });
}

// Dashboard & Expenses
export function fetchDashboard() {
  return request('/api/dashboard');
}

export function fetchExpenses({ search = '', filter = 'all' } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (filter && filter !== 'all') params.set('filter', filter);
  const qs = params.toString();
  return request(`/api/expenses${qs ? `?${qs}` : ''}`);
}

export function createExpense(payload) {
  return request('/api/expenses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateExpense(id, payload) {
  return request(`/api/expenses/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteExpense(id) {
  return request(`/api/expenses/${id}`, {
    method: 'DELETE',
  });
}

// Transactions & Settlement
export function fetchExpenseTransactions(expenseId) {
  return request(`/api/expenses/${expenseId}/transactions`);
}

export function addExpenseTransaction(expenseId, payload) {
  return request(`/api/expenses/${expenseId}/transactions`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function settleExpenseFullPayment(expenseId, payload = {}) {
  return request(`/api/expenses/${expenseId}/settle`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTransaction(transactionId, payload) {
  return request(`/api/transactions/${transactionId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteTransaction(transactionId) {
  return request(`/api/transactions/${transactionId}`, {
    method: 'DELETE',
  });
}
