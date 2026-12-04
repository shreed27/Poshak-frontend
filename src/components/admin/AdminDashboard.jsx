import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, MapPin, Phone, Navigation, RefreshCw, LogOut, UserCheck, ChevronRight, XCircle, LayoutDashboard, ShoppingBag, Users, Wallet, LifeBuoy, Bike, Shirt, Radar, Activity, FileQuestion, Settings, ScrollText, UserCog, Search, Download, RotateCcw, ListChecks } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { withSecrets, subscribeOrders } from '../../lib/ordersApi';
import { STATUS_LABEL, FLOW, nextStatus, ACTIVE_STATUSES } from '../../lib/orderStatus';
import { L, createMap, homeIcon, riderIcon } from '../main-app/mapKit';
import { OpsGate } from './OpsGate';
import { AdminSettings } from './AdminSettings';
import { AdminTickets } from './AdminTickets';
import { AdminPartners } from './AdminPartners';
import { AdminLive } from './AdminLive';
import { AdminSystem } from './AdminSystem';
import { AdminQuotes } from './AdminQuotes';
import { fmtMin, freshness, agoText } from '../../lib/tracking';
import { NotificationBell } from '../NotificationBell';
import { InvoiceButton } from '../InvoiceButton';
import { useSignedUrls } from '../../lib/photos';
import { downloadCsv } from '../../lib/csv';
import { AdminAnalytics } from './AdminAnalytics';
import { AdminCustomers } from './AdminCustomers';
import { AdminFinance } from './AdminFinance';
import { AdminAudit } from './AdminAudit';
import { RefundDialog } from './RefundDialog';
import { useCustomerPhotos } from '../../lib/photos';
import { AdminWaitlist } from './AdminWaitlist';

// Photos the customer attached when booking (stored privately under the order's id).
const CustomerPhotos = ({ order }) => {
  const stored = useCustomerPhotos(order.dbId);
  const list = [...(order.attachedPhotos || []), ...stored];
  if (!list.length) return null;
  return <div><p className="ops-line">Customer photos</p><div className="ops-photos">{list.map((u, i) => <a key={i} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" /></a>)}</div></div>;
};
import './ops2.css';

const SELECT = '*, order_events(status, created_at)';

// No pickup slots any more: the customer is told a delivery partner is being assigned, so flag orders nobody has taken.
const WAIT_WARN_MIN = 10;
const fmtWait = (m) => (m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`);
const waitingMin = (o) => (o.dbStatus === 'placed' && o.createdAtIso ? Math.floor((Date.now() - new Date(o.createdAtIso).getTime()) / 60000) : 0);

const beep = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.16);
      o.start(ctx.currentTime + i * 0.18);
      o.stop(ctx.currentTime + i * 0.18 + 0.17);
    });
  } catch { /* audio blocked until first interaction */ }
};

const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`;
};

// Pins for every selected/active order + the selected order's route.
const OpsMap = ({ orders, selected, onSelect }) => {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const layer = useRef(null);
  const fitted = useRef(false);

  useEffect(() => {
    const first = orders[0]?.customerLocation || { lat: 20.59, lng: 78.96 };
    const map = createMap(elRef.current, first, orders.length ? 12 : 5);
    layer.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => map.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    layer.current.clearLayers();
    const pts = [];
    orders.forEach((o) => {
      const p = o.customerLocation;
      pts.push([p.lat, p.lng]);
      L.marker([p.lat, p.lng], { icon: homeIcon() })
        .on('click', () => onSelect(o.dbId))
        .bindTooltip(`#${o.orderId} · ${o.statusLabel}`, { direction: 'top', offset: [0, -34] })
        .addTo(layer.current);
      if (o.captainLocation && o.status === 'active') {
        L.marker([o.captainLocation.lat, o.captainLocation.lng], { icon: riderIcon() }).addTo(layer.current);
      }
    });
    if (!fitted.current && pts.length) {
      map.fitBounds(pts, { padding: [40, 40], maxZoom: 14 });
      fitted.current = true;
    }
  }, [orders, selected, onSelect]);

  useEffect(() => {
    if (selected && mapRef.current) mapRef.current.flyTo([selected.customerLocation.lat, selected.customerLocation.lng], 14, { duration: 0.5 });
  }, [selected?.dbId]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={elRef} className="ops-map" />;
};


// Add / remove the people who can sign in as admin ("makers") or delivery partner. No SQL needed.
const Team = ({ myEmail, canEdit = true }) => {
  const [staff, setStaff] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('admin');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [{ data: st }, { data: pr }] = await Promise.all([
      supabase.from('staff_emails').select('*').order('added_at', { ascending: false }),
      supabase.from('profiles').select('email, name, role')
    ]);
    setStaff(st || []);
    setProfiles(pr || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, ok) => {
    const { error: err } = await fn();
    if (err) { setError(err.message); setMsg(''); } else { setError(''); setMsg(ok); load(); }
  };
  const add = (e) => {
    e.preventDefault();
    run(() => supabase.rpc('admin_add_staff', { p_email: email, p_role: role, p_name: name, p_phone: phone, p_vehicle: vehicle }), `${name || email} added as ${role === 'admin' ? 'admin' : role === 'cleaner' ? 'laundry partner' : 'delivery partner'}`)
      .then(() => { setEmail(''); setName(''); setPhone(''); setVehicle(''); });
  };
  const signedIn = (em) => profiles.some((p) => p.email?.toLowerCase() === em.toLowerCase());
  const link = window.location.origin;

  return (
    <div className="ops-team">
      <div className="ops-card">
        <h3>How the team signs in</h3>
        <p className="ops-muted">Everyone uses the normal Pohsak Google login. Their Gmail decides where they land: admins go to this dashboard, riders to the rider app, laundromats to the laundry app. Nothing separate to share.</p>
        <div className="ops-linkbox">
          <code>{link}</code>
          <button className="ops-btn" onClick={() => { navigator.clipboard?.writeText(link); setMsg('Link copied'); }}>Copy</button>
        </div>
      </div>

      {canEdit && (
      <div className="ops-card">
        <h3>Add an admin</h3>
        <p className="ops-muted">New admins start as <b>view-only</b>: they can see everything but can’t change anything. Give someone full access below if they need it. Add delivery partners under <b>Riders</b> and laundry partners under <b>Laundromats</b>.</p>
        <form className="ops-addform" onSubmit={add}>
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="admin">Admin (starts view-only)</option>
          </select>
          <input type="email" required placeholder="Their Google email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input required={role !== 'admin'} placeholder="Full name (customers see this)" value={name} onChange={(e) => setName(e.target.value)} />
          <input required={role !== 'admin'} inputMode="numeric" placeholder="Mobile number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          {role === 'captain' && <input placeholder="Vehicle (optional) e.g. Splendor KA01AB1234" value={vehicle} onChange={(e) => setVehicle(e.target.value)} />}
          <button className="ops-btn ops-btn-primary">Add</button>
        </form>
        {msg && <p className="ops-ok">{msg}</p>}
        {error && <div className="ops-error" style={{ margin: '0.5rem 0 0' }}>{error}</div>}
      </div>
      )}

      <div className="ops-card">
        <h3>Who has access ({staff.length})</h3>
        {staff.length === 0 && <p className="ops-muted">Nobody yet.</p>}
        {staff.map((m) => (
          <div key={m.email} className="ops-staffrow">
            <div>
              <b>{m.name || m.email}</b>
              <span>{m.email}{m.phone ? ` · ${m.phone}` : ''}{m.vehicle ? ` · ${m.vehicle}` : ''}</span>
              <span>
                {m.role === 'admin' ? 'Admin' : m.role === 'cleaner' ? 'Laundry partner' : 'Delivery partner'} · {signedIn(m.email) ? 'has signed in' : 'not signed in yet'}
                {m.role === 'admin' && <em className={`ops-access ${m.view_only ? 'view' : 'full'}`}>{m.view_only ? 'View only' : 'Full access'}</em>}
              </span>
            </div>
            {m.email.toLowerCase() === (myEmail || '').toLowerCase()
              ? <em>you</em>
              : canEdit && (
                <div className="ops-row" style={{ gap: '0.5rem' }}>
                  {m.role === 'admin' && (
                    <button className="ops-btn" onClick={() => run(() => supabase.rpc('admin_set_admin_access', { p_email: m.email, p_view_only: !m.view_only }), m.view_only ? `${m.name || m.email} now has full access` : `${m.name || m.email} is now view-only`)}>
                      {m.view_only ? 'Give full access' : 'Make view-only'}
                    </button>
                  )}
                  <button className="ops-btn ops-btn-danger" onClick={() => window.confirm(`Remove ${m.email}?`) && run(() => supabase.rpc('admin_remove_staff', { p_email: m.email }), `${m.email} removed`)}>Remove</button>
                </div>
              )}
          </div>
        ))}
      </div>
    </div>
  );
};

const STAGE_LABEL = { pickup: 'Picked up', cleaner_in: 'Received at laundry', cleaner_out: 'Cleaned', delivery: 'Delivered' };
const OrderChecks = ({ order }) => {
  const stages = Object.values(order.checks || {});
  const paths = stages.flatMap((c) => c.photos || []);
  const urls = useSignedUrls(paths);
  if (stages.length === 0) return null;
  return (
    <div className="ops-checks">
      {stages.map((c) => (
        <div key={c.stage} className="ops-check-row">
          <b>{STAGE_LABEL[c.stage]}</b> · {c.piece_count ?? '–'} pieces{c.notes ? ` · ${c.notes}` : ''}
          {c.checklist?.length > 0 && <span> · {c.checklist.map((x) => `${x.count} ${x.type}`).join(', ')}</span>}
          <div className="ops-photos">{(c.photos || []).map((p) => urls[p] && <a key={p} href={urls[p]} target="_blank" rel="noreferrer"><img src={urls[p]} alt="" /></a>)}</div>
        </div>
      ))}
    </div>
  );
};

const NAV = [
  ['overview', 'Overview', LayoutDashboard], ['waitlist', 'Waitlist', ListChecks], ['orders', 'Orders', ShoppingBag], ['quotes', 'Quotes', FileQuestion], ['live', 'Live map', Radar], ['customers', 'Customers', Users], ['riders', 'Riders', Bike], ['laundromats', 'Laundromats', Shirt],
  ['finance', 'Finance', Wallet], ['tickets', 'Complaints', LifeBuoy], ['settings', 'Prices & settings', Settings], ['audit', 'Audit log', ScrollText], ['system', 'System health', Activity], ['team', 'Team & admins', UserCog]
];

const Dashboard = () => {
  const { session, logout } = useAuth();
  const [access, setAccess] = useState('full');   // 'full' | 'view' (view-only admins can look, not change)
  useEffect(() => { supabase.rpc('my_admin_access').then(({ data }) => { if (data) setAccess(data); }); }, []);
  const [rows, setRows] = useState([]);
  const [captains, setCaptains] = useState([]);
  const [cleaners, setCleaners] = useState([]);
  const [cashRows, setCashRows] = useState([]);
  const [view, setView] = useState('overview');
  const [search, setSearch] = useState('');
  const [refundFor, setRefundFor] = useState(null);
  const [okMsg, setOkMsg] = useState('');
  const [alerts, setAlerts] = useState([]);
  const [ticketCount, setTicketCount] = useState(0);
  const [quoteCount, setQuoteCount] = useState(0);
  const [filter, setFilter] = useState('active');
  const [selectedId, setSelectedId] = useState(null);
  const [flash, setFlash] = useState(null);
  const [error, setError] = useState('');
  const known = useRef(null);
  const unseen = useRef(0);
  // Ask once for permission to show new-order notifications, and clear the tab-title count when the admin looks again.
  useEffect(() => {
    try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch { /* ignore */ }
    const base = document.title;
    const onVis = () => { if (!document.hidden) { unseen.current = 0; document.title = base; } };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); document.title = base; };
  }, []);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('orders').select(SELECT).order('created_at', { ascending: false }).limit(300);
    if (err) { setError(err.message); return; }
    setError('');
    const list = await withSecrets(data);
    if (known.current) {
      const fresh = list.filter((o) => !known.current.has(o.dbId));
      if (fresh.length) {
        beep();
        const text = `New order #${fresh[0].orderId} · ₹${fresh[0].totalAmount}`;
        setFlash(text);
        setTimeout(() => setFlash(null), 6000);
        // Also reach the admin when this tab is in the background: a system notification + count in the tab title.
        if (document.hidden) {
          unseen.current += fresh.length;
          document.title = `(${unseen.current}) New order · Pohsak Ops`;
          try {
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification('Pohsak: new order', { body: `${text}\n${fresh[0].pickupSlot || ''}`, tag: 'poshak-new-order', icon: '/icon-192.png' });
            }
          } catch { /* some mobile browsers only allow notifications from a service worker */ }
        }
      }
    }
    known.current = new Set(list.map((o) => o.dbId));
    setRows(list);
    const { data: al } = await supabase.from('ops_alerts').select('*').is('resolved_at', null).order('created_at', { ascending: false });
    setAlerts((prev) => {
      if (known.current && (al || []).some((a) => !prev.some((p) => p.id === a.id))) beep();
      return al || [];
    });
    const { count: tc } = await supabase.from('tickets').select('id', { count: 'exact', head: true }).in('status', ['open', 'in_review']);
    setTicketCount(tc || 0);
    const { count: qc, error: qe } = await supabase.from('quote_requests').select('id', { count: 'exact', head: true }).eq('status', 'requested');
    if (!qe) setQuoteCount(qc || 0);
    const { data: cash } = await supabase.from('payments').select('amount, collected_by').eq('method', 'cash').eq('deposited', false);
    setCashRows(cash || []);
  }, []);

  // Unanswered captain offers go back to the queue; this keeps them moving while the dashboard is open.
  useEffect(() => {
    const id = setInterval(() => supabase.rpc('expire_stale_offers').then(() => load()), 60000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    load();
    supabase.from('profiles').select('id,name,email,phone,is_online,last_seen_at').eq('role', 'captain').then(({ data }) => setCaptains(data || []));
    supabase.from('profiles').select('id,name,email').eq('role', 'cleaner').then(({ data }) => setCleaners(data || []));
    return subscribeOrders('admin', load);
  }, [load]);

  // Re-check every 30 s for orders that have waited too long, and chime when a new one crosses the line.
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((n) => n + 1), 30000); return () => clearInterval(id); }, []);
  const waitingCount = rows.filter((o) => waitingMin(o) >= WAIT_WARN_MIN).length;
  const lastWaiting = useRef(0);
  useEffect(() => { if (waitingCount > lastWaiting.current) beep(); lastWaiting.current = waitingCount; }, [waitingCount]);

  const counts = useMemo(() => {
    const today = new Date().toDateString();
    const delivered = rows.filter((o) => o.dbStatus === 'delivered' && new Date(o.updatedAtIso).toDateString() === today);
    return {
      fresh: rows.filter((o) => o.dbStatus === 'placed').length,
      progress: rows.filter((o) => ACTIVE_STATUSES.includes(o.dbStatus) && o.dbStatus !== 'placed').length,
      delivered: delivered.length,
      revenue: delivered.reduce((a, o) => a + o.totalAmount, 0)
    };
  }, [rows]);

  const shown = useMemo(() => rows.filter((o) => {
    if (filter === 'active') return ACTIVE_STATUSES.includes(o.dbStatus);
    if (filter === 'new') return o.dbStatus === 'placed';
    if (filter === 'done') return o.dbStatus === 'delivered';
    if (filter === 'cancelled') return o.dbStatus === 'cancelled';
    return true;
  }).filter((o) => {
    if (!search.trim()) return true;
    return `${o.orderId} ${o.customerName} ${o.customerPhone || ''} ${o.customerEmail || ''} ${o.serviceName} ${o.rider?.name || ''}`.toLowerCase().includes(search.trim().toLowerCase());
  }), [rows, filter, search]);

  const selected = rows.find((o) => o.dbId === selectedId) || null;
  const select = useCallback((id) => setSelectedId(id), []);

  // Every change goes through a server function that re-checks you are an admin.
  const act = async (fn) => {
    const { error: err } = await fn();
    if (err) setError(err.message); else { setError(''); load(); }
  };
  const setStatus = (o, status) => act(() => supabase.rpc('admin_set_status', { p_id: o.dbId, p_status: status }));
  const assignLaundry = (o, id) => act(() => supabase.rpc('admin_assign_cleaner', { p_id: o.dbId, p_cleaner: id || null }));
  const assign = (o, captainId) => captainId && act(() => supabase.rpc('admin_assign_captain', { p_id: o.dbId, p_captain: captainId }));
  const refund = (o) => setRefundFor(o);
  const exportOrders = () => downloadCsv('poshak-orders', shown, [
    ['Order', (o) => o.orderId], ['Placed', (o) => o.createdAtIso], ['Status', (o) => o.statusLabel], ['Customer', (o) => o.customerName], ['Phone', (o) => o.customerPhone || ''],
    ['Service', (o) => o.serviceName], ['Pickup slot', (o) => o.pickupSlot], ['Captain', (o) => o.rider?.name || ''], ['Total (INR)', (o) => o.totalAmount],
    ['Paid (INR)', (o) => o.paidAmount], ['Refunded (INR)', (o) => o.refundedAmount], ['Payment', (o) => o.paymentMode]
  ]);

  const cashByCaptain = useMemo(() => {
    const m = new Map();
    cashRows.forEach((r) => m.set(r.collected_by, (m.get(r.collected_by) || 0) + Number(r.amount)));
    return [...m.entries()].map(([id, amount]) => ({ id, amount, name: captains.find((c) => c.id === id)?.name || captains.find((c) => c.id === id)?.email || 'Captain' }));
  }, [cashRows, captains]);

  return (
    <div className="ops-root">
      <header className="ops-top">
        <div className="ops-brand">Pohsak <span>Ops</span></div>
        <div className="ops-top-right">
          <NotificationBell userId={session.user.id} />
          <span className="ops-user">{session.user.email}</span>
          <button className="ops-icon" onClick={load} title="Refresh"><RefreshCw size={16} /></button>
          <button className="ops-icon" onClick={logout} title="Sign out"><LogOut size={16} /></button>
        </div>
      </header>

      <div className="ops-shell">
      <nav className="ops-nav">
        {NAV.map(([k, l, Icon]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}><Icon size={17} /><span>{l}</span>{k === 'orders' && alerts.length > 0 ? <span className="ops-dot">{alerts.length}</span> : null}{k === 'tickets' && ticketCount > 0 ? <span className="ops-dot">{ticketCount}</span> : null}{k === 'quotes' && quoteCount > 0 ? <span className="ops-dot">{quoteCount}</span> : null}</button>)}
      </nav>
      <main className="ops-main">

      {access === 'view' && (
        <div className="ops-viewonly-banner"><b>View-only access.</b> You can see everything, but you can’t make changes. Ask the owner if you need to change something.</div>
      )}
      {flash && <div className="ops-flash"><Bell size={16} /> {flash}</div>}
      {waitingCount > 0 && (
        <div className="ops-flash ops-flash-warn"><Bell size={16} /> {waitingCount} order{waitingCount > 1 ? 's are' : ' is'} waiting more than {WAIT_WARN_MIN} min for a delivery partner. Customers see “Assigning a delivery partner”.</div>
      )}
      {error && <div className="ops-error">{error}</div>}

      {okMsg && <div className="ops-ok-bar" onClick={() => setOkMsg('')}>{okMsg}</div>}
      {view === 'waitlist' ? <AdminWaitlist canEdit={access === 'full'} /> : view === 'quotes' ? <AdminQuotes onCount={setQuoteCount} /> : view === 'system' ? <AdminSystem /> : view === 'live' ? <AdminLive /> : view === 'overview' ? <AdminAnalytics /> : view === 'customers' ? <AdminCustomers /> : view === 'finance' ? <AdminFinance /> : view === 'audit' ? <AdminAudit /> : view === 'team' ? <Team myEmail={session.user.email} canEdit={access === 'full'} /> : view === 'settings' ? <AdminSettings /> : view === 'tickets' ? <AdminTickets onCount={setTicketCount} /> : view === 'riders' ? <AdminPartners role="captain" /> : view === 'laundromats' ? <AdminPartners role="cleaner" /> : (<>
      {alerts.length > 0 && (
        <div className="ops-alerts">
          {alerts.map((a) => (
            <div key={a.id} className={`ops-alert ${a.severity}`}>
              <b>{a.kind.replace(/_/g, ' ')}</b>
              <span>{a.message}</span>
              <button className="ops-btn" onClick={() => act(() => supabase.rpc('admin_resolve_alert', { p_id: a.id }))}>Resolve</button>
            </div>
          ))}
        </div>
      )}

      <div className="ops-stats">
        <div className="ops-stat ops-stat-hot"><b>{counts.fresh}</b><span>New (unassigned)</span></div>
        <div className="ops-stat"><b>{counts.progress}</b><span>In progress</span></div>
        <div className="ops-stat"><b>{counts.delivered}</b><span>Delivered today</span></div>
        <div className="ops-stat"><b>₹{counts.revenue}</b><span>Revenue today</span></div>
      </div>

      {cashByCaptain.length > 0 && (
        <div className="ops-cash">
          <b>Cash with captains (not yet deposited)</b>
          {cashByCaptain.map((c) => (
            <div key={c.id} className="ops-cash-row">
              <span>{c.name}</span><b>₹{c.amount}</b>
              <button className="ops-btn" onClick={() => window.confirm(`Received ₹${c.amount} from ${c.name}?`) && act(() => supabase.rpc('admin_mark_cash_deposited', { p_captain: c.id }))}>
                Mark deposited
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="ops-grid">
        <section className="ops-col">
          <div className="ord-tools">
            <div className="search"><Search size={14} /><input placeholder="Search order, name, phone, captain" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            <button className="ops-icon" title="Export these orders to CSV" onClick={exportOrders}><Download size={15} /></button>
          </div>
          <div className="ops-tabs">
            {[['active', 'Active'], ['new', 'New'], ['done', 'Delivered'], ['cancelled', 'Cancelled'], ['all', 'All']].map(([k, l]) => (
              <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>
          <div className="ops-list">
            {shown.length === 0 && <div className="ops-empty">No orders here yet. New orders appear instantly.</div>}
            {shown.map((o) => (
              <button key={o.dbId} className={`ops-order ${selectedId === o.dbId ? 'sel' : ''} s-${o.dbStatus}`} onClick={() => select(o.dbId)}>
                <div className="ops-order-top">
                  <b>#{o.orderId}</b>
                  <span className={`ops-badge b-${o.dbStatus}`}>{o.assignment === 'offered' && o.dbStatus === 'captain_assigned' ? 'Offered…' : STATUS_LABEL[o.dbStatus]}</span>
                </div>
                <div className="ops-order-cust">
                  <b>{o.customerName || o.customerEmail || 'Customer'}</b>
                  {o.customerPhone && <a href={`tel:${String(o.customerPhone).replace(/[^+\d]/g, '')}`} onClick={(e) => e.stopPropagation()}>{o.customerPhone}</a>}
                </div>
                <div className="ops-order-addr">{[o.pickupAddress, o.landmark && `near ${o.landmark}`].filter(Boolean).join(' · ') || 'No address'}</div>
                <div className="ops-order-name">{o.serviceName}</div>
                {o.specialInstructions && <div className="ops-order-note">“{o.specialInstructions}”</div>}
                <div className="ops-order-meta">{o.finalAmount == null && (o.bookedItems || []).some((it) => it.by_weight) ? 'To be weighed' : `₹${o.totalAmount}`} · {o.paymentStatus === 'paid' ? 'Paid' : o.paidAmount > 0 ? 'Part paid' : 'COD'} · {o.pickupSlot}</div>
                {waitingMin(o) >= WAIT_WARN_MIN && <div className="ops-waiting">Waiting {fmtWait(waitingMin(o))} for a delivery partner — assign now</div>}
                <div className="ops-order-meta">{ago(o.createdAtIso)}{o.rider ? ` · ${o.rider.name}` : ' · unassigned'}{o.eta ? <b className="ops-eta"> · ETA {fmtMin(o.eta.minutes)}</b> : ''}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="ops-col ops-detail">
          <OpsMap orders={shown} selected={selected} onSelect={select} />
          {selected ? (
            <div className="ops-card">
              <div className="ops-order-top">
                <h3>#{selected.orderId}</h3>
                <span className={`ops-badge b-${selected.dbStatus}`}>{STATUS_LABEL[selected.dbStatus]}</span>
              </div>
              <p className="ops-line"><MapPin size={14} /> {selected.pickupAddress}</p>
              <p className="ops-line"><Navigation size={14} />
                <a target="_blank" rel="noreferrer"
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selected.customerLocation.lat},${selected.customerLocation.lng}`}>
                  Open in Google Maps
                </a>
              </p>
              {selected.eta && (() => { const f = freshness(selected.captainUpdatedAt); return (
                <p className="ops-line"><Navigation size={14} /> <span><b>Live:</b> {selected.rider?.name || 'Rider'} is {fmtMin(selected.eta.minutes)} ({selected.eta.km} km) from the {selected.eta.leg === 'delivery' ? 'drop' : 'pickup'} · GPS {f.state === 'live' ? 'live' : `updated ${agoText(f.secs)}`}</span></p>
              ); })()}
              <p className="ops-line"><b>{selected.serviceName}</b></p>
              <p className="ops-line">
                {selected.finalAmount != null ? `Final ₹${selected.finalAmount} (estimate was ₹${selected.estimatedAmount})` : `Estimate ₹${selected.estimatedAmount} — not weighed yet`}
                {' · '}Paid ₹{selected.paidAmount} · Due ₹{selected.dueAmount}
              </p>
              <p className="ops-line">Slot: {selected.pickupSlot} · {selected.paidAmount > 0 ? `Paid online ₹${selected.paidAmount}` : 'Pay on delivery'} · {selected.customerName}{selected.customerPhone ? ` · ${selected.customerPhone}` : ''}</p>
              {selected.refundDue > 0 && (
                <p className="ops-line" style={{ color: '#b45309' }}>
                  Refund owed: <b>₹{selected.refundDue}</b> <button className="ops-btn" onClick={() => refund(selected)}>Record refund</button>
                </p>
              )}
              {selected.paidAmount - selected.refundedAmount > 0 && (
                <p className="ops-line"><RotateCcw size={14} /> {selected.refundedAmount > 0 ? `Refunded ₹${selected.refundedAmount} so far · ` : ''}<button className="ops-btn" onClick={() => refund(selected)}>Refund…</button></p>
              )}
              {selected.specialInstructions && <p className="ops-line">Note: {selected.specialInstructions}</p>}
              <p className="ops-line">Pickup OTP <b>{selected.pickupOtp}</b> · Delivery OTP <b>{selected.deliveryOtp}</b></p>
              <OrderChecks order={selected} />
              {selected.dbStatus === 'delivered' && <p className="ops-line"><InvoiceButton orderId={selected.dbId} className="ops-btn" /></p>}
              <CustomerPhotos order={selected} />

              {selected.status === 'active' && (
                <>
                  <div className="ops-assign">
                    <UserCheck size={15} />
                    <select value={selected.rider ? (captains.find((c) => (c.name || c.email) === selected.rider.name)?.id || '') : ''}
                      onChange={(e) => assign(selected, e.target.value)}>
                      <option value="">{captains.length ? 'Assign captain…' : 'No captains yet (set role in Supabase)'}</option>
                      {captains.map((c) => <option key={c.id} value={c.id}>{c.is_online ? '● ' : '○ '}{c.name || c.email}{c.is_online ? ' (online)' : ' (offline)'}</option>)}
                    </select>
                    {selected.assignment === 'unassigned' || selected.dbStatus === 'placed' ? <button className="ops-btn" onClick={() => act(async () => { const r = await supabase.rpc('admin_auto_assign', { p_id: selected.dbId }); if (!r.error && !r.data) return { error: { message: 'No online captain available right now' } }; return r; })}>Auto-assign</button> : null}
                    {selected.rider?.phone && <a className="ops-icon" href={`tel:${selected.rider.phone}`}><Phone size={15} /></a>}
                  </div>

                  <div className="ops-assign">
                    <Shirt size={15} />
                    <select value={selected.cleanerId || ''} disabled={['cleaning', 'ready', 'out_for_delivery'].includes(selected.dbStatus) && !!selected.cleanerId} onChange={(e) => assignLaundry(selected, e.target.value)}>
                      <option value="">{cleaners.length ? 'Laundromat: open pool (first to claim)' : 'No laundromats yet — add under Laundromats'}</option>
                      {cleaners.map((c) => <option key={c.id} value={c.id}>{c.name || c.email}</option>)}
                    </select>
                  </div>

                  <div className="ops-actions">
                    {nextStatus(selected.dbStatus) && (
                      <button className="ops-btn ops-btn-primary" onClick={() => setStatus(selected, nextStatus(selected.dbStatus))}>
                        Mark {STATUS_LABEL[nextStatus(selected.dbStatus)]} <ChevronRight size={14} />
                      </button>
                    )}
                    <select value={selected.dbStatus} onChange={(e) => setStatus(selected, e.target.value)}>
                      {FLOW.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                    </select>
                    <button className="ops-btn ops-btn-danger" onClick={() => window.confirm('Cancel this order?') && setStatus(selected, 'cancelled')}>
                      <XCircle size={14} /> Cancel
                    </button>
                  </div>
                </>
              )}
              {selected.rating && <p className="ops-line">Customer rating: {'★'.repeat(selected.rating)}</p>}
            </div>
          ) : (
            <div className="ops-card ops-empty">Select an order to see details and take action.</div>
          )}
        </section>
      </div>
      </>)}
      </main>
      </div>
      {refundFor && <RefundDialog order={refundFor} onClose={() => setRefundFor(null)} onDone={(m) => { setRefundFor(null); setOkMsg(m); load(); }} />}
    </div>
  );
};

export const AdminDashboard = () => (
  <OpsGate title="Pohsak Admin" roles={['admin']} kind="admin">
    <Dashboard />
  </OpsGate>
);
