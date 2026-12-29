import React from 'react';

export const BillingPrintLayout = ({ bill }) => {
  if (!bill) return null;

  const items = Array.isArray(bill.items) ? bill.items : [];
  const totalQty = items.reduce((acc, it) => acc + Number(it.qty || 0), 0);
  const subtotal = Number(bill.subtotal || 0);
  const discountAmount = Number(bill.discount_amount || 0);
  const taxPercent = Number(bill.tax_percent || 0);
  const taxAmount = Number(bill.tax_amount || 0);
  const grandTotal = Number(bill.grand_total || 0);

  const densityClass =
    items.length > 26
      ? ' billing-ultra-dense'
      : items.length > 18
      ? ' billing-very-dense'
      : items.length > 8
      ? ' billing-dense'
      : '';

  return (
    <div className={`billing-a4-sheet${densityClass}`}>
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          html, body {
            width: 210mm !important;
            height: 285mm !important;
            max-height: 285mm !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            background: #ffffff !important;
          }
          #root,
          .karoda-app,
          .karoda-main,
          .workspace-container,
          .modal-overlay,
          .printable-receipt-card,
          .fitting-print-preview-scroll {
            height: 285mm !important;
            max-height: 285mm !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
          }
          body * {
            visibility: hidden;
          }
          .billing-a4-sheet, .billing-a4-sheet * {
            visibility: visible;
          }
          .billing-a4-sheet {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            display: flex !important;
            flex-direction: column !important;
            width: 210mm !important;
            max-width: 210mm !important;
            min-height: 280mm !important;
            height: 280mm !important;
            max-height: 280mm !important;
            margin: 0 !important;
            padding: 6mm 10mm 5mm 10mm !important;
            border: none !important;
            border-top: 1.5px solid #0f172a !important;
            border-left: 1.5px solid #0f172a !important;
            box-shadow: none !important;
            overflow: hidden !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            break-after: avoid !important;
            page-break-after: avoid !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .billing-table-wrap {
            flex: 1 1 auto !important;
            min-height: 0 !important;
            margin-top: 6px !important;
            overflow: hidden !important;
          }
          .billing-a4-table {
            height: auto !important;
            min-height: 0 !important;
          }
          .billing-a4-sheet.billing-dense .billing-a4-table th,
          .billing-a4-sheet.billing-dense .billing-a4-table td {
            padding: 4px 5px !important;
            font-size: 10px !important;
            line-height: 1.25 !important;
          }
          .billing-a4-sheet.billing-very-dense .billing-a4-table th,
          .billing-a4-sheet.billing-very-dense .billing-a4-table td {
            padding: 2.5px 4px !important;
            font-size: 9px !important;
            line-height: 1.15 !important;
          }
          .billing-a4-sheet.billing-ultra-dense .billing-a4-table th,
          .billing-a4-sheet.billing-ultra-dense .billing-a4-table td {
            padding: 1.5px 3px !important;
            font-size: 8px !important;
            line-height: 1.1 !important;
          }
        }
        .billing-a4-sheet {
          display: flex;
          flex-direction: column;
          width: 100%;
          max-width: 210mm;
          min-height: 277mm;
          margin: 0 auto;
          background: #ffffff;
          color: #0f172a;
          padding: 10mm 10mm 0 10mm;
          border: none;
          border-top: 1.5px solid #0f172a;
          border-left: 1.5px solid #0f172a;
          font-family: Arial, Helvetica, sans-serif;
          font-size: 14px;
          line-height: 1.4;
          box-sizing: border-box;
        }
        .billing-table-wrap {
          flex: 1 1 auto;
          display: flex;
          flex-direction: column;
          margin-top: 10px;
          min-height: 95mm;
        }
        .billing-a4-table {
          width: 100%;
          height: 100%;
          min-height: 100%;
          table-layout: fixed;
          border-collapse: collapse;
          border: 1px solid #94a3b8;
        }
        .billing-a4-table th,
        .billing-a4-table td {
          box-sizing: border-box;
          border-left: 1px solid #94a3b8;
          border-right: 1px solid #94a3b8;
          padding: 7px 6px;
          font-size: 11.5px;
          word-wrap: break-word;
          overflow-wrap: break-word;
        }
        .billing-a4-table th {
          background: #f1f5f9;
          border-top: 1px solid #94a3b8;
          border-bottom: 1px solid #94a3b8;
          font-weight: 700;
          text-transform: uppercase;
          color: #0f172a;
          height: 1px;
          white-space: nowrap;
        }
        .billing-a4-table tr.billing-item-row {
          height: 1px;
        }
        .billing-a4-table tr.billing-item-row td {
          border-bottom: 1px solid #e2e8f0;
          vertical-align: top;
        }
        .billing-a4-table tr.billing-filler-row {
          height: 100%;
        }
        .billing-a4-table tr.billing-filler-row td {
          border-top: none;
          border-bottom: 1px solid #94a3b8;
          padding: 0;
        }
      `}</style>

      {/* Company Header - logo left, address right */}
      <div
        style={{
          flexShrink: 0,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          borderBottom: '2px solid #0f172a',
          paddingBottom: '10px',
          marginBottom: '10px',
          gap: '14px'
        }}
      >
        <img
          src="/royal-accessories-logo.png"
          alt="Royal Accessories"
          style={{ height: '90px', width: 'auto', maxWidth: '220px', objectFit: 'contain', flexShrink: 0 }}
        />
        <div style={{ textAlign: 'right' }}>
          <h1 style={{ margin: 0, fontFamily: "'Times New Roman', Times, serif", fontSize: 'calc(1.3rem + 2px)', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#000', lineHeight: 1.15 }}>
            Royal Enterprises
          </h1>
          <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', marginTop: '4px', letterSpacing: '0.02em' }}>
            Ph: 9677037270, 6369308779
          </div>
          <div style={{ fontSize: '13px', color: '#334155', marginTop: '6px', lineHeight: 1.5 }}>
            No. 52, Bharathiyar Street, Manali,
          </div>
          <div style={{ fontSize: '13px', color: '#334155', lineHeight: 1.5 }}>
            Chennai, Chennai District, Tamil Nadu - 600068
          </div>
        </div>
      </div>

      {/* Vendor & Bill Metadata */}
      <div
        style={{
          flexShrink: 0,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '16px',
          padding: '9px 12px',
          background: '#f8fafc',
          border: '1px solid #cbd5e1',
          borderRadius: '4px'
        }}
      >
        <div>
          <div style={{ fontSize: '12.5px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '3px' }}>
            Vendor / Billed To
          </div>
          <div style={{ fontSize: '15.5px', fontWeight: 700, color: '#0f172a' }}>{bill.vendor_name}</div>
          {bill.vendor_phone && <div style={{ fontSize: '13.5px', color: '#334155', marginTop: '2px' }}>Phone: {bill.vendor_phone}</div>}
          {bill.vendor_city && <div style={{ fontSize: '13.5px', color: '#334155' }}>City: {bill.vendor_city}</div>}
        </div>
        <div style={{ textAlign: 'right', fontSize: '13.5px', lineHeight: 1.5 }}>
          <div><strong>Billing ID:</strong> {bill.billing_id}</div>
          <div><strong>Bill Date:</strong> {bill.bill_date || '—'}</div>
          <div><strong>Payment Date:</strong> {bill.payment_date || '—'}</div>
          {bill.due_date && <div><strong>Due Date:</strong> {bill.due_date}</div>}
          <div><strong>Total Items:</strong> {items.length} ({totalQty} Pcs.)</div>
        </div>
      </div>

      {/* Flexible Full-Height Fitting Products Line Items Table */}
      <div className="billing-table-wrap">
        <table className="billing-a4-table">
          <colgroup>
            <col style={{ width: '5.5%' }} />
            <col style={{ width: '13.5%' }} />
            <col style={{ width: '39%' }} />
            <col style={{ width: '6%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '12%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ textAlign: 'center', padding: '7px 4px' }}>S.No.</th>
              <th style={{ textAlign: 'left' }}>Model</th>
              <th style={{ textAlign: 'left' }}>Product Name</th>
              <th style={{ textAlign: 'right' }}>Qty</th>
              <th style={{ textAlign: 'right' }}>Price (₹)</th>
              <th style={{ textAlign: 'right' }}>Discount (₹)</th>
              <th style={{ textAlign: 'right' }}>Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={item.id || idx} className="billing-item-row">
                <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>{idx + 1}.</td>
                <td style={{ color: '#475569' }}>{item.model_name || '—'}</td>
                <td style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.product_name}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{Number(item.qty || 0).toFixed(2).replace(/\.00$/, '')}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{Number(item.unit_price || 0).toFixed(2)}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{Number(item.discount || 0).toFixed(2)}</td>
                <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {(Number(item.qty || 0) * Number(item.unit_price || 0) - Number(item.discount || 0)).toFixed(2)}
                </td>
              </tr>
            ))}
            {/* Flexible filler row extends column borders to fill remaining A4 height */}
            <tr className="billing-filler-row" aria-hidden="true">
              <td>&nbsp;</td>
              <td>&nbsp;</td>
              <td>&nbsp;</td>
              <td>&nbsp;</td>
              <td>&nbsp;</td>
              <td>&nbsp;</td>
              <td>&nbsp;</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Bottom Anchored Terms & Conditions + Totals (Side by Side) & Signatures */}
      <div style={{ flexShrink: 0 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '24px',
            marginTop: '12px',
            breakInside: 'avoid',
            pageBreakInside: 'avoid'
          }}
        >
          {/* Terms & Conditions on Left */}
          <div
            style={{
              flex: 1,
              fontSize: '13px',
              color: '#334155',
              lineHeight: 1.5,
              paddingTop: '4px'
            }}
          >
            <div style={{ fontWeight: 700, textDecoration: 'underline', marginBottom: '4px', color: '#0f172a' }}>
              Terms &amp; Conditions
            </div>
            <div>1. Goods once sold will not be taken back.</div>
            <div>2. Subject to Chennai Jurisdiction only.</div>
          </div>

          {/* Totals Box on Right */}
          <div style={{ width: '270px', border: '1px solid #94a3b8', borderRadius: '4px', padding: '10px 14px', background: '#f8fafc', flexShrink: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span>Subtotal:</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span>Discount:</span>
              <span>- ₹{discountAmount.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span>GST ({taxPercent}%):</span>
              <span>₹{taxAmount.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1.5px solid #0f172a', paddingTop: '6px', fontSize: '16px', fontWeight: 800 }}>
              <span>Grand Total:</span>
              <span>₹{grandTotal.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Signatures Side by Side Below Terms & Conditions */}
        <div
          style={{
            marginTop: '14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: '48px',
            fontSize: '13px',
            color: '#334155',
            breakInside: 'avoid',
            pageBreakInside: 'avoid'
          }}
        >
          <div style={{ width: '220px', textAlign: 'center' }}>
            <div style={{ height: '38px' }} />
            <div style={{ borderTop: '1px solid #94a3b8', paddingTop: '5px', fontWeight: 600, color: '#0f172a' }}>
              Customer / Vendor Signature
            </div>
          </div>

          <div style={{ width: '220px', textAlign: 'center' }}>
            <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '32px' }}>
              For Royal Quality Enterprises
            </div>
            <div style={{ borderTop: '1px solid #94a3b8', paddingTop: '5px', fontWeight: 600, color: '#0f172a' }}>
              Authorised Signatory
            </div>
          </div>
        </div>

        {/* Footer tagline */}
        <div
          style={{
            marginTop: '18px',
            textAlign: 'center',
            fontSize: '14px',
            fontWeight: 700,
            color: '#0f172a',
            letterSpacing: '0.05em',
            borderTop: '1px solid #cbd5e1',
            paddingTop: '10px'
          }}
        >
          ⭐ Best Quality⭐ Best Performance ⭐
        </div>
      </div>
    </div>
  );
};

export default BillingPrintLayout;
