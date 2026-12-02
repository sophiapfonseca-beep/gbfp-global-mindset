import { useMemo, useState } from 'react';
import { fmt } from '../components/Charts.jsx';

/**
 * Program-team page: view/export results, create a new private link for a
 * participant, and delete test data. Protected by ADMIN_KEY (server-side);
 * the key is kept only in memory while this page is open.
 */
async function call(key, body) {
  const res = await fetch('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Server responded ${res.status}`);
  return data;
}

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export default function Admin() {
  const [key, setKey] = useState('');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showTests, setShowTests] = useState(false);
  const [links, setLinks] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const visible = useMemo(() => (rows || []).filter((r) => showTests || !r.isTest), [rows, showTests]);
  const testCount = (rows || []).filter((r) => r.isTest).length;

  async function load(e) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await call(key, { action: 'list' });
      setRows(data.rows);
    } catch (err) {
      setError(err.message);
      setRows(null);
    } finally {
      setBusy(false);
    }
  }

  async function issue(submissionId) {
    try {
      const { token } = await call(key, { action: 'issue-link', submissionId });
      setLinks((l) => ({ ...l, [submissionId]: `${window.location.origin}/result?t=${token}` }));
      setRows((rs) => rs.map((r) => (r.submissionId === submissionId ? { ...r, hasLink: true } : r)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteTests() {
    if (!confirmDelete) return setConfirmDelete(true);
    setConfirmDelete(false);
    try {
      const { deleted } = await call(key, { action: 'delete-tests' });
      setNotice(`${deleted} test result(s) deleted.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function downloadCsv() {
    const head = ['Name', 'E-mail', 'Submitted at', 'Overall', 'Intellectual Capital', 'Psychological Capital', 'Social Capital', 'Test', 'Submission ID', 'Scoring version'];
    const lines = visible.map((r) =>
      [r.name, r.email, r.submittedAt, r.overall, r.intellectual, r.psychological, r.social, r.isTest ? 'yes' : 'no', r.submissionId, r.scoringVersion]
        .map(csvCell)
        .join(','),
    );
    const blob = new Blob(['﻿' + [head.map(csvCell).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `global-mindset-results-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <section className="wrap admin">
      <p className="eyebrow">GBFP · Program team</p>
      <h1 className="admin__title">Results administration</h1>

      {rows === null ? (
        <form className="admin__login" onSubmit={load}>
          <label htmlFor="admin-key">Admin key</label>
          <input
            id="admin-key"
            type="password"
            autoComplete="current-password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            required
          />
          <button className="btn btn--primary" type="submit" disabled={busy || !key}>
            {busy ? 'Checking…' : 'Open results'}
          </button>
          {error && <p className="notice notice--error" role="alert">{error}</p>}
        </form>
      ) : (
        <>
          <div className="admin__bar">
            <span>
              {visible.length} result(s){!showTests && testCount ? ` · ${testCount} test result(s) hidden` : ''}
            </span>
            <label className="admin__check">
              <input type="checkbox" checked={showTests} onChange={(e) => setShowTests(e.target.checked)} /> Show test data
            </label>
            <span className="admin__spacer" />
            <button className="btn btn--ghost" type="button" onClick={load} disabled={busy}>Refresh</button>
            <button className="btn btn--primary" type="button" onClick={downloadCsv} disabled={!visible.length}>Download CSV</button>
            {testCount > 0 && (
              <button className="btn btn--ghost" type="button" onClick={deleteTests}>
                {confirmDelete ? 'Click again to confirm' : 'Delete test data'}
              </button>
            )}
          </div>
          {notice && <p className="notice notice--ok" role="status">{notice}</p>}
          {error && <p className="notice notice--error" role="alert">{error}</p>}

          <div className="admin__table-wrap">
            <table className="admin__table">
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Submitted</th>
                  <th className="num">Overall</th>
                  <th className="num">Intellectual</th>
                  <th className="num">Psychological</th>
                  <th className="num">Social</th>
                  <th>Private link</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.submissionId} className={r.isTest ? 'is-test' : ''}>
                    <td>
                      <strong>{r.name || '—'}</strong>
                      {r.isTest && <span className="admin__tag">TEST</span>}
                      <br />
                      <span className="muted">{r.email}</span>
                    </td>
                    <td>{r.submittedAt ? new Date(r.submittedAt).toLocaleString('en-GB') : ''}</td>
                    <td className="num">{fmt(r.overall)}</td>
                    <td className="num">{fmt(r.intellectual)}</td>
                    <td className="num">{fmt(r.psychological)}</td>
                    <td className="num">{fmt(r.social)}</td>
                    <td>
                      {links[r.submissionId] ? (
                        <input className="admin__link" readOnly value={links[r.submissionId]} onFocus={(e) => e.target.select()} />
                      ) : (
                        <button className="btn btn--small" type="button" onClick={() => issue(r.submissionId)}>
                          {r.hasLink ? 'Create new link' : 'Create link'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {!visible.length && (
                  <tr>
                    <td colSpan={7} className="muted">No results yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="fineprint">
            Creating a new link replaces the participant’s previous link (the old one stops working). Links are shown
            only once — copy and send it to the participant.
          </p>
        </>
      )}
    </section>
  );
}
