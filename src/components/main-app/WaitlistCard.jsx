import React, { useEffect, useState } from 'react';
import { Check, Clock } from 'lucide-react';
import { supabase } from '../../lib/supabase';

// Pre-launch: ordering is closed, so signed-in customers join the waitlist instead.
export const WaitlistCard = ({ user, defaultPhone = '', defaultArea = '' }) => {
  const [mine, setMine] = useState(undefined);        // undefined = loading, null = not joined, object = joined
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState(defaultPhone);
  const [area, setArea] = useState(defaultArea);
  const [pincode, setPincode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase || !user?.isSupabase) { setMine(null); return; }
    supabase.rpc('my_waitlist').then(({ data }) => {
      setMine(data || null);
      if (data) { setPhone(data.phone || defaultPhone); setArea(data.area || defaultArea); setPincode(data.pincode || ''); }
    });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const join = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    const { data, error: err } = await supabase.rpc('join_waitlist', { p_phone: phone, p_area: area, p_pincode: pincode || null });
    setBusy(false);
    if (err) { setError(err.message); return; }
    setMine({ ...data, phone, area, pincode });
    // Welcome email / WhatsApp (sent by the server once; skipped quietly if not set up yet).
    if (data?.new) supabase.functions.invoke('waitlist-welcome', { body: {} }).catch(() => {});
    setEditing(false);
  };

  if (mine === undefined) return <div className="qc-wait"><p className="qc-sub">Loading…</p></div>;

  if (mine && !editing) {
    return (
      <div className="qc-wait joined">
        <div className="qc-wait-ic ok"><Check size={20} strokeWidth={3} /></div>
        <div style={{ minWidth: 0 }}>
          <b>You’re on the waitlist · #{mine.position}</b>
          <p>We’ll call or message you on {mine.phone} the day we start in {mine.area}. {mine.total > 1 ? `${mine.total} people are waiting.` : ''}</p>
          <button type="button" className="qc-link-muted" onClick={() => setEditing(true)}>Change my details</button>
        </div>
      </div>
    );
  }

  return (
    <form className="qc-wait" onSubmit={join}>
      <div className="qc-wait-ic"><Clock size={20} /></div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <b>Pohsak is launching soon</b>
        <p>We’re not taking orders yet. Join the waitlist and we’ll tell you the day pickups start in your area.</p>
        <div className="qc-wait-form">
          <label><span>Mobile number</span>
            <div className="qc-wait-phone"><em>+91</em><input inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} required /></div>
          </label>
          <label><span>Your area</span><input placeholder="e.g. Koramangala, SG Palya" value={area} onChange={(e) => setArea(e.target.value)} maxLength={120} required /></label>
          <label><span>Pincode (optional)</span><input inputMode="numeric" placeholder="560029" value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
        </div>
        {error && <p className="qc-wait-err">{error}</p>}
        <button type="submit" className="qc-primary" disabled={busy || phone.length !== 10 || !area.trim()}>{busy ? 'Joining…' : mine ? 'Save' : 'Join the waitlist'}</button>
      </div>
    </form>
  );
};
