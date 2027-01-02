import { errorMessage } from '../../lib/errors';
import { useRef, useState, type ChangeEvent } from 'react';
import { useRequiredUser } from '../auth/authState.js';
import { initialPlan } from '../dashboard/planner.js';
import { download, backupContent, browserBackup } from './backup';
import { downloadPlan, previewPlan } from '../planner/planner.thunks';
import type { Preview } from '../planner/planner.api';
import { useAppDispatch } from '../../app/hooks';
import { usePlanEditor } from '../planner/usePlanState';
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
  const dispatch = useAppDispatch();
  const { plan, saveEdit, saving } = usePlanEditor(user);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState<(Preview & { backup: Plan }) | null>(null);
  const [pending, setPending] = useState('');
  const busy = saving || !!pending;
  const legacyPassword = useRef<HTMLInputElement>(null);
  async function run(label: string, action: () => Promise<void>) {
    if (busy) return;
    setNotice('');
    setError('');
    setPending(label);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending('');
    }
  }
  async function exportBackup() {
    const content = await dispatch(downloadPlan(user)).unwrap();
    download(content, 'QuarterPath-2027-Backup.json');
    setNotice('JSON backup exported.');
  }
  async function prepare(backup: Plan) {
    setPreview(null);
    if (!plan) return;
    if (user.demo) {
      await saveEdit(backup, { kind: 'restore', receipt: '', backup });
      setNotice('Demo plan updated.');
      return;
    }
    if (!plan.version) throw new Error('Reload before importing.');
    const result = await dispatch(previewPlan({ user, version: plan.version, backup })).unwrap();
    setPreview({ ...result, backup });
  }
  async function confirmReplacement() {
    if (
      !preview ||
      !plan ||
      !window.confirm(
        'Replace the current 2027 plan with the previewed data? This cannot be undone.',
      )
    )
      return;
    if (plan.version !== preview.version) throw new Error('Plan changed. Preview your file again.');
    await saveEdit(plan, { kind: 'restore', receipt: preview.receipt, backup: preview.backup });
    setPreview(null);
    setNotice('Plan replaced successfully.');
  }
  function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setPreview(null);
    void run('Checking backup…', async () => {
      if (file.size > maximumBackupBytes) throw new Error('Backup files must be 5 MB or smaller.');
      await prepare(backupContent(JSON.parse(await file.text())));
    });
  }
  function startFresh() {
    if (user.demo && !window.confirm('Replace this demo with a blank plan?')) return;
    void run('Checking blank plan…', () => prepare(initialPlan(false)));
  }
  function restoreSample() {
    if (user.demo && window.confirm('Replace your demo edits with the original sample?'))
      void run('', () => prepare(initialPlan(true)));
  }
  async function recoverBrowserPlan() {
    const password = legacyPassword.current?.value ?? '';
    if (legacyPassword.current) legacyPassword.current.value = '';
    const backup = await browserBackup(user.email, password);
    download(backup, 'QuarterPath-browser-copy.json');
    await prepare(backup);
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
      {pending && !user.demo && <p role="status">{pending}</p>}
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
            {user.demo
              ? 'Your demo edits stay in this browser.'
              : 'Export a backup first. Importing replaces your entire server plan after you review and confirm.'}
          </div>
          <div className="settings-actions">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => run('Preparing backup…', exportBackup)}
            >
              Export JSON backup
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => fileInput.current?.click()}>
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
          {preview && (
            <section aria-label="Backup preview">
              <h3>Review replacement</h3>
              <p>{preview.backup.vision || 'Blank vision'}</p>
              <table className="settings-table">
                <thead>
                  <tr>
                    <th>Records</th>
                    <th>Current</th>
                    <th>Incoming</th>
                  </tr>
                </thead>
                <tbody>
                  {(['quarters', 'goals', 'tasks', 'reviews'] as const).map((key) => (
                    <tr key={key}>
                      <th scope="row">{key}</th>
                      <td>{preview.current[key]}</td>
                      <td>{preview.incoming[key]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="settings-actions">
                <Button disabled={busy} onClick={() => setPreview(null)}>
                  Cancel
                </Button>
                <Button
                  disabled={busy}
                  variant="danger"
                  onClick={() => run('', confirmReplacement)}
                >
                  Replace plan
                </Button>
              </div>
            </section>
          )}
          {!user.demo && (
            <details>
              <summary>Recover an old browser plan</summary>
              <p>
                Use the original browser and the same email. This downloads a local copy and sends
                the plan for preview. Your old password stays on this device.
              </p>
              <form
                className="ui-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run('Checking browser plan…', recoverBrowserPlan);
                }}
              >
                <label>
                  Old browser password
                  <input type="password" required autoComplete="off" ref={legacyPassword} />
                </label>
                <Button type="submit" disabled={busy}>
                  Back up and preview
                </Button>
              </form>
            </details>
          )}
          <h3>Start a fresh plan</h3>
          <p className="settings-card-sub">
            Remove current planner data and start with a blank 2027 planner. This replaces all
            current planner data, so export a backup first.
          </p>
          <div className="settings-actions settings-destructive-actions">
            <Button variant="danger" disabled={busy} onClick={startFresh}>
              Start fresh
            </Button>
            {user.demo && (
              <Button variant="secondary" onClick={restoreSample}>
                Restore sample scenario
              </Button>
            )}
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
                  <td>{user.demo ? 'Browser localStorage' : 'Server account'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </section>
  );
}
