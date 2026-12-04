import React from 'react';
import { Clock, Check } from 'lucide-react';
import { useT } from '../../i18n';
import { useCatalog } from '../../context/CatalogContext';
import { getProgress, statusCopy } from '../../lib/orderEngine';
import { BRAND, telHref, supportPhone } from '../../lib/brand';
import { WaitlistCard } from './WaitlistCard';

export const SwiggyHomeView = ({ activeOrder, onNavigateToOrders, basket = {}, onToggle, onRequestQuote, now = Date.now(), user, defaultPhone, defaultArea }) => {
  const { t } = useT();
  const { services, quoteServices, minCharge, support, orderingOpen: open, settingsLoaded } = useCatalog();
  const orderingOpen = settingsLoaded && open;
  const live = activeOrder ? statusCopy(activeOrder, getProgress(activeOrder, now)) : null;

  return (
    <div className="qc-page">
      {/* Pre-launch: no ordering yet, join the waitlist instead */}
      {settingsLoaded && !open && <WaitlistCard user={user} defaultPhone={defaultPhone} defaultArea={defaultArea} />}

      {orderingOpen && <>
      <section className="qc-eta">
        <div className="qc-eta-ic"><Clock size={20} strokeWidth={2.4} /></div>
        <div>
          <div className="qc-eta-k">Doorstep laundry</div>
          <div className="qc-eta-v">Free pickup from your door</div>
        </div>
      </section>
      <div className="qc-perks">
        <span className="qc-perk"><Check size={13} strokeWidth={3} /> Free pickup & delivery</span>
        <span className="qc-perk"><Check size={13} strokeWidth={3} /> Weighed at your door</span>
        <span className="qc-perk"><Check size={13} strokeWidth={3} /> Pay after delivery</span>
      </div>
      </>}

      {activeOrder && (
        <button type="button" className="qc-live" onClick={onNavigateToOrders}>
          <span className="qc-live-dot" />
          <div style={{ minWidth: 0 }}>
            <b>{activeOrder.pendingSave ? 'Placing your order…' : `#${activeOrder.orderId} · ${live.title}`}</b>
            <span>{live.sub}</span>
          </div>
          <em>{t('track.live')} ›</em>
        </button>
      )}

      <section className="qc-sec">
        <div className="qc-sec-head">
          <div>
            <h2 className="qc-h">Laundry</h2>
            <p className="qc-sub">Add a service and book a pickup. Your clothes are weighed at pickup and you pay for the actual weight{minCharge ? ` (minimum order ₹${minCharge})` : ''}.</p>
          </div>
        </div>
        <ul className="qc-list">
          {services.map((svc) => {
            const added = Boolean(basket[svc.id]);
            return (
              <li key={svc.id} className="qc-item">
                <img className="qc-thumb" src={svc.image} alt="" loading="lazy" />
                <div style={{ minWidth: 0 }}>
                  <div className="qc-item-name">{svc.name}</div>
                  <div className="qc-item-meta">{svc.turnaround} · priced by weight</div>
                  <div className="qc-item-desc">{svc.desc}</div>
                  <div className="qc-item-price">₹{svc.unitPrice}<small> per {svc.unit}</small></div>
                </div>
                <div className="qc-item-cta">
                  {!orderingOpen ? (settingsLoaded ? <span className="qc-soon">Coming soon</span> : null) : <button type="button" className={`qc-add ${added ? 'added' : ''}`} onClick={() => onToggle(svc.id)} aria-pressed={added}>
                    {added ? <><Check size={14} strokeWidth={3} /> ADDED</> : 'ADD'}
                  </button>}
                  <span className="qc-est">{orderingOpen && added ? 'Tap to remove' : ' '}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {quoteServices.length > 0 && (
        <section className="qc-sec">
          <div className="qc-sec-head">
            <div>
              <h2 className="qc-h">Dry cleaning & alterations</h2>
              <p className="qc-sub">Price on request. Tell us what you need and we send you a price before pickup.</p>
            </div>
          </div>
          <ul className="qc-list">
            {quoteServices.map((svc) => (
              <li key={svc.id} className="qc-item">
                <img className="qc-thumb" src={svc.image} alt="" loading="lazy" />
                <div style={{ minWidth: 0 }}>
                  <div className="qc-item-name">{svc.name}</div>
                  <div className="qc-item-meta">{svc.turnaround}</div>
                  <div className="qc-item-desc">{svc.desc}</div>
                  <div className="qc-item-price">Price on request</div>
                </div>
                <div className="qc-item-cta">
                  {orderingOpen ? <button type="button" className="qc-add quote" onClick={onRequestQuote}>Get quote</button> : settingsLoaded ? <span className="qc-soon">Coming soon</span> : null}
                  <span className="qc-est">{orderingOpen ? 'Free to ask' : ' '}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="qc-sec">
        <h2 className="qc-h" style={{ marginBottom: 10 }}>How it works</h2>
        <div className="qc-steps">
          <div className="qc-stepc"><b><i>1</i> Add & order</b><p>Add services and place the order. No payment now. A delivery partner is assigned right away.</p></div>
          <div className="qc-stepc"><b><i>2</i> We pick up and weigh</b><p>A delivery partner collects your clothes and weighs them in front of you. Your price shows in the app right away.</p></div>
          <div className="qc-stepc"><b><i>3</i> Delivered back</b><p>Cleaned and returned to your door. Pay by UPI or cash on delivery.</p></div>
        </div>
        <div className="qc-help">
          <span>Questions about an order?</span>
          <a href={telHref(supportPhone(support))}>Call {supportPhone(support) || BRAND.phone}</a>
        </div>
      </section>
    </div>
  );
};
