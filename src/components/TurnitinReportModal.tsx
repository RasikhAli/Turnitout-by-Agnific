import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Minus, Plus, Send, X } from 'lucide-react';
import { trackEvent } from '../lib/analytics';

const UNIT_PKR = 550;
const UNIT_USD = 2;
const IBAN = 'PK95NAYA1234503121472153';
const WHATSAPP_NUMBER = '923121472153';

export function calculateTurnitinPricing(docCount: number) {
  const count = Math.max(1, Math.min(50, Math.floor(docCount)));
  const discountRate = count >= 5 ? 0.3 : count >= 2 ? 0.2 : 0;
  const subtotalPkr = count * UNIT_PKR;
  const subtotalUsd = count * UNIT_USD;
  const totalPkr = Math.round(subtotalPkr * (1 - discountRate));
  const totalUsd = Math.round(subtotalUsd * (1 - discountRate) * 100) / 100;
  return {
    count,
    discountRate,
    discountPercent: Math.round(discountRate * 100),
    subtotalPkr,
    subtotalUsd,
    totalPkr,
    totalUsd,
  };
}

interface TurnitinReportModalProps {
  open: boolean;
  onClose: () => void;
}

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
      width: 200,
      margin: 2,
      color: { dark: '#141415', light: '#ededed' },
    }).then(setQrDataUrl);
  }, [open, orderRef, pricing]);

  if (!open) return null;

  const handleCopyIban = async () => {
    await navigator.clipboard.writeText(IBAN);
    setCopiedIban(true);
    setTimeout(() => setCopiedIban(false), 1600);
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
      <div className="modal-panel modal-panel-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="tag-dot" style={{ backgroundColor: 'var(--accent)' }} />
            <span style={{ fontSize: 14, fontWeight: 500 }}>Official Turnitin reports</span>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose} aria-label="Close">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-body">
          <h2 id="turnitin-title" className="modal-title">
            Generate official Turnitin report
          </h2>

          <div className="honest-note">
            I&apos;m sorry for charging — maintaining official Turnitin instructor seats is expensive for me; everything else in Turnitout stays free forever.
          </div>

          {/* Document Count & Volume Discounts */}
          <div className="order-grid">
            <div className="order-box">
              <div className="field-label" style={{ marginBottom: 8 }}>Number of documents</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ width: 36, padding: 0 }}
                  onClick={() => setDocCount((c) => Math.max(1, c - 1))}
                  aria-label="Decrease documents"
                >
                  <Minus size={16} strokeWidth={1.5} />
                </button>
                <input
                  type="number"
                  min={1}
                  max={50}
                  className="input mono tabular"
                  style={{ width: 72, textAlign: 'center' }}
                  value={docCount}
                  onChange={(e) => setDocCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ width: 36, padding: 0 }}
                  onClick={() => setDocCount((c) => Math.min(50, c + 1))}
                  aria-label="Increase documents"
                >
                  <Plus size={16} strokeWidth={1.5} />
                </button>
              </div>

              <div className="action-group" style={{ marginTop: 12 }}>
                {[1, 2, 5, 10].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`rule-toggle ${docCount === n ? 'on' : ''}`}
                    onClick={() => setDocCount(n)}
                  >
                    {n} {n === 1 ? 'doc' : 'docs'}
                    {n === 2 ? ' · -20%' : n >= 5 ? ' · -30%' : ''}
                  </button>
                ))}
              </div>

              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 12 }}>
                Base rate: PKR 550 ($2) per document · 2+ docs: 20% off · 5+ docs: 30% off
              </div>
            </div>

            <div className="order-box">
              <div className="field-label" style={{ marginBottom: 10 }}>Order summary</div>
              <table className="data-table">
                <tbody>
                  <tr>
                    <td style={{ padding: '6px 0', color: 'var(--text-secondary)' }}>Order ref</td>
                    <td className="num mono" style={{ padding: '6px 0' }}>{orderRef}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '6px 0', color: 'var(--text-secondary)' }}>
                      Subtotal ({pricing.count} × PKR 550)
                    </td>
                    <td className="num mono" style={{ padding: '6px 0' }}>
                      PKR {pricing.subtotalPkr.toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: '6px 0', color: 'var(--text-secondary)' }}>Volume discount</td>
                    <td className="num mono c-positive" style={{ padding: '6px 0' }}>
                      {pricing.discountPercent > 0 ? `-${pricing.discountPercent}%` : '0%'}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: '10px 0 0', fontWeight: 500, borderBottom: 'none' }}>Total payable</td>
                    <td
                      className="num mono"
                      style={{ padding: '10px 0 0', fontSize: 16, fontWeight: 600, borderBottom: 'none' }}
                    >
                      PKR {pricing.totalPkr.toLocaleString()}{' '}
                      <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 400 }}>
                        (${pricing.totalUsd.toFixed(2)})
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Payment Method Switch: IBAN vs Dynamic QR */}
          <div className="order-box" style={{ marginTop: 16 }}>
            <div className="card-head" style={{ marginBottom: 12 }}>
              <span className="card-title">Payment details</span>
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
                  Dynamic QR code
                </button>
              </div>
            </div>

            {payMethod === 'iban' ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>NayaPay / Raast IBAN</div>
                  <div className="mono" style={{ fontSize: 15, fontWeight: 500, marginTop: 2 }}>
                    {IBAN}
                  </div>
                </div>
                <button type="button" className="btn btn-secondary" onClick={handleCopyIban}>
                  {copiedIban ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
                  {copiedIban ? 'Copied IBAN' : 'Copy IBAN'}
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt={`Payment QR for ${orderRef}`}
                    style={{
                      width: 148,
                      height: 148,
                      borderRadius: 8,
                      border: '1px solid var(--hairline-strong)',
                    }}
                  />
                )}
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', maxWidth: 320 }}>
                  <div style={{ color: 'var(--text-primary)', fontWeight: 500, marginBottom: 4 }}>
                    Dynamic order QR ({orderRef})
                  </div>
                  Encodes IBAN <span className="mono">{IBAN}</span> and exact payable total{' '}
                  <span className="mono">PKR {pricing.totalPkr.toLocaleString()}</span> (${pricing.totalUsd.toFixed(2)}). Updates automatically when you change document count.
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-foot">
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Attach your payment receipt & document(s) in WhatsApp
          </span>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
            onClick={handleWhatsAppClick}
          >
            <Send size={16} strokeWidth={1.5} />
            Send Receipt & File on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
};
