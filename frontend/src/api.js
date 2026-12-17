const API_BASE = '/api';

export async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const CATEGORIES = [
  'Commute',
  'Food & Chai',
  'Groceries',
  'Quick Commerce',
  'Health & Pharmacy',
  'Bills',
  'Entertainment',
  'Shopping',
];
