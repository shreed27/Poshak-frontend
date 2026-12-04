import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Phone, MessageCircle, Download, Power, Mail, Send, Check } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCatalog } from '../../context/CatalogContext';
import { downloadCsv, dt } from '../../lib/csv';

// Greeting used by the WhatsApp / Email buttons (sent from your own WhatsApp or mail app).
const greeting = (r, pos) => {
  const name = (r.name || r.email || '').trim().split(/[\s@]+/)[0] || 'there';
  return `Hi ${name}, thanks for joining the Pohsak waitlist! You're #${pos} in line. We're getting ready to start doorstep laundry in Bengaluru: free pickup & delivery, Wash & Fold ₹59/kg, Wash, Fold & Iron ₹89/kg, pay after weighing. We'll message you the day we start in ${r.area || 'your area'}. – Kartikay, Pohsak`;
};

// Pre-launch waitlist + the switch that opens ordering on launch day.
export const AdminWaitlist = ({ canEdit = true }) => {
  const { orderingOpen, reload } = useCatalog();
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sendMsg, setSendMsg] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('waitlist').select('*').order('joined_at', { ascending: false });
    if (err) { setError(/does not exist|schema cache/i.test(err.message) ? 'The waitlist is not set up in the database yet. Run migration 0018 in Supabase → SQL Editor.' : err.message); setRows([]); return; }
    setError(''); setRows(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = async () => {
    const next = !orderingOpen;
    if (next && !window.confirm('Open ordering? Everyone can place orders right away, and the website buttons change from “Join the waitlist” to “Schedule pickup”.')) return;
    if (!next && !window.confirm('Pause ordering? Customers will see the waitlist again and no new orders can be placed.')) return;
    setBusy(true);
    const { error: err } = await supabase.rpc('admin_set_setting', { p_key: 'ordering_open', p_value: next });
    setBusy(false);
    if (err) { setError(err.message); return; }
    setError(''); reload?.();
  };

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows || []).filter((r) => !s || [r.name, r.email, r.phone, r.area, r.pincode].some((v) => String(v || '').toLowerCase().includes(s)));
  }, [rows, q]);

  const byArea = useMemo(() => {
    const m = new Map();
    (rows || []).forEach((r) => { const k = (r.pincode || r.area || 'Unknown').trim(); m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [rows]);

  const pending = (rows || []).filter((r) => !r.welcomed_email_at || !r.welcomed_whatsapp_at).length;
  const sendAll = async () => {
    setSending(true); setSendMsg('');
    const { data, error: err } = await supabase.functions.invoke('waitlist-welcome', { body: { all: true } });
    setSending(false);
    if (err) {
      let m = err.message; try { m = (await err.context.json()).error || m; } catch { /* keep */ }
      setSendMsg(/not found|404/i.test(m + (err.context?.status || '')) ? 'Automatic welcomes are not switched on yet: deploy the waitlist-welcome function and add the email/WhatsApp keys (see the setup steps).' : m);
      return;
    }
    const parts = [];
    parts.push(data.email.skipped ? 'email not set up' : `${data.email.sent} email${data.email.sent === 1 ? '' : 's'} sent`);
    parts.push(data.whatsapp.skipped ? 'WhatsApp not set up' : `${data.whatsapp.sent} WhatsApp sent`);
    setSendMsg(parts.join(' · ') + (data.errors.length ? ` · ${data.errors.length} failed (see the person’s row)` : ''));
    load();
  };

  const exportCsv = () => downloadCsv('pohsak-waitlist', shown, [
    ['Joined', (r) => dt(r.joined_at)], ['Name', (r) => r.name || ''], ['Email', (r) => r.email || ''], ['Phone', (r) => r.phone || ''],
    ['Area', (r) => r.area || ''], ['Pincode', (r) => r.pincode || ''], ['Note', (r) => r.note || '']
  ]);

  return (
    <div className="wl">
      <div className={`ops-card wl-switch ${orderingOpen ? 'open' : 'closed'}`}>
        <div>
          <h3><Power size={16} /> Ordering is {orderingOpen ? 'OPEN' : 'PAUSED'}</h3>
          <p className="ops-muted">
            {orderingOpen
              ? 'Customers can place orders. Pause it to show the waitlist again.'
              : 'Customers can sign in and browse prices, but instead of ordering they join this waitlist. Open ordering on launch day.'}
          </p>
        </div>
        {canEdit && <button className={`ops-btn ${orderingOpen ? '' : 'ops-btn-primary'}`} disabled={busy} onClick={toggle}>{busy ? 'Saving…' : orderingOpen ? 'Pause ordering' : 'Open ordering'}</button>}
      </div>

      {error && <div className="ops-error" style={{ margin: '0 0 1rem' }}>{error}</div>}

      <div className="wl-stats">
        <div className="ops-card"><b>{rows ? rows.length : '…'}</b><span>people waiting</span></div>
        <div className="ops-card wl-areas"><span>Top areas</span><div>{byArea.length ? byArea.map(([k, n]) => <em key={k}>{k} · {n}</em>) : <small className="ops-muted">No signups yet</small>}</div></div>
      </div>

      <div className="ops-card">
        <div className="wl-tools">
          <div className="wl-search"><Search size={15} /><input placeholder="Search name, phone, area, pincode" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {canEdit && <button className="ops-btn ops-btn-primary" onClick={sendAll} disabled={sending || !pending}><Send size={14} /> {sending ? 'Sending…' : `Send welcome to ${pending} not yet welcomed`}</button>}
          <button className="ops-btn" onClick={exportCsv} disabled={!shown.length}><Download size={14} /> Export CSV</button>
        </div>
        {sendMsg && <p className="ops-ok" style={{ margin: '0 0 0.5rem' }}>{sendMsg}</p>}
        {rows === null && <p className="ops-muted">Loading…</p>}
        {rows && shown.length === 0 && <p className="ops-muted">{rows.length ? 'No matches.' : 'Nobody has joined yet. Share pohsak.com — anyone who signs in can join.'}</p>}
        {shown.map((r, i) => (
          <div key={r.user_id} className="wl-row">
            <span className="wl-n">{rows.length - rows.indexOf(r)}</span>
            <div className="wl-who">
              <b>{r.name || r.email || 'Customer'}</b>
              <span>{r.email}</span>
            </div>
            <div className="wl-where">
              <b>{r.area}{r.pincode ? ` · ${r.pincode}` : ''}</b>
              <span>Joined {dt(r.joined_at)}{r.note ? ` · “${r.note}”` : ''}</span>
              <span className="wl-sent">
                <em className={r.welcomed_email_at ? 'on' : ''}>{r.welcomed_email_at ? <Check size={11} /> : null} Email {r.welcomed_email_at ? 'sent' : 'not sent'}</em>
                <em className={r.welcomed_whatsapp_at ? 'on' : ''}>{r.welcomed_whatsapp_at ? <Check size={11} /> : null} WhatsApp {r.welcomed_whatsapp_at ? 'sent' : 'not sent'}</em>
                {r.welcome_error && <em className="err" title={r.welcome_error}>Last send failed</em>}
              </span>
            </div>
            <div className="wl-act">
              {r.phone && <a className="ops-btn" href={`tel:+91${r.phone}`}><Phone size={14} /> {r.phone}</a>}
              {r.phone && <a className="ops-btn" target="_blank" rel="noreferrer" href={`https://wa.me/91${r.phone}?text=${encodeURIComponent(greeting(r, rows.length - rows.indexOf(r)))}`}><MessageCircle size={14} /> WhatsApp</a>}
              {r.email && <a className="ops-btn" href={`mailto:${r.email}?subject=${encodeURIComponent(`You're on the Pohsak waitlist (#${rows.length - rows.indexOf(r)})`)}&body=${encodeURIComponent(greeting(r, rows.length - rows.indexOf(r)))}`}><Mail size={14} /> Email</a>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
