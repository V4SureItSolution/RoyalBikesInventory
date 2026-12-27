import React from 'react';
import { PrintHeader } from './PrintHeader';

export const FittingStockPrintLayout = ({ groupedStocks = [], totalAvailableStock = 0, totalItems = 0 }) => {
  const printedOn = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const totalPurchased = groupedStocks.reduce(
    (sum, g) => sum + g.items.reduce((s, it) => s + Number(it.total_purchased || 0), 0),
    0
  );
  const totalBilled = groupedStocks.reduce(
    (sum, g) => sum + g.items.reduce((s, it) => s + Number(it.total_billed || 0), 0),
    0
  );

  return (
    <div className="fitting-stock-print-sheet">
      <style>{`
        .fitting-stock-print-sheet {
          background: #ffffff;
          color: #000000;
          font-family: Arial, Helvetica, sans-serif;
          width: 100%;
          padding: 4mm 6mm;
          box-sizing: border-box;
        }
        .fitting-stock-print-table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 10px;
          font-size: 12px;
        }
        .fitting-stock-print-table thead {
          display: table-header-group;
        }
        .fitting-stock-print-table tr {
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .fitting-stock-print-table th,
        .fitting-stock-print-table td {
          border: 1px solid #334155;
          padding: 6px 8px;
        }
        .fitting-stock-print-table th {
          background-color: #f1f5f9 !important;
          font-weight: 700;
          text-transform: uppercase;
          font-size: 11px;
        }
        .fitting-stock-print-model-row td {
          background-color: #e2e8f0 !important;
          font-weight: 700;
          font-size: 12.5px;
          color: #0f172a;
        }
      `}</style>

      <div style={{ borderBottom: '2px solid #000000', paddingBottom: '8px', marginBottom: '10px' }}>
        <PrintHeader />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            Available Fitting Stock Report
          </h3>
          <div style={{ fontSize: '11.5px', color: '#334155', marginTop: '2px' }}>
            Models: <strong>{groupedStocks.length}</strong> &nbsp;|&nbsp; Total Parts: <strong>{totalItems}</strong> &nbsp;|&nbsp; Total Available Stock: <strong>{Number(totalAvailableStock).toFixed(2).replace(/\.00$/, '')}</strong>
          </div>
        </div>
        <div style={{ fontSize: '11px', color: '#475569', textAlign: 'right' }}>
          Printed: {printedOn}
        </div>
      </div>

      <table className="fitting-stock-print-table">
        <thead>
          <tr>
            <th style={{ textAlign: 'left', width: '40%' }}>Model / Particulars</th>
            <th style={{ textAlign: 'right', width: '12%' }}>Purchased</th>
            <th style={{ textAlign: 'right', width: '12%' }}>Billed</th>
            <th style={{ textAlign: 'right', width: '12%' }}>Min Level</th>
            <th style={{ textAlign: 'right', width: '12%' }}>Available Stock</th>
            <th style={{ textAlign: 'center', width: '12%' }}>Alert</th>
          </tr>
        </thead>
        <tbody>
          {groupedStocks.map((group) => (
            <React.Fragment key={group.modelName}>
              <tr className="fitting-stock-print-model-row">
                <td colSpan={6}>{group.modelName}</td>
              </tr>
              {group.items.map((st) => {
                const avail = Number(st.available_qty || 0);
                const minLvl = Number(st.min_stock_level ?? 5);
                const isOut = avail <= 0;
                const isLow = !isOut && avail < minLvl;
                const alertText = isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock';
                return (
                  <tr key={st.id || st.particulars_key}>
                    <td style={{ paddingLeft: '18px', fontWeight: 600 }}>↳ {st.particulars}</td>
                    <td style={{ textAlign: 'right' }}>{st.total_purchased}</td>
                    <td style={{ textAlign: 'right' }}>{st.total_billed}</td>
                    <td style={{ textAlign: 'right' }}>{minLvl}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{st.available_qty}</td>
                    <td style={{ textAlign: 'center', fontWeight: 600 }}>{alertText}</td>
                  </tr>
                );
              })}
            </React.Fragment>
          ))}
        </tbody>
        <tfoot>
          <tr style={{ backgroundColor: '#f8fafc', fontWeight: 700 }}>
            <td style={{ textAlign: 'right' }}>TOTAL</td>
            <td style={{ textAlign: 'right' }}>{Number(totalPurchased).toFixed(2).replace(/\.00$/, '')}</td>
            <td style={{ textAlign: 'right' }}>{Number(totalBilled).toFixed(2).replace(/\.00$/, '')}</td>
            <td style={{ textAlign: 'right' }}>—</td>
            <td style={{ textAlign: 'right', fontSize: '13px' }}>{Number(totalAvailableStock).toFixed(2).replace(/\.00$/, '')}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
