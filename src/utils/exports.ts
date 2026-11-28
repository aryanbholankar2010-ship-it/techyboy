import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { PlotRecord, TownshipState } from '../types/township';
import { computeFinancialSummary, formatINRCompact, formatINRFull } from './financials';

export type ReportKind =
  | 'master_plan'
  | 'plot_inventory'
  | 'individual_plot'
  | 'project_budget'
  | 'revenue_profit'
  | 'infrastructure_cost'
  | 'development_progress';

export type ExportFormat = 'pdf' | 'xlsx' | 'csv';

const DISCLAIMER =
  'PRELIMINARY PLANNING ESTIMATE ONLY: Not an approved layout. Legal road access, NA conversion, TP sanction, market rates, and sales are unverified.';

function buildReportRows(
  kind: ReportKind,
  state: TownshipState,
  selectedPlot?: PlotRecord | null,
): { title: string; headers: string[]; rows: (string | number)[][] } {
  const fin = computeFinancialSummary(state);

  switch (kind) {
    case 'master_plan':
      return {
        title: 'Complete Project Master Plan Summary',
        headers: ['Section', 'Metric / Item', 'Value', 'Notes'],
        rows: [
          ['Project', 'Project Name', state.metadata.projectName, state.metadata.location],
          ['Land', 'Total Land', `${state.metadata.totalAcres} Acres`, `${fin.totalLandSqFt.toLocaleString('en-IN')} sq. ft.`],
          ['Land', 'Saleable Area', `${fin.saleableAreaSqFt.toLocaleString('en-IN')} sq. ft.`, `${fin.saleablePct.toFixed(1)}% of total`],
          ['Land', 'Non-Saleable Area (Roads/Parks/Amenity)', `${fin.nonSaleableAreaSqFt.toLocaleString('en-IN')} sq. ft.`, 'Preliminary allocation'],
          ['Inventory', 'Total Planned Plots', fin.totalPlots, `Available: ${fin.availableCount}, Sold: ${fin.soldCount}, Reserved: ${fin.reservedCount}, Blocked: ${fin.blockedCount}`],
          ['Financials', 'Average Asking Price', `₹${Math.round(fin.avgPricePerSqFt)}/sq.ft.`, 'Hypothetical assumption'],
          ['Financials', 'Total Potential Revenue', formatINRFull(fin.totalPotentialRevenue), formatINRCompact(fin.totalPotentialRevenue)],
          ['Financials', 'Actual Collected Revenue (Sold Only)', formatINRFull(fin.actualCollectedRevenue), formatINRCompact(fin.actualCollectedRevenue)],
          ['Financials', 'Total Estimated Budget', formatINRFull(fin.totalEstimatedBudget), formatINRCompact(fin.totalEstimatedBudget)],
          ['Financials', 'Estimated Net Profit', formatINRFull(fin.estimatedNetProfit), `ROI: ${fin.estimatedRoiPct.toFixed(1)}%`],
          ['Access', 'Road Access Status', state.metadata.existingRoadAccess, 'Unresolved — requires survey & legal ROW'],
        ],
      };

    case 'plot_inventory':
      return {
        title: 'Plot Inventory Report',
        headers: ['Plot', 'Block', 'Dimensions (ft)', 'Area (sq.ft.)', 'Rate (₹/sq.ft.)', 'Asking Price (₹)', 'Status', 'Phase', 'Notes'],
        rows: state.plots.map((p) => [
          p.label,
          `Block ${p.block}`,
          `${p.widthFt} x ${p.depthFt}`,
          p.areaSqFt,
          p.pricePerSqFt,
          Math.round(p.areaSqFt * p.pricePerSqFt),
          p.status.toUpperCase(),
          p.phaseId,
          p.notes,
        ]),
      };

    case 'individual_plot': {
      const target = selectedPlot || state.plots[0];
      return {
        title: `Individual Plot Information — ${target.label}`,
        headers: ['Attribute', 'Value'],
        rows: [
          ['Project', state.metadata.projectName],
          ['Plot Number', target.label],
          ['Block / Sector', `Block ${target.block} (${target.roadAccessLabel})`],
          ['Facing', target.facing],
          ['Dimensions', `${target.widthFt} ft × ${target.depthFt} ft`],
          ['Area', `${target.areaSqFt.toLocaleString('en-IN')} sq. ft.`],
          ['Rate per Sq. Ft.', formatINRFull(target.pricePerSqFt)],
          ['Total Asking Price', formatINRFull(target.areaSqFt * target.pricePerSqFt)],
          ['Status', target.status.toUpperCase()],
          ['Realized Revenue Contribution', target.status === 'sold' ? formatINRFull(target.areaSqFt * target.pricePerSqFt) : '₹0 (Not yet sold)'],
          ['Development Phase', target.phaseId],
          ['Notes', target.notes],
        ],
      };
    }

    case 'project_budget':
      return {
        title: 'Project Budget & Expense Report',
        headers: ['Category', 'Estimated (₹ Lakhs)', 'Actual Spent (₹ Lakhs)', 'Remaining (₹ Lakhs)', 'Notes'],
        rows: [
          ...state.budget.map((b) => [
            b.name,
            b.estimatedLakhs,
            b.actualSpentLakhs,
            Number(Math.max(0, b.estimatedLakhs - b.actualSpentLakhs).toFixed(2)),
            b.notes,
          ]),
          [
            'TOTAL',
            Number((fin.totalEstimatedBudget / 100000).toFixed(2)),
            Number((fin.totalActualSpent / 100000).toFixed(2)),
            Number((fin.remainingBudget / 100000).toFixed(2)),
            `Cost/Saleable Sq.Ft: ₹${Math.round(fin.costPerSaleableSqFt)}`,
          ],
        ],
      };

    case 'revenue_profit':
      return {
        title: 'Revenue & Profit Analysis Report',
        headers: ['Metric', 'Amount (INR)', 'Compact', 'Remarks'],
        rows: [
          ['Actual Collected Revenue (Sold Plots Only)', formatINRFull(fin.actualCollectedRevenue), formatINRCompact(fin.actualCollectedRevenue), `${fin.soldCount} plots (${fin.soldAreaSqFt.toLocaleString('en-IN')} sq.ft.)`],
          ['Reserved Pipeline Value', formatINRFull(fin.reservedPipelineRevenue), formatINRCompact(fin.reservedPipelineRevenue), `${fin.reservedCount} plots`],
          ['Remaining Available Inventory Value', formatINRFull(fin.remainingInventoryValue), formatINRCompact(fin.remainingInventoryValue), `${fin.availableCount} plots`],
          ['Total Potential Revenue (Excl. Blocked)', formatINRFull(fin.totalPotentialRevenue), formatINRCompact(fin.totalPotentialRevenue), 'Hypothetical projection'],
          ['Total Estimated Development Budget', formatINRFull(fin.totalEstimatedBudget), formatINRCompact(fin.totalEstimatedBudget), 'Editable planning allowance'],
          ['Actual Expenses Incurred', formatINRFull(fin.totalActualSpent), formatINRCompact(fin.totalActualSpent), 'Logged actual spend'],
          ['Realized Net Profit (Actual Revenue - Actual Spend)', formatINRFull(fin.realizedNetProfit), formatINRCompact(fin.realizedNetProfit), `Realized ROI: ${fin.realizedRoiPct.toFixed(1)}%`],
          ['Estimated Net Project Profit', formatINRFull(fin.estimatedNetProfit), formatINRCompact(fin.estimatedNetProfit), `Estimated ROI: ${fin.estimatedRoiPct.toFixed(1)}%`],
          ['Average Profit per Active Plot', formatINRFull(fin.avgProfitPerPlot), formatINRCompact(fin.avgProfitPerPlot), 'Preliminary assumption'],
        ],
      };

    case 'infrastructure_cost':
      return {
        title: 'Infrastructure Cost & Engineering Report',
        headers: ['Component', 'Layer', 'Placement', 'Length / Area', 'Est. Cost (₹ Lakhs)', 'Status', 'Maintenance Notes'],
        rows: state.infrastructure.map((inf) => [
          inf.name,
          inf.layerKey,
          inf.subLayer,
          inf.lengthOrArea,
          inf.estimatedCostLakhs,
          inf.status,
          inf.maintenanceNotes,
        ]),
      };

    case 'development_progress':
      return {
        title: 'Development Phases Progress Report',
        headers: ['Phase', 'Scope', 'Budget (₹ Lakhs)', 'Spent (₹ Lakhs)', 'Completion %', 'Plots Assigned', 'Status', 'Notes'],
        rows: state.phases.map((ph) => {
          const count = state.plots.filter((p) => p.phaseId === ph.id).length;
          return [
            ph.name,
            ph.subtitle,
            ph.budgetLakhs,
            ph.expensesLakhs,
            `${ph.completionPct}%`,
            count,
            ph.status,
            ph.notes,
          ];
        }),
      };
  }
}

export function exportTownshipReport(
  kind: ReportKind,
  format: ExportFormat,
  state: TownshipState,
  selectedPlot?: PlotRecord | null,
): void {
  const { title, headers, rows } = buildReportRows(kind, state, selectedPlot);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeFileBase = `jalgaon_${kind}_${dateStamp}`;

  if (format === 'csv') {
    const escapeCell = (val: string | number) => {
      const s = String(val ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvLines = [
      escapeCell(state.metadata.projectName),
      escapeCell(title),
      escapeCell(DISCLAIMER),
      '',
      headers.map(escapeCell).join(','),
      ...rows.map((r) => r.map(escapeCell).join(',')),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `${safeFileBase}.csv`);
    return;
  }

  if (format === 'xlsx') {
    const aoa: (string | number)[][] = [
      [state.metadata.projectName],
      [title],
      [`Location: ${state.metadata.location}, ${state.metadata.state} | Generated: ${dateStamp}`],
      [DISCLAIMER],
      [],
      headers,
      ...rows,
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `${safeFileBase}.xlsx`);
    return;
  }

  // PDF Export
  const doc = new jsPDF({ orientation: headers.length > 5 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 14;

  doc.setFillColor(10, 20, 48);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(34, 211, 238);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(state.metadata.projectName, 12, 10);

  doc.setTextColor(241, 245, 249);
  doc.setFontSize(10);
  doc.text(title, 12, 16);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(`${state.metadata.location}, ${state.metadata.state}  |  Generated: ${dateStamp}`, 12, 22);

  y = 32;
  doc.setTextColor(180, 83, 9);
  doc.setFontSize(7.5);
  const discLines = doc.splitTextToSize(DISCLAIMER, pageWidth - 24);
  doc.text(discLines, 12, y);
  y += discLines.length * 4 + 4;

  // Table header
  const colWidth = (pageWidth - 24) / headers.length;
  const drawHeader = () => {
    doc.setFillColor(226, 232, 240);
    doc.rect(12, y, pageWidth - 24, 7, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    headers.forEach((h, i) => {
      doc.text(String(h).slice(0, 24), 13 + i * colWidth, y + 4.8);
    });
    y += 8;
  };

  drawHeader();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);

  rows.forEach((row, idx) => {
    if (y > pageHeight - 14) {
      doc.addPage();
      y = 14;
      drawHeader();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
    }
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(12, y - 3.5, pageWidth - 24, 6, 'F');
    }
    doc.setTextColor(30, 41, 59);
    row.forEach((cell, i) => {
      const txt = String(cell ?? '').replace(/₹/g, 'INR ').slice(0, 28);
      doc.text(txt, 13 + i * colWidth, y + 0.5);
    });
    y += 6;
  });

  doc.save(`${safeFileBase}.pdf`);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
