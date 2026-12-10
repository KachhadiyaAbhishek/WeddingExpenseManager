async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      data?.message || `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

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
