import React from 'react';

const CONTACT_PILLS = [
  ['LAND LINE', '04426227233'],
  ['RTO', '9382281813'],
  ['SALES', '6380108779'],
  ['CUSTOMER CARE', '9871131230'],
];

const numberToWords = (num) => {
  const n = parseInt(num, 10);
  if (isNaN(n) || n <= 0) return 'zero rupees only';
  const units = [
    '', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'
  ];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const convert = (val) => {
    if (val < 20) return units[val];
    if (val < 100) return tens[Math.floor(val / 10)] + (val % 10 ? ' ' + units[val % 10] : '');
    if (val < 1000) return units[Math.floor(val / 100)] + ' hundred' + (val % 100 ? ' ' + convert(val % 100) : '');
    if (val < 100000) return convert(Math.floor(val / 1000)) + ' thousand' + (val % 1000 ? ' ' + convert(val % 1000) : '');
    if (val < 10000000) return convert(Math.floor(val / 100000)) + ' lakh' + (val % 100000 ? ' ' + convert(val % 100000) : '');
    return convert(Math.floor(val / 10000000)) + ' crore' + (val % 10000000 ? ' ' + convert(val % 10000000) : '');
  };
  return convert(n) + ' only';
};

const F = "'Times New Roman', Times, serif";

// Exact Style Sheet — Bounded outer black border on all 4 sides matching reference photo
const sheetBox = {
  fontFamily: F,
  color: '#000',
  background: '#fff',
  border: '1.4px solid #000',
  padding: '22px 26px 22px 26px',
  width: '100%',
  maxWidth: '100%',
  height: 'auto',
  minHeight: 'auto',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  margin: '0 auto',
  boxSizing: 'border-box',
  fontSize: '14.5px',
  lineHeight: 1.32,
  WebkitPrintColorAdjust: 'exact',
  printColorAdjust: 'exact',
};

const dcSheetBox = {
  ...sheetBox,
  border: 'none',
  borderTop: '1.4px solid #000',
  borderLeft: '1.4px solid #000',
  padding: '18px 24px 0 24px',
  minHeight: 'auto',
  height: 'auto',
};

const uLine = {
  borderBottom: '1px solid #444',
  flex: 1,
  paddingLeft: '8px',
  paddingBottom: '3px',
  minHeight: '25px',
  fontFamily: F,
  fontSize: '15px',
  textTransform: 'uppercase',
  color: '#000',
  display: 'inline-block',
};

const underlineField = uLine;

/* ── Universal Header matching Reference Photo exactly ── */
export const VoucherHeader = () => (
  <>
    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '8px' }}>
      <img
        src="/royal-bikes-logo.png.jpeg"
        onError={(e) => { e.target.src = '/royal_bikes_logo.svg'; }}
        alt="Royal Bikes"
        style={{ height: '110px', width: '140px', objectFit: 'contain', flexShrink: 0 }}
      />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '1.75rem', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em', lineHeight: 1.15, color: '#000', fontFamily: F }}>
          ROYAL BIKES
        </div>
        <div style={{ fontSize: '0.86rem', color: '#000', lineHeight: 1.42, marginTop: '3px', fontFamily: F }}>
          104/1, ERUKKANCHERY HIGH ROAD, SHARMA NAGAR, VYASARPADI<br />
          CHENNAI-600039 (ANNAI DIGITAL OPPOSITE)<br />
          E-Mail : royalbikes2020@gmail.com
        </div>
      </div>
    </div>

    {/* 4 Contact Info Pills with internal divider line */}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginTop: '8px', marginBottom: '10px' }}>
      {CONTACT_PILLS.map(([label, val]) => (
        <div key={label} style={{ border: '1.2px solid #000', borderRadius: '14px', textAlign: 'center', overflow: 'hidden' }}>
          <div style={{ fontSize: '0.68rem', color: '#000', textTransform: 'uppercase', fontWeight: 'bold', letterSpacing: '0.5px', fontFamily: F, padding: '3px 5px', borderBottom: '1.2px solid #000' }}>
            {label}
          </div>
          <div style={{ fontSize: '0.9rem', fontWeight: 'bold', color: '#000', padding: '4px 5px', fontFamily: F }}>
            {val}
          </div>
        </div>
      ))}
    </div>

    {/* Divider Line stretching full width to touch the outer borders */}
    <div className="voucher-header-divider" style={{ borderTop: '1.4px solid #000', margin: '10px -24px 14px -24px' }} />
  </>
);

/* ── Universal Footer Signatures matching Reference Photo exactly ── */
export const VoucherFooter = ({ companySign = '', leftLabel = 'Authorised Signature', rightLabel = 'Customer Signature' }) => (
  <div style={{ width: '100%', boxSizing: 'border-box', marginTop: companySign ? '16px' : '28px', paddingTop: '4px', breakInside: 'avoid', pageBreakInside: 'avoid' }}>
    {companySign ? (
      <div style={{ textAlign: 'right', fontSize: '1.02rem', fontWeight: 'bold', marginBottom: '34px', fontFamily: F, color: '#000' }}>
        {companySign}
      </div>
    ) : null}
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.96rem', fontWeight: 500, color: '#000', fontFamily: F, paddingBottom: 0 }}>
      <div>{leftLabel}</div>
      <div>{rightLabel}</div>
    </div>
  </div>
);

/* ── 1. DELIVERY CHALLAN PRINT (Exact replica of reference photo) ── */
export const DeliveryChallanPrint = ({ data = {} }) => {
  const parseAddressLines = (address) => {
    if (!address) return ['', '', ''];
    const lines = address.split('\n').map((s) => s.trim()).filter(Boolean);
    if (lines.length >= 3) {
      return [lines[0], lines[1], lines.slice(2).join(', ')];
    }
    if (lines.length === 2) {
      return [lines[0], lines[1], ''];
    }
    const parts = address.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length <= 1) return [parts[0] || '', '', ''];
    if (parts.length === 2) return [`${parts[0]} ,`, parts[1], ''];
    if (parts.length === 3) return [`${parts[0]} ,`, parts[1], parts[2]];
    const l1 = parts.slice(0, 2).join(', ') + ' ,';
    const l2 = parts.slice(2, parts.length - 1).join(', ');
    const l3 = parts[parts.length - 1];
    return [l1, l2, l3];
  };

  const [addr1, addr2, addr3] = parseAddressLines(data.customer_address || '');
  const dcNo = data.dc_number ? data.dc_number.replace(/^DC-/, '') : '252464';
  const rawDate = data.order_date || '16/09/2026';
  const formattedDate = rawDate.replace(/-/g, '/');

  return (
    <div className="printable-dc-sheet printable-voucher-sheet printable-dc-only" style={dcSheetBox}>
      <div>
        <VoucherHeader />

        {/* DC No | DELIVERY CHALLAN | Date */}
        <div className="dc-section-gap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', fontFamily: F }}>
          <div style={{ fontSize: '1.04rem', fontWeight: 'bold', color: '#000' }}>DC No: {dcNo}</div>
          <div style={{ backgroundColor: '#000', color: '#fff', padding: '5px 32px', fontWeight: 'bold', fontSize: '1.1rem', letterSpacing: '0.06em', textTransform: 'uppercase', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact', fontFamily: F }}>
            DELIVERY CHALLAN
          </div>
          <div style={{ fontSize: '1.04rem', fontWeight: 'bold', color: '#000' }}>Date : {formattedDate}</div>
        </div>

        {/* Customer Details — Constrained to ~66% width matching reference */}
        <div style={{ fontFamily: F, fontSize: '15px', color: '#000', width: '66%', maxWidth: '66%' }}>
          <div className="dc-row" style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '10px' }}>
            <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', width: '140px' }}>Customer Name :</span>
            <span style={{ ...uLine, fontWeight: 'bold' }}>{data.customer_name || '\u00A0'}</span>
          </div>
          <div className="dc-row" style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '10px' }}>
            <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', width: '86px' }}>Address :</span>
            <span style={uLine}>{addr1 || '\u00A0'}</span>
          </div>
          <div className="dc-row" style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '10px' }}>
            <span style={{ ...uLine, paddingLeft: '4px' }}>{addr2 || '\u00A0'}</span>
          </div>
          <div className="dc-row" style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '10px' }}>
            <span style={{ ...uLine, paddingLeft: '4px' }}>{addr3 || '\u00A0'}</span>
          </div>
          <div className="dc-row" style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '10px' }}>
            <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', width: '70px' }}>Ph. No:</span>
            <span style={uLine}>{data.customer_phone || '\u00A0'}</span>
          </div>
        </div>

        {/* VEHICLE DETAILS, capsule with comma matching reference photo */}
        <div className="dc-section-gap" style={{ textAlign: 'center', margin: '18px 0 14px 0' }}>
          <span style={{ display: 'inline-block', border: '1.3px solid #000', borderRadius: '10px', padding: '5px 44px', fontWeight: 'bold', fontSize: '1.02rem', letterSpacing: '0.05em', textTransform: 'uppercase', fontFamily: F, color: '#000' }}>
            VEHICLE DETAILS,
          </span>
        </div>

        {/* Vehicle rows — full width */}
        <div style={{ fontFamily: F, fontSize: '15px', color: '#000' }}>
          {[
            ['Model', data.product_name || ''],
            ['Colour', data.color || ''],
            ['Engine No', data.engine_number || ''],
            ['Chassis No', data.chassis_number || ''],
            ['Key No', data.key_no || ''],
            ['File No', data.file_no || data.reference_no || ''],
          ].map(([label, val]) => (
            <div className="dc-row" key={label} style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '10px' }}>
              <span style={{ fontWeight: 'bold', width: '100px', whiteSpace: 'nowrap' }}>{label}</span>
              <span style={{ width: '24px', textAlign: 'center', fontWeight: 'bold' }}>:</span>
              <span style={{ ...uLine, paddingLeft: '8px' }}>{val || '\u00A0'}</span>
            </div>
          ))}
        </div>

        {/* Customer Declaration Box with exact wording and comma */}
        <div className="dc-declaration" style={{ border: '1.2px solid #000', borderRadius: '6px', padding: '10px 14px', fontSize: '0.85rem', color: '#000', marginTop: '16px', lineHeight: 1.48, fontFamily: F }}>
          I am taking delivery of vehicle in good condition along with necessary fitting without registration on my own risk. IN case of any damage of Lose, I will be responsible
        </div>
      </div>

      <VoucherFooter
        companySign="For ROYAL BIKES"
        leftLabel="Customer Signature"
        rightLabel="Authorised Signature"
      />
    </div>
  );
};

/* ── 2. SIMPLE VOUCHER PRINT (Receipt / Payment Voucher / RTN Payment) ── */
export const SimpleVoucherPrint = ({
  voucherNo = '04889',
  date = '12/08/2026',
  customerName = '',
  amount = 0,
  accountCode = '',
  paymentType = 'CASH',
  title = 'VOUCHER ENTRY',
}) => {
  const formattedDate = (date || '').replace(/-/g, '/');

  return (
    <div className="printable-dc-sheet printable-voucher-sheet" style={sheetBox}>
      <VoucherHeader />

      {/* Title Banner Row with Solid Black Badge */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.85rem',
          fontFamily: "'Times New Roman', Times, serif",
        }}
      >
        <div style={{ fontSize: '0.88rem', fontWeight: 'bold' }}>VOUCHER NO: {voucherNo}</div>
        <div
          style={{
            backgroundColor: '#000',
            color: '#fff',
            padding: '0.25rem 1.45rem',
            fontWeight: 'bold',
            fontSize: '0.88rem',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            borderRadius: '1px',
            WebkitPrintColorAdjust: 'exact',
            printColorAdjust: 'exact',
            fontFamily: "'Times New Roman', Times, serif",
          }}
        >
          {title}
        </div>
        <div style={{ fontSize: '0.88rem', fontWeight: 'bold' }}>Date : {formattedDate}</div>
      </div>

      {/* Customer Name */}
      <div style={{ marginBottom: '0.75rem', fontSize: '0.85rem', fontFamily: "'Times New Roman', Times, serif" }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.55rem' }}>
          <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', minWidth: '130px' }}>Customer Name :</span>
          <span style={{ ...underlineField, fontWeight: 'bold' }}>{customerName}</span>
        </div>

        {/* Amount & Account Code */}
        <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '0.55rem' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', flex: 1.2 }}>
            <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', minWidth: '130px' }}>Amount :</span>
            <span style={{ ...underlineField, fontWeight: 'bold' }}>Rs. {amount}/-</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', flex: 1 }}>
            <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', minWidth: '75px' }}>A/c No :</span>
            <span style={underlineField}>{accountCode || '-'}</span>
          </div>
        </div>

        {/* Sum of Rupees in Words */}
        <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.65rem' }}>
          <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', minWidth: '130px' }}>Sum of Rupees :</span>
          <span style={{ ...underlineField, textTransform: 'capitalize' }}>
            {numberToWords(amount)}
          </span>
        </div>
      </div>

      {/* Mode of Payment Pill */}
      <div style={{ margin: '1rem 0 0.5rem 0' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.75rem',
            border: '1px solid #555',
            borderRadius: '16px',
            padding: '0.25rem 1.15rem',
            fontSize: '0.8rem',
            fontFamily: "'Times New Roman', Times, serif",
          }}
        >
          <span style={{ color: '#222' }}>Mode of payment</span>
          <strong style={{ color: '#000', textTransform: 'uppercase' }}>{paymentType || 'CASH'}</strong>
        </div>
      </div>

      {/* Signatures below Mode of payment */}
      <VoucherFooter />

      {/* Disclaimer Notice */}
      <div
        style={{
          border: '1px solid #777',
          borderRadius: '3px',
          padding: '0.45rem 0.65rem',
          fontSize: '0.7rem',
          color: '#111',
          marginTop: '1.25rem',
          marginBottom: '0.25rem',
          lineHeight: 1.4,
          textAlign: 'center',
          fontFamily: "'Times New Roman', Times, serif",
        }}
      >
        Any cancellation is subjects to 10% deduct on at the discretion of the company
      </div>
    </div>
  );
};

/* ── 3. BOOKING ORDER PRINT ── */
export const BookingOrderPrint = ({ data = {} }) => {
  const formattedDate = (data.booking_date || '').replace(/-/g, '/');

  return (
    <div className="printable-dc-sheet printable-voucher-sheet" style={sheetBox}>
      <VoucherHeader />

      {/* Title Banner Row with Solid Black Badge */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.85rem',
          fontFamily: "'Times New Roman', Times, serif",
        }}
      >
        <div style={{ fontSize: '0.88rem', fontWeight: 'bold' }}>ORDER NO: {data.booking_no}</div>
        <div
          style={{
            backgroundColor: '#000',
            color: '#fff',
            padding: '0.25rem 1.45rem',
            fontWeight: 'bold',
            fontSize: '0.88rem',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            borderRadius: '1px',
            WebkitPrintColorAdjust: 'exact',
            printColorAdjust: 'exact',
            fontFamily: "'Times New Roman', Times, serif",
          }}
        >
          BOOKING ORDER
        </div>
        <div style={{ fontSize: '0.88rem', fontWeight: 'bold' }}>Date : {formattedDate}</div>
      </div>

      {/* Customer Info */}
      <div style={{ marginBottom: '0.75rem', fontSize: '0.85rem', fontFamily: "'Times New Roman', Times, serif" }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.55rem' }}>
          <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', minWidth: '130px' }}>Customer Name :</span>
          <span style={{ ...underlineField, fontWeight: 'bold' }}>{data.customer_name || ''}</span>
        </div>

        <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '0.55rem' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', flex: 1.2 }}>
            <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', minWidth: '130px' }}>Booking Amount:</span>
            <span style={{ ...underlineField, fontWeight: 'bold' }}>Rs. {data.booking_amount || 0}/-</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', flex: 1 }}>
            <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', minWidth: '75px' }}>Model :</span>
            <span style={{ ...underlineField, fontWeight: 'bold' }}>{data.model_name || ''}</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '0.55rem' }}>
          <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', minWidth: '130px' }}>Sum of Rupees :</span>
          <span style={{ ...underlineField, textTransform: 'capitalize' }}>
            {numberToWords(data.booking_amount)}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '0.55rem' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', flex: 1 }}>
            <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', minWidth: '130px' }}>Total Amount:</span>
            <span style={underlineField}>Rs. {data.total_amount || 0}/-</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', flex: 1 }}>
            <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', minWidth: '75px' }}>Balance :</span>
            <span style={underlineField}>Rs. {data.balance_amount || 0}/-</span>
          </div>
        </div>
      </div>

      {/* Mode of Payment Pill */}
      <div style={{ margin: '1rem 0 0.5rem 0' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.75rem',
            border: '1px solid #555',
            borderRadius: '16px',
            padding: '0.25rem 1.15rem',
            fontSize: '0.8rem',
            fontFamily: "'Times New Roman', Times, serif",
          }}
        >
          <span style={{ color: '#222' }}>Mode of payment</span>
          <strong style={{ color: '#000', textTransform: 'uppercase' }}>{data.payment_mode || 'CASH'}</strong>
        </div>
      </div>

      {/* Signatures below Mode of payment */}
      <VoucherFooter />

      {/* Disclaimer Notice */}
      <div
        style={{
          border: '1px solid #777',
          borderRadius: '3px',
          padding: '0.45rem 0.65rem',
          fontSize: '0.7rem',
          color: '#111',
          marginTop: '1.25rem',
          marginBottom: '0.25rem',
          lineHeight: 1.4,
          textAlign: 'center',
          fontFamily: "'Times New Roman', Times, serif",
        }}
      >
        Any cancellation is subjects to 10% deduct on at the discretion of the company
      </div>
    </div>
  );
};

/* ── 4. FITTING BILL PRINT (Matches A4 Tax Invoice PDF Reference) ── */
const formatINR = (val) => {
  const num = Number(val || 0);
  return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const toTitleWords = (num) => {
  const words = numberToWords(num);
  return words.replace(/\b\w/g, (c) => c.toUpperCase());
};

export const FittingBillPrint = ({ data = {}, billing = {} }) => {
  const purchasedQty = Number(data.purchased_qty ?? data.quantity ?? data.total_qty ?? 0);
  const billedQty = Number(billing.billing_qty ?? data.billed_qty ?? purchasedQty);
  const sellPrice = Number(billing.sell_price ?? data.sell_price ?? 0);
  const itemDisc = Number(billing.discount ?? data.discount ?? 0);
  const extraDisc = Number(billing.extra_discount ?? data.extra_discount ?? 0);

  const rawLineTotal = Number((billedQty * sellPrice).toFixed(2));
  const netSellingAmt = Math.max(0, Number((rawLineTotal - itemDisc).toFixed(2)));
  const taxableAmt = Math.max(0, Number((netSellingAmt - extraDisc).toFixed(2)));

  const gstPct = Number(billing.gst_percent ?? data.gst_percent ?? 0);
  const taxType = billing.tax_type || data.tax_type || 'IGST';
  const taxAmt = Number(((taxableAmt * gstPct) / 100).toFixed(2));
  const halfTax = Number((taxAmt / 2).toFixed(2));
  const grandTotal = Number((taxableAmt + taxAmt).toFixed(2));

  const billNo = billing.bill_no || data.bill_no || data.fitting_no || '-';
  const rawDate = billing.bill_date || data.bill_date || data.fitting_date || '';
  const formattedDate = rawDate.replace(/\//g, '-');

  const companyGstin = billing.company_gstin || data.company_gstin || '';
  const copyType = billing.copy_type || data.copy_type || 'Original Copy';
  const placeOfSupply = billing.place_of_supply || data.place_of_supply || 'Tamilnadu (33)';
  const reverseCharge = billing.reverse_charge || data.reverse_charge || 'N';
  const grRrNo = billing.gr_rr_no || data.gr_rr_no || '';
  const transport = billing.transport || data.transport || '';
  const vehicleNo = billing.vehicle_no || data.vehicle_no || billing.vehicle_model || data.vehicle_model || data.model || '';
  const station = billing.station || data.station || '';

  const customerName = billing.customer_name || data.customer_name || 'Walk-in Customer';
  const customerPhone = billing.customer_phone || data.customer_phone || data.phone_number || '';
  const billedToAddress = billing.billed_to_address || data.billed_to_address || '';
  const billedToGstin = billing.billed_to_gstin || data.billed_to_gstin || '';

  const shippedToName = billing.shipped_to_name || data.shipped_to_name || customerName;
  const shippedToAddress = billing.shipped_to_address || data.shipped_to_address || billedToAddress;
  const shippedToGstin = billing.shipped_to_gstin || data.shipped_to_gstin || billedToGstin;

  const hsnCode = billing.hsn_code || data.hsn_code || '8714';
  const unit = billing.unit || data.unit || 'Pcs.';
  const particulars = data.particulars || (data.items && data.items[0]?.particulars) || '-';

  const fontSans = 'Arial, Helvetica, sans-serif';

  const metaRow = (label, val) => (
    <div style={{ display: 'flex', fontSize: '12.5px', lineHeight: 1.45, color: '#000' }}>
      <span style={{ width: '105px', flexShrink: 0 }}>{label}</span>
      <span style={{ width: '14px', textAlign: 'center', flexShrink: 0 }}>:</span>
      <span style={{ flex: 1, fontWeight: 500 }}>{val || ''}</span>
    </div>
  );

  const renderAddressLines = (addr, phone) => {
    const lines = String(addr || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    return (
      <>
        {lines.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
        {phone && !String(addr || '').includes(phone) && <div>Ph: {phone}</div>}
      </>
    );
  };

  return (
    <div
      className="printable-fitting-sheet"
      style={{
        fontFamily: fontSans,
        color: '#000',
        background: '#fff',
        border: '1.2px solid #000',
        width: '100%',
        maxWidth: '100%',
        height: 'auto',
        margin: '0 auto',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        fontSize: '13px',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {/* TOP + MIDDLE BODY */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {/* 1. HEADER BOX */}
        <div style={{ borderBottom: '1px solid #000', padding: '6px 10px 8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px' }}>
            <div style={{ fontWeight: 700 }}>
              GSTIN &nbsp;:&nbsp; {companyGstin || '—'}
            </div>
            <div style={{ fontStyle: 'italic' }}>{copyType}</div>
          </div>


          <div style={{ display: 'grid', gridTemplateColumns: '84px 1fr 84px', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
              <img
                src="/royal-bikes-logo.png.jpeg"
                onError={(e) => { e.target.src = '/royal_bikes_logo.svg'; }}
                alt="Royal Bikes"
                style={{
                  height: '60px',
                  width: '76px',
                  objectFit: 'contain',
                  display: 'block'
                }}
              />
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, textDecoration: 'underline', letterSpacing: '0.03em' }}>
                FITTING BILL
              </div>
              <div style={{ fontSize: 'calc(1.3rem + 2px)', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.04em', lineHeight: 1.15, marginTop: '2px', color: '#000', fontFamily: F }}>
                ROYAL BIKES
              </div>
              <div style={{ fontSize: '12px', lineHeight: 1.35, marginTop: '2px' }}>
                104/1, Erukkanchery High Road, Sharma Nagar, Vyasarpadi, Chennai-600039
              </div>
              <div style={{ fontSize: '11.8px', fontWeight: 700, fontStyle: 'italic', marginTop: '1px' }}>
                Tel. : 04426227233 &nbsp;|&nbsp; Sales : 6380108779 &nbsp;|&nbsp; E-Mail : royalbikes2020@gmail.com
              </div>
            </div>
            <div />
          </div>
        </div>

        {/* 2. INVOICE METADATA TWO-COLUMN GRID */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderBottom: '1px solid #000' }}>
          <div style={{ borderRight: '1px solid #000', padding: '6px 10px' }}>
            {metaRow('Invoice No.', billNo)}
            {metaRow('Dated', formattedDate)}
            {metaRow('Place of Supply', placeOfSupply)}
            {metaRow('Reverse Charge', reverseCharge)}
          </div>
          <div style={{ padding: '6px 10px' }}>
            {metaRow('GR/RR No.', grRrNo)}
            {metaRow('Transport', transport)}
            {metaRow('Vehicle No.', vehicleNo)}
            {metaRow('Station', station)}
          </div>
        </div>

        {/* 3. BILLED TO / SHIPPED TO TWO-COLUMN GRID */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderBottom: '1px solid #000' }}>
          <div style={{ borderRight: '1px solid #000', padding: '6px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '90px' }}>
            <div style={{ fontSize: '12.5px', lineHeight: 1.4 }}>
              <div style={{ fontWeight: 700, fontStyle: 'italic', marginBottom: '2px' }}>Billed to &nbsp;:</div>
              <div style={{ fontWeight: 600 }}>{customerName}</div>
              {renderAddressLines(billedToAddress, customerPhone)}
            </div>
            <div style={{ display: 'flex', fontSize: '12.5px', marginTop: '8px' }}>
              <span style={{ width: '105px' }}>GSTIN / UIN</span>
              <span style={{ width: '14px', textAlign: 'center' }}>:</span>
              <span>{billedToGstin}</span>
            </div>
          </div>

          <div style={{ padding: '6px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '90px' }}>
            <div style={{ fontSize: '12.5px', lineHeight: 1.4 }}>
              <div style={{ fontWeight: 700, fontStyle: 'italic', marginBottom: '2px' }}>Shipped to &nbsp;:</div>
              <div style={{ fontWeight: 600 }}>{shippedToName}</div>
              {renderAddressLines(shippedToAddress, customerPhone)}
            </div>
            <div style={{ display: 'flex', fontSize: '12.5px', marginTop: '8px' }}>
              <span style={{ width: '105px' }}>GSTIN / UIN</span>
              <span style={{ width: '14px', textAlign: 'center' }}>:</span>
              <span>{shippedToGstin}</span>
            </div>
          </div>
        </div>

        {/* 4. LINE ITEMS TABLE (content-based flexible height) */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: '12.5px' }}>
            <colgroup>
              <col style={{ width: '40px' }} />
              <col />
              <col style={{ width: '76px' }} />
              <col style={{ width: '66px' }} />
              <col style={{ width: '48px' }} />
              <col style={{ width: '74px' }} />
              <col style={{ width: '92px' }} />
            </colgroup>
            <thead>
              <tr style={{ borderBottom: '1px solid #000' }}>
                <th style={{ borderRight: '1px solid #000', padding: '5px 4px', textAlign: 'right', fontWeight: 700 }}>S.N.</th>
                <th style={{ borderRight: '1px solid #000', padding: '5px 6px', textAlign: 'left', fontWeight: 700 }}>Description of Goods</th>
                <th style={{ borderRight: '1px solid #000', padding: '5px 5px', textAlign: 'left', fontWeight: 700, lineHeight: 1.2 }}>HSN/SAC Code</th>
                <th style={{ borderRight: '1px solid #000', padding: '5px 5px', textAlign: 'right', fontWeight: 700 }}>Qty.</th>
                <th style={{ borderRight: '1px solid #000', padding: '5px 5px', textAlign: 'left', fontWeight: 700 }}>Unit</th>
                <th style={{ borderRight: '1px solid #000', padding: '5px 5px', textAlign: 'right', fontWeight: 700 }}>Price</th>
                <th style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 700 }}>Amount(₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ verticalAlign: 'top', height: '24px' }}>
                <td style={{ borderRight: '1px solid #000', padding: '7px 5px 2px', textAlign: 'right' }}>1.</td>
                <td style={{ borderRight: '1px solid #000', padding: '7px 6px 2px', textAlign: 'left', textTransform: 'uppercase' }}>
                  <div>{particulars}</div>
                  {itemDisc > 0 && (
                    <div style={{ fontSize: '11.2px', color: '#333', textTransform: 'none', marginTop: '2px' }}>
                      (Less Item Disc: ₹{formatINR(itemDisc)})
                    </div>
                  )}
                </td>
                <td style={{ borderRight: '1px solid #000', padding: '7px 5px 2px', textAlign: 'left' }}>{hsnCode}</td>
                <td style={{ borderRight: '1px solid #000', padding: '7px 5px 2px', textAlign: 'right' }}>{billedQty.toFixed(2)}</td>
                <td style={{ borderRight: '1px solid #000', padding: '7px 5px 2px', textAlign: 'left' }}>{unit}</td>
                <td style={{ borderRight: '1px solid #000', padding: '7px 5px 2px', textAlign: 'right' }}>{formatINR(sellPrice)}</td>
                <td style={{ padding: '7px 6px 2px', textAlign: 'right' }}>{formatINR(netSellingAmt)}</td>
              </tr>

              {/* Modest breathing room row preserving continuous vertical borders */}
              <tr style={{ height: '36px' }}>
                <td style={{ borderRight: '1px solid #000' }}>&nbsp;</td>
                <td style={{ borderRight: '1px solid #000' }}>&nbsp;</td>
                <td style={{ borderRight: '1px solid #000' }}>&nbsp;</td>
                <td style={{ borderRight: '1px solid #000' }}>&nbsp;</td>
                <td style={{ borderRight: '1px solid #000' }}>&nbsp;</td>
                <td style={{ borderRight: '1px solid #000' }}>&nbsp;</td>
                <td>&nbsp;</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 5. SUBTOTAL + GST + GRAND TOTAL SECTION */}
        <div style={{ borderTop: '1px solid #000', borderBottom: '1px solid #000', fontSize: '12.5px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '3px 6px 1px' }}>
            <div style={{ width: '92px', textAlign: 'right', fontWeight: 700, borderTop: '1px solid #000', paddingTop: '2px' }}>
              {formatINR(netSellingAmt)}
            </div>
          </div>

          {extraDisc > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 92px', alignItems: 'center', padding: '1px 6px' }}>
              <div style={{ textAlign: 'right', paddingRight: '24px', fontStyle: 'italic' }}>
                Less &nbsp;:&nbsp; Additional Discount
              </div>
              <div style={{ textAlign: 'right' }}>- {formatINR(extraDisc)}</div>
            </div>
          )}

          {taxType === 'CGST + SGST' && gstPct > 0 ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px 70px 92px', alignItems: 'center', padding: '2px 6px' }}>
                <div style={{ textAlign: 'right', paddingRight: '20px', fontStyle: 'italic' }}>Add &nbsp;:&nbsp; CGST</div>
                <div style={{ textAlign: 'center', fontStyle: 'italic' }}>@</div>
                <div style={{ textAlign: 'right', fontStyle: 'italic', paddingRight: '10px' }}>{(gstPct / 2).toFixed(2)} %</div>
                <div style={{ textAlign: 'right' }}>{formatINR(halfTax)}</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px 70px 92px', alignItems: 'center', padding: '1px 6px 4px' }}>
                <div style={{ textAlign: 'right', paddingRight: '20px', fontStyle: 'italic' }}>Add &nbsp;:&nbsp; SGST</div>
                <div style={{ textAlign: 'center', fontStyle: 'italic' }}>@</div>
                <div style={{ textAlign: 'right', fontStyle: 'italic', paddingRight: '10px' }}>{(gstPct / 2).toFixed(2)} %</div>
                <div style={{ textAlign: 'right' }}>{formatINR(Number((taxAmt - halfTax).toFixed(2)))}</div>
              </div>
            </>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px 70px 92px', alignItems: 'center', padding: '2px 6px 4px' }}>
              <div style={{ textAlign: 'right', paddingRight: '20px', fontStyle: 'italic' }}>
                Add &nbsp;:&nbsp; {taxType === 'CGST + SGST' ? 'GST' : 'IGST'}
              </div>
              <div style={{ textAlign: 'center', fontStyle: 'italic' }}>@</div>
              <div style={{ textAlign: 'right', fontStyle: 'italic', paddingRight: '10px' }}>{gstPct.toFixed(2)} %</div>
              <div style={{ textAlign: 'right' }}>{formatINR(taxAmt)}</div>
            </div>
          )}

          {/* Grand Total Bar */}
          <div
            style={{
              borderTop: '1px solid #000',
              display: 'grid',
              gridTemplateColumns: '1fr 125px 40px 92px',
              alignItems: 'center',
              padding: '4px 6px',
              fontSize: '13.5px',
              fontWeight: 700,
            }}
          >
            <div style={{ textAlign: 'right', paddingRight: '18px' }}>Grand Total</div>
            <div style={{ textAlign: 'right', paddingRight: '10px' }}>{billedQty.toFixed(2)} &nbsp;{unit}</div>
            <div style={{ textAlign: 'center' }}>₹</div>
            <div style={{ textAlign: 'right' }}>{formatINR(grandTotal)}</div>
          </div>
        </div>

        {/* 6. TAX SUMMARY MINI-TABLE + AMOUNT IN WORDS */}
        <div style={{ padding: '8px 10px 8px', borderBottom: '1px solid #000' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: '11.8px', marginBottom: '10px' }}>
            <thead>
              <tr>
                <th style={{ borderBottom: '1px solid #000', padding: '2px 12px 2px 0', textAlign: 'left', fontWeight: 700 }}>Tax Rate</th>
                <th style={{ borderBottom: '1px solid #000', padding: '2px 12px', textAlign: 'right', fontWeight: 700 }}>Taxable Amt.</th>
                {taxType === 'CGST + SGST' && gstPct > 0 ? (
                  <>
                    <th style={{ borderBottom: '1px solid #000', padding: '2px 12px', textAlign: 'right', fontWeight: 700 }}>CGST Amt.</th>
                    <th style={{ borderBottom: '1px solid #000', padding: '2px 12px', textAlign: 'right', fontWeight: 700 }}>SGST Amt.</th>
                  </>
                ) : (
                  <th style={{ borderBottom: '1px solid #000', padding: '2px 12px', textAlign: 'right', fontWeight: 700 }}>IGST Amt.</th>
                )}
                <th style={{ borderBottom: '1px solid #000', padding: '2px 0 2px 12px', textAlign: 'right', fontWeight: 700 }}>Total Tax</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ padding: '3px 12px 2px 0', textAlign: 'left' }}>{gstPct}%</td>
                <td style={{ padding: '3px 12px 2px', textAlign: 'right' }}>{formatINR(taxableAmt)}</td>
                {taxType === 'CGST + SGST' && gstPct > 0 ? (
                  <>
                    <td style={{ padding: '3px 12px 2px', textAlign: 'right' }}>{formatINR(halfTax)}</td>
                    <td style={{ padding: '3px 12px 2px', textAlign: 'right' }}>{formatINR(Number((taxAmt - halfTax).toFixed(2)))}</td>
                  </>
                ) : (
                  <td style={{ padding: '3px 12px 2px', textAlign: 'right' }}>{formatINR(taxAmt)}</td>
                )}
                <td style={{ padding: '3px 0 2px 12px', textAlign: 'right' }}>{formatINR(taxAmt)}</td>
              </tr>
            </tbody>
          </table>

          <div style={{ fontSize: '13px', fontWeight: 700 }}>
            Rupees {toTitleWords(Math.round(grandTotal))}
          </div>
        </div>
      </div>

      {/* 7. BOTTOM TERMS & CONDITIONS + SIGNATURES */}
      <div style={{ display: 'grid', gridTemplateColumns: '0.92fr 1.08fr' }}>
        <div style={{ borderRight: '1px solid #000', padding: '6px 10px 10px', fontSize: '11.5px', lineHeight: 1.45 }}>
          <div style={{ fontWeight: 700, textDecoration: 'underline', marginBottom: '2px' }}>Terms & Conditions</div>
          <div>E.&amp; O.E.</div>
          <div>1. Goods once sold will not be taken back.</div>
          <div>2. Interest @ 18% p.a. will be charged if the payment is not made with in the stipulated time.</div>
          <div>3. Subject to 'Chennai' Jurisdiction only.</div>
        </div>

        <div style={{ padding: '6px 10px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '104px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700 }}>
            Receiver's Signature &nbsp;&nbsp;:
          </div>
          <div>
            <div style={{ textAlign: 'right', fontSize: '13px', fontWeight: 'bold', fontFamily: F }}>for ROYAL BIKES</div>
            <div style={{ textAlign: 'right', fontSize: '12.5px', fontWeight: 700, marginTop: '28px' }}>Authorised Signatory</div>
          </div>
        </div>
      </div>
    </div>
  );
};
