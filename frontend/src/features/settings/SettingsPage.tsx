import { errorMessage } from '../../lib/errors';
import { useRef, useState, type ChangeEvent } from 'react';
import { useRequiredUser } from '../auth/authState.js';
import { initialPlan, normalizeImportedPlan, readPlan } from '../dashboard/planner.js';
import { usePlanState } from '../planner/usePlanState';
import type { Plan } from '../planner/planner.types';
import { categories } from '../quarters/quarterPlan.js';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import './settings.scss';

const taskStatuses = ['Planned', 'In progress', 'Completed'];
const maximumBackupBytes = 5 * 1024 * 1024;

export default function SettingsPage() {
  const user = useRequiredUser();
  const fileInput = useRef<HTMLInputElement>(null);
  const [loaded] = useState(() => {
    try {
      return { plan: readPlan(window.localStorage, user) };
    } catch (error) {
      return { error: errorMessage(error) };
    }
  });
  const [plan, setPlan] = usePlanState(loaded.plan ?? null, user);
  const [error, setError] = useState(loaded.error || '');
  const [notice, setNotice] = useState('');

  function replacePlan(nextPlan: Plan, successMessage: string) {
    try {
      window.localStorage.setItem(`quarterpath.planner.${user.id}`, JSON.stringify(nextPlan));
      setPlan(nextPlan);
      setError('');
      setNotice(successMessage);
      window.dispatchEvent(new Event('quarterpath:plan-updated'));
    } catch {
      setError(
        'Unable to save planner data in this browser. Your existing data has not been replaced.',
      );
    }
  }

  function exportBackup() {
    if (!plan) {
      setError('The current planner data cannot be read, so no backup was created.');
      return;
    }
    try {
      const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'QuarterPath-2027-Backup.json';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setError('');
      setNotice('JSON backup exported.');
    } catch {
      setError('Unable to export a backup in this browser.');
    }
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (file.size > maximumBackupBytes) {
      setError('Backup files must be 5 MB or smaller.');
      return;
    }
    try {
      const raw = JSON.parse(await file.text());
      const nextPlan = normalizeImportedPlan(raw);
      replacePlan(nextPlan, 'JSON backup imported.');
    } catch (importError) {
      setError(
        importError instanceof SyntaxError
          ? 'The selected file is not valid JSON.'
          : errorMessage(importError),
      );
      setNotice('');
    }
  }

  function startFresh() {
    if (
      !window.confirm(
        'Replace all planner data for this account with a blank 2027 plan? Export a backup first if you need it.',
      )
    )
      return;
    replacePlan(initialPlan(false), 'Fresh 2027 plan created.');
  }

  function restoreSample() {
    if (
      !window.confirm(
        'Replace all planner data for this account with the sample scenario? Export a backup first if you need it.',
      )
    )
      return;
    replacePlan(initialPlan(true), 'Sample scenario restored.');
  }

  return (
    <section className="page settings-page">
      <div className="settings-page-head">
        <div>
          <p className="eyebrow">Your workspace</p>
          <h1>Settings &amp; data</h1>
          <p className="lede">Back up your planner or start fresh.</p>
        </div>
      </div>
      {notice && (
        <p className="settings-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="settings-error" role="alert">
          {error}
        </p>
      )}
      <div className="settings-grid">
        <Card>
          <h2>Workspace data</h2>
          <p className="settings-card-sub">
            {user.demo
              ? 'Sample scenario is currently enabled. The home date is set to 18 January 2027 to show completed and upcoming work.'
              : 'Your personal planning data is active.'}
          </p>
          <div className="settings-divider" />
          <div className="settings-hint">
            Changes are stored in this browser when local storage is available. Cloud sync is
            unavailable. Save a JSON backup before switching browsers.
          </div>
          <div className="settings-actions">
            <Button variant="secondary" onClick={exportBackup}>
              Export JSON backup
            </Button>
            <Button variant="secondary" onClick={() => fileInput.current?.click()}>
              Import JSON backup
            </Button>
            <input
              ref={fileInput}
              className="settings-file-input"
              type="file"
              accept="application/json,.json"
              onChange={importBackup}
              aria-label="Choose a JSON backup to import"
            />
          </div>
          <div className="settings-divider" />
          <h3>Start a fresh plan</h3>
          <p className="settings-card-sub">
            Remove current planner data and start with a blank 2027 planner. This replaces all
            current local data, so export a backup first.
          </p>
          <div className="settings-actions settings-destructive-actions">
            <Button variant="danger" onClick={startFresh}>
              Start fresh
            </Button>
            <Button variant="secondary" onClick={restoreSample}>
              Restore sample scenario
            </Button>
          </div>
        </Card>
        <Card>
          <h2>Planning preferences</h2>
          <p className="settings-card-sub">Planner defaults</p>
          <div className="settings-divider" />
          <div className="settings-table-wrap">
            <table className="settings-table">
              <tbody>
                <tr>
                  <th scope="row">Planning year</th>
                  <td>2027</td>
                </tr>
                <tr>
                  <th scope="row">Quarter structure</th>
                  <td>Calendar quarters</td>
                </tr>
                <tr>
                  <th scope="row">Week starts</th>
                  <td>Monday</td>
                </tr>
                <tr>
                  <th scope="row">Life areas</th>
                  <td>{categories.join(', ')}</td>
                </tr>
                <tr>
                  <th scope="row">Task statuses</th>
                  <td>{taskStatuses.join(', ')}</td>
                </tr>
                <tr>
                  <th scope="row">Completion logging</th>
                  <td>Set actual date in task editor; daily board uses selected day.</td>
                </tr>
                <tr>
                  <th scope="row">Data storage</th>
                  <td>Browser localStorage</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </section>
  );
}
