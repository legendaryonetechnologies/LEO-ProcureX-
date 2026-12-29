function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function exportToCsv<T extends Record<string, unknown>>(rows: T[], filename: string) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Exports an Excel-compatible SpreadsheetML (.xls) file with zero external dependencies.
 */
export function exportToExcel<T extends Record<string, unknown>>(
  rows: T[],
  sheetName: string,
  filename: string
) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) =>
    String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');

  const headerCells = headers
    .map((h) => `<th style="background:#4338ca;color:#ffffff;font-weight:bold;padding:6px 10px;">${esc(h)}</th>`)
    .join('');
  const bodyRows = rows
    .map(
      (r) =>
        `<tr>${headers.map((h) => `<td style="padding:5px 10px;border:1px solid #e2e8f0;">${esc(r[h])}</td>`).join('')}</tr>`
    )
    .join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(sheetName)}</title></head><body><table border="1" cellspacing="0"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></body></html>`;
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Opens a clean printable PDF report window branded with LEO ProcureX / Legendary One.
 */
export function printTableReport(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  companyName = 'LEO ProcureX',
  footerNote = 'Powered by Legendary One • Where Innovation Meets Excellence'
) {
  const esc = (v: unknown) =>
    String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');

  const win = window.open('', '_blank', 'width=1024,height=720');
  if (!win) {
    window.print();
    return;
  }
  const head = headers.map((h) => `<th>${esc(h)}</th>`).join('');
  const body = rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
  win.document.write(`<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(title)} — LEO ProcureX</title>
<style>
  body { font-family: Inter, Segoe UI, sans-serif; color: #0f172a; padding: 28px; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #4338ca; padding-bottom: 12px; margin-bottom: 18px; }
  .brand { font-size: 20px; font-weight: 800; color: #4338ca; }
  .sub { font-size: 12px; color: #475569; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 12px; }
  th { background: #4338ca; color: #fff; text-align: left; padding: 8px; }
  td { border-bottom: 1px solid #e2e8f0; padding: 7px 8px; }
  tr:nth-child(even) td { background: #f8fafc; }
  .foot { margin-top: 24px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 8px; display: flex; justify-content: space-between; }
</style></head><body>
  <div class="top">
    <div>
      <div class="brand">LEO ProcureX</div>
      <div class="sub">${esc(companyName)}</div>
    </div>
    <div style="text-align:right">
      <div style="font-size:15px;font-weight:700">${esc(title)}</div>
      <div class="sub">${esc(subtitle)}</div>
    </div>
  </div>
  <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
  <div class="foot"><span>${esc(footerNote)}</span><span>Generated: ${new Date().toLocaleString('en-IN')}</span></div>
  <script>window.onload = function() { window.print(); };</script>
</body></html>`);
  win.document.close();
}
