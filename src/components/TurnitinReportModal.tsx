import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Minus, Plus, Send, X, ShieldCheck, FileCheck2, Clock } from 'lucide-react';
import { trackEvent } from '../lib/analytics';
import { AnimatedNumber } from './AnimatedNumber';

const UNIT_PKR = 550;
const UNIT_USD = 2;
const IBAN = 'PK95NAYA1234503121472153';
const IBAN_DISPLAY = 'PK95 NAYA 1234 5031 2147 2153';
const WHATSAPP_NUMBER = '923121472153';

export function calculateTurnitinPricing(docCount: number) {
  const count = Math.max(1, Math.min(50, Math.floor(docCount)));
  const discountRate = count >= 5 ? 0.3 : count >= 2 ? 0.2 : 0;
  const subtotalPkr = count * UNIT_PKR;
  const subtotalUsd = count * UNIT_USD;
  const totalPkr = Math.round(subtotalPkr * (1 - discountRate));
  const totalUsd = Math.round(subtotalUsd * (1 - discountRate) * 100) / 100;
  const savingsPkr = subtotalPkr - totalPkr;
  return {
    count,
    discountRate,
    discountPercent: Math.round(discountRate * 100),
    subtotalPkr,
    subtotalUsd,
    totalPkr,
    totalUsd,
    savingsPkr,
  };
}

interface TurnitinReportModalProps {
  open: boolean;
  onClose: () => void;
}

const TIERS = [
  { count: 1, title: 'Single doc', badge: 'Standard', rate: 'PKR 550 / doc' },
  { count: 2, title: '2 documents', badge: '20% off', rate: 'PKR 440 / doc' },
  { count: 5, title: '5 documents', badge: '30% off', rate: 'PKR 385 / doc' },
  { count: 10, title: '10 documents', badge: '30% off', rate: 'PKR 385 / doc' },
];

export const TurnitinReportModal: React.FC<TurnitinReportModalProps> = ({ open, onClose }) => {
  const [docCount, setDocCount] = useState(1);
  const [payMethod, setPayMethod] = useState<'iban' | 'qr'>('iban');
  const [copiedIban, setCopiedIban] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [orderRef] = useState<string>(
    () => `TIO-${Math.floor(100000 + Math.random() * 900000)}`
  );

  const pricing = useMemo(() => calculateTurnitinPricing(docCount), [docCount]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const qrPayload = [
      `TURNITOUT BY AGNIFIC — OFFICIAL TURNITIN REPORT`,
      `IBAN: ${IBAN}`,
      `Bank: NayaPay / Raast`,
      `Order Ref: ${orderRef}`,
      `Documents: ${pricing.count}`,
      `Payable: PKR ${pricing.totalPkr} ($${pricing.totalUsd.toFixed(2)})`,
    ].join('\n');

    void QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 2,
      color: { dark: '#0f0f14', light: '#f5f6fb' },
    }).then(setQrDataUrl);
  }, [open, orderRef, pricing]);

  if (!open) return null;

  const handleCopyIban = async () => {
    await navigator.clipboard.writeText(IBAN);
    setCopiedIban(true);
    setTimeout(() => setCopiedIban(false), 1800);
  };

  const discountNote =
    pricing.discountPercent > 0 ? ` (${pricing.discountPercent}% volume discount applied)` : '';

  const whatsappMessage = [
    `Hello! I would like to request Official Turnitin Report(s) via Turnitout by Agnific.`,
    ``,
    `Order Reference: ${orderRef}`,
    `Documents: ${pricing.count}`,
    `Total Payable: PKR ${pricing.totalPkr.toLocaleString()} ($${pricing.totalUsd.toFixed(2)})${discountNote}`,
    `Payment Method: ${payMethod === 'qr' ? 'QR Transfer' : 'IBAN Transfer'} (${IBAN})`,
    ``,
    `I am attaching my payment receipt and document file(s) below.`,
  ].join('\n');

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappMessage)}`;

  const handleWhatsAppClick = () => {
    void trackEvent({
      feature: 'turnitin_order',
      detail: `${pricing.count} doc(s) · ${payMethod.toUpperCase()} · ${orderRef}`,
      wordCount: 0,
      editsApplied: 0,
      orderDocs: pricing.count,
      orderTotalPkr: pricing.totalPkr,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="turnitin-title" onClick={onClose}>
      <div className="modal-panel modal-panel-checkout beam-frame" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src="/assets/turnitout-logo-emblem.png"
              alt="Turnitout"
              style={{ width: 28, height: 28, borderRadius: 7, objectFit: 'cover' }}
            />
            <div>
              <h2 id="turnitin-title" style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.2 }}>
                Official Turnitin Report
              </h2>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Similarity &amp; AI detection PDF directly from an official instructor seat
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose} aria-label="Close">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="checkout-layout">
          {/* Left Column: Quantity, Tiers & Payment */}
          <div className="checkout-left">
            <div className="checkout-apology">
              I&apos;m sorry for charging — maintaining official Turnitin seats is expensive for me; everything else in Turnitout stays <strong>free forever</strong>.
            </div>

            {/* Clean Stepper (no ugly native number input arrows) */}
            <div className="checkout-section">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span className="card-title">How many documents?</span>
                <div className="qty-stepper">
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => setDocCount((c) => Math.max(1, c - 1))}
                    aria-label="Decrease documents"
                  >
                    <Minus size={15} strokeWidth={1.5} />
                  </button>
                  <span className="qty-val mono tabular">{docCount}</span>
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => setDocCount((c) => Math.min(50, c + 1))}
                    aria-label="Increase documents"
                  >
                    <Plus size={15} strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              {/* Symmetrical 2x2 Volume Tier Grid */}
              <div className="tier-grid">
                {TIERS.map((tier) => {
                  const isActive = docCount === tier.count;
                  return (
                    <button
                      key={tier.count}
                      type="button"
                      className={`tier-card ${isActive ? 'active' : ''}`}
                      onClick={() => setDocCount(tier.count)}
                    >
                      <div className="tier-top">
                        <span className="tier-title">{tier.title}</span>
                        <span className={`tier-badge ${tier.count >= 2 ? 'discount' : ''}`}>
                          {tier.badge}
                        </span>
                      </div>
                      <div className="tier-rate mono">{tier.rate}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Payment Method */}
            <div className="checkout-section">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, gap: 8, flexWrap: 'wrap' }}>
                <span className="card-title">Payment method</span>
                <div className="segmented" role="group" aria-label="Payment method">
                  <button
                    type="button"
                    className={`seg-btn ${payMethod === 'iban' ? 'active' : ''}`}
                    onClick={() => setPayMethod('iban')}
                  >
                    IBAN transfer
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${payMethod === 'qr' ? 'active' : ''}`}
                    onClick={() => setPayMethod('qr')}
                  >
                    Dynamic QR
                  </button>
                </div>
              </div>

              {payMethod === 'iban' ? (
                <div className="bank-card">
                  <div className="bank-card-top">
                    <span className="bank-label">NayaPay / Raast · Pakistan</span>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Ref {orderRef}
                    </span>
                  </div>
                  <div className="bank-iban mono">{IBAN_DISPLAY}</div>
                  <div className="bank-card-foot">
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Transfer exact payable amount, then share receipt on WhatsApp
                    </span>
                    <button type="button" className="btn btn-secondary" style={{ height: 32, padding: '0 12px' }} onClick={handleCopyIban}>
                      {copiedIban ? <Check size={15} strokeWidth={1.5} /> : <Copy size={15} strokeWidth={1.5} />}
                      {copiedIban ? 'Copied' : 'Copy IBAN'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="qr-card">
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt={`Payment QR for ${orderRef}`}
                      className="qr-img"
                    />
                  )}
                  <div style={{ flex: 1, minWidth: 160 }}>
                    <div style={{ fontWeight: 500, fontSize: 14, color: 'var(--text-primary)' }}>
                      Order QR · <span className="mono">{orderRef}</span>
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.55 }}>
                      Encodes IBAN <span className="mono">{IBAN}</span> and exact payable total{' '}
                      <strong className="mono">PKR {pricing.totalPkr.toLocaleString()}</strong> (${pricing.totalUsd.toFixed(2)}). Updates live as you adjust document count.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Elevated Order Receipt & WhatsApp CTA */}
          <div className="checkout-receipt">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <span className="card-title">Order summary</span>
                <span className="tag mono">{orderRef}</span>
              </div>

              <div className="receipt-rows">
                <div className="receipt-row">
                  <span>Documents</span>
                  <span className="mono tabular">{pricing.count} × PKR 550</span>
                </div>
                <div className="receipt-row">
                  <span>Subtotal</span>
                  <span className="mono tabular">PKR {pricing.subtotalPkr.toLocaleString()}</span>
                </div>
                <div className="receipt-row">
                  <span>Volume discount</span>
                  <span className={`mono tabular ${pricing.discountPercent > 0 ? 'c-positive' : ''}`}>
                    {pricing.discountPercent > 0
                      ? `-${pricing.discountPercent}% (-PKR ${pricing.savingsPkr.toLocaleString()})`
                      : 'None'}
                  </span>
                </div>
              </div>

              <div className="receipt-divider" />

              <div className="receipt-total-block">
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Total payable</div>
                <div className="receipt-total-pkr">
                  PKR <AnimatedNumber value={pricing.totalPkr} />
                </div>
                <div className="receipt-total-usd mono tabular">
                  ≈ ${pricing.totalUsd.toFixed(2)} USD
                </div>
              </div>

              <div className="receipt-perks">
                <div className="perk-row">
                  <FileCheck2 size={15} strokeWidth={1.5} />
                  <span>Official Similarity &amp; AI PDF reports</span>
                </div>
                <div className="perk-row">
                  <ShieldCheck size={15} strokeWidth={1.5} />
                  <span>No-repository check (not indexed)</span>
                </div>
                <div className="perk-row">
                  <Clock size={15} strokeWidth={1.5} />
                  <span>Fast manual turnaround via WhatsApp</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 20 }}>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-shimmer"
                style={{ width: '100%', height: 42, textDecoration: 'none' }}
                onClick={handleWhatsAppClick}
              >
                <Send size={16} strokeWidth={1.5} />
                Send Receipt &amp; File on WhatsApp
              </a>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' }}>
                Pre-fills your order details to +92 312 1472153 — attach receipt &amp; file(s) there
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
