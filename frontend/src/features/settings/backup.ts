import type { StoredAccount } from '../auth/auth.types';
import type { Plan } from '../planner/planner.types';
import { normalizeImportedPlan } from '../dashboard/planner.js';

export function backupContent(raw: unknown): Plan {
  if (raw && typeof raw === 'object' && 'tasks' in raw && Array.isArray(raw.tasks)) {
    for (const task of raw.tasks) {
      if (task?.priority !== undefined && !['Low', 'Medium', 'High'].includes(task.priority))
        throw new Error('Invalid task priority.');
    }
  }
  const { vision, quarters, goals, tasks, reviews } = normalizeImportedPlan(raw);
  return { vision, quarters, goals, tasks, reviews };
}

export function download(content: Plan, filename: string) {
  const blob = new Blob([JSON.stringify(content)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

// Verify the old browser profile locally. Neither credentials nor hashes leave the browser.
export async function browserBackup(email: string, password: string) {
  const accounts = JSON.parse(
    localStorage.getItem('quarterpath.accounts') ?? '[]',
  ) as StoredAccount[];
  const profile = accounts.find((a) => a.email === email && a.id !== 'demo');
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  const digest = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
  if (!profile || digest !== profile.passwordDigest)
    throw new Error('No matching browser profile and password on this device.');
  const source = localStorage.getItem('quarterpath.planner.' + profile.id);
  if (!source) throw new Error('No saved plan was found for this browser profile.');
  return backupContent(JSON.parse(source));
}
