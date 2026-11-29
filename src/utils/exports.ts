import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { PlotRecord, TownshipState } from '../types/township';
import {
  computeFinancialSummary,
  formatINRCompact,
  formatINRFull,
  getPlotPaymentSummary,
} from './financials';

import {
  analyzeBoundaryPolygon,
  OFFICIAL_PLANNING_ACRES,
  REFERENCE_KML_ACRES,
} from './geospatial';

export type ReportKind =
  | 'master_plan'
  | 'plot_inventory'
  | 'individual_plot'
  | 'available_plots'
  | 'sold_plots'
  | 'reserved_plots'
  | 'financial_summary'
  | 'expense_report'
  | 'infrastructure_report'
  | 'access_report'
  | 'development_phase';

export type ExportFormat = 'pdf' | 'xlsx' | 'csv';

const DISCLAIMER =
  'HoloPlan Jalgaon is a preliminary spatial planning and visualization application. All boundaries, plot layouts, road alignments, access assumptions, infrastructure layouts, financial projections, and conceptual future buildings shown in this application are preliminary and conceptual in nature. They do not represent legally verified survey boundaries, confirmed right-of-way access, approved residential zoning, Non-Agricultural (NA) permission, Town Planning sanction, or guaranteed financial returns. All data must be independently verified through licensed surveyors, legal counsel, and competent government authorities before any sale, construction, or investment decision.';

function buildPlotRows(plots: PlotRecord[]) {
  return plots.map((p) => {
    const pay = getPlotPaymentSummary(p);
    return [
      p.label,
      `Block ${p.block}`,
      p.plotType,
      `${p.widthFt} x ${p.depthFt}`,
      p.areaSqFt,
      p.facing,
      p.pricePerSqFt,
      pay.askingTotal,
      p.status.toUpperCase(),
      pay.amountReceived,
      pay.outstandingAmount,
      p.roadAccessLabel,
    ];
  });
}

function buildReportRows(
  kind: ReportKind,
  state: TownshipState,
  selectedPlot?: PlotRecord | null,
): { title: string; assumptions: string; headers: string[]; rows: (string | number)[][] } {
  const fin = computeFinancialSummary(state);
  const kmlMetrics = state.metadata.uploadedKmlPolygon
    ? analyzeBoundaryPolygon(state.metadata.uploadedKmlPolygon)
    : null;
  const kmlAreaSummary = kmlMetrics
    ? `${kmlMetrics.areaAcres.toFixed(2)} Acres (uploaded ${state.metadata.uploadedKmlName || 'KML'}, diff ${kmlMetrics.discrepancyAcres >= 0 ? '+' : ''}${kmlMetrics.discrepancyAcres.toFixed(2)} Ac vs ${OFFICIAL_PLANNING_ACRES.toFixed(2)} Ac)`
    : `~${REFERENCE_KML_ACRES.toFixed(2)} Acres Prelim KML Ref (+${(REFERENCE_KML_ACRES - OFFICIAL_PLANNING_ACRES).toFixed(2)} Ac diff vs ${OFFICIAL_PLANNING_ACRES.toFixed(2)} Ac)`;
  const commonAssumptions = `Official Land: ${state.metadata.totalAcres} Acres (${fin.totalLandSqFt.toLocaleString('en-IN')} sq.ft.) | KML: ${kmlAreaSummary} | Access: ${state.metadata.accessVerificationStatus} | Boundary: ${state.metadata.siteBoundaryVerified ? 'Survey Confirmed' : 'UNVERIFIED / CONCEPTUAL'}`;

  switch (kind) {
    case 'master_plan':
      return {
        title: 'Overall Master Plan Summary',
        assumptions: commonAssumptions,
        headers: ['Section', 'Metric / Item', 'Value', 'Verification / Notes'],
        rows: [
          ['Project', 'Project & Gate Name', `${state.metadata.projectName} (${state.metadata.entranceGateName})`, state.metadata.location],
          ['Land', 'Official Planning Area', `${state.metadata.totalAcres} Acres (${fin.totalLandSqFt.toLocaleString('en-IN')} sq.ft.)`, `${fin.totalLandSqM.toLocaleString('en-IN')} sq.m. (Owner planning figure)`],
          ['Boundary', 'KML Boundary & Discrepancy', kmlMetrics ? `${kmlMetrics.areaAcres.toFixed(2)} Acres (${Math.round(kmlMetrics.perimeterM)} m perim.)` : `~${REFERENCE_KML_ACRES.toFixed(2)} Acres (Ref KML)`, kmlMetrics ? `Diff ${kmlMetrics.discrepancyAcres >= 0 ? '+' : ''}${kmlMetrics.discrepancyAcres.toFixed(2)} Ac vs 7.00 Ac — REQUIRES SURVEY` : '+0.43 Ac vs 7.00 Ac — REQUIRES SURVEY'],
          ['Land', 'Proposed Plot Area', `${fin.saleableAreaSqFt.toLocaleString('en-IN')} sq.ft.`, `${fin.saleablePct.toFixed(1)}% (Preliminary — not approved)`],
          ['Land', 'Proposed Road Area', `${fin.roadAreaSqFt.toLocaleString('en-IN')} sq.ft.`, 'Preliminary road geometry'],
          ['Land', 'Open Spaces & Parks', `${fin.openSpaceAreaSqFt.toLocaleString('en-IN')} sq.ft.`, 'Preliminary recreational open space'],
          ['Land', 'Utilities & Common Area', `${fin.utilityCommonAreaSqFt.toLocaleString('en-IN')} sq.ft.`, 'Reconciles exactly to 3,04,920 sq.ft.'],
          ['Inventory', 'Plot Status Counts', `${fin.totalPlots} Total Plots`, `Avail: ${fin.availableCount}, Sold: ${fin.soldCount}, Res: ${fin.reservedCount}, Blk: ${fin.blockedCount}`],
          ['Financials', 'Potential Gross Revenue (Est.)', formatINRFull(fin.potentialGrossRevenue), `Avg ₹${Math.round(fin.avgPricePerSqFt)}/sq.ft. (Hypothetical)`],
          ['Financials', 'Realized Sale Value (Sold)', formatINRFull(fin.realizedSaleValue), 'Agreed value of Sold plots'],
          ['Financials', 'Actual Cash Collected', formatINRFull(fin.actualCashCollected), `Outstanding: ${formatINRFull(fin.outstandingReceivables)}`],
          ['Financials', 'Total Costs (Dev + Land + Fin/Tax)', formatINRFull(fin.totalAllProjectCosts), `Dev+Fin: ${formatINRCompact(fin.totalEstimatedBudget)} | Land Val: ${formatINRCompact(fin.landOpportunityValue)}`],
          ['Financials', 'Estimated Net Project Profit', formatINRFull(fin.estimatedNetProfit), `Estimated ROI: ${fin.estimatedRoiPct.toFixed(1)}%`],
          ['Access', 'Legal Road Access Status', state.metadata.accessVerificationStatus, state.metadata.existingRoadAccess],
        ],
      };

    case 'plot_inventory':
      return {
        title: 'Complete Plot Inventory Report',
        assumptions: commonAssumptions,
        headers: ['Plot', 'Block', 'Type', 'Dim (ft)', 'Area (sf)', 'Facing', 'Rate (₹)', 'Asking (₹)', 'Status', 'Cash Recd (₹)', 'Outstanding (₹)', 'Adjacent Road'],
        rows: buildPlotRows(state.plots),
      };

    case 'available_plots':
      return {
        title: 'Available Plots Report',
        assumptions: commonAssumptions,
        headers: ['Plot', 'Block', 'Type', 'Dim (ft)', 'Area (sf)', 'Facing', 'Rate (₹)', 'Asking (₹)', 'Status', 'Cash Recd (₹)', 'Outstanding (₹)', 'Adjacent Road'],
        rows: buildPlotRows(state.plots.filter((p) => p.status === 'available')),
      };

    case 'sold_plots':
      return {
        title: 'Sold Plots & Payment Status Report',
        assumptions: commonAssumptions,
        headers: ['Plot', 'Block', 'Type', 'Dim (ft)', 'Area (sf)', 'Facing', 'Rate (₹)', 'Agreed/Ask (₹)', 'Status', 'Cash Recd (₹)', 'Outstanding (₹)', 'Adjacent Road'],
        rows: buildPlotRows(state.plots.filter((p) => p.status === 'sold')),
      };

    case 'reserved_plots':
      return {
        title: 'Reserved Plots Report',
        assumptions: commonAssumptions,
        headers: ['Plot', 'Block', 'Type', 'Dim (ft)', 'Area (sf)', 'Facing', 'Rate (₹)', 'Asking (₹)', 'Status', 'Cash Recd (₹)', 'Outstanding (₹)', 'Adjacent Road'],
        rows: buildPlotRows(state.plots.filter((p) => p.status === 'reserved')),
      };

    case 'individual_plot': {
      const target = selectedPlot || state.plots[0];
      const pay = getPlotPaymentSummary(target);
      return {
        title: `Individual Plot Information — ${target.label}`,
        assumptions: `${commonAssumptions} | Survey Ref: ${target.surveyReference}`,
        headers: ['Attribute', 'Value'],
        rows: [
          ['Project', state.metadata.projectName],
          ['Plot ID / Number', `${target.id} / ${target.label}`],
          ['Block / Plot Type', `Block ${target.block} (${target.plotType})`],
          ['Dimensions', `${target.widthFt} ft × ${target.depthFt} ft`],
          ['Area', `${target.areaSqFt.toLocaleString('en-IN')} sq. ft. (${target.areaSqM} sq. m.)`],
          ['Facing & Road Side', `${target.facing} Facing (Road on ${target.roadFacingSide})`],
          ['Adjacent Road Reference', `${target.roadAccessLabel} (${target.roadWidthM}m preliminary)`],
          ['Asking Rate', `${formatINRFull(target.pricePerSqFt)} / sq.ft.`],
          ['Total Asking Price', formatINRFull(pay.askingTotal)],
          ['Plot Status', target.status.toUpperCase()],
          ['Agreed Sale Value', pay.agreedValue > 0 ? formatINRFull(pay.agreedValue) : 'Not recorded'],
          ['Actual Cash Collected', formatINRFull(pay.amountReceived)],
          ['Outstanding Receivable', formatINRFull(pay.outstandingAmount)],
          ['Payment Status', pay.paymentStatus],
          ['Survey Reference', target.surveyReference],
          ['Restrictions', target.restrictions],
          ['Last Updated', target.lastUpdated],
          ['Notes', target.notes],
        ],
      };
    }

    case 'financial_summary':
      return {
        title: 'Financial Summary & Profit Analysis',
        assumptions: `${commonAssumptions} | Land Opportunity Assumption: ₹${state.metadata.landOpportunityValueLakhs} L`,
        headers: ['Indicator', 'Amount (INR)', 'Compact', 'Basis / Notes'],
        rows: [
          ['1. Potential Gross Revenue (Est.)', formatINRFull(fin.potentialGrossRevenue), formatINRCompact(fin.potentialGrossRevenue), 'All non-blocked plots at asking/agreed rates'],
          ['2. Realized Sale Value (Sold Plots)', formatINRFull(fin.realizedSaleValue), formatINRCompact(fin.realizedSaleValue), `${fin.soldCount} sold plots`],
          ['3. Actual Cash Collected', formatINRFull(fin.actualCashCollected), formatINRCompact(fin.actualCashCollected), 'Sum of recorded payment receipts ONLY'],
          ['4. Outstanding Receivables', formatINRFull(fin.outstandingReceivables), formatINRCompact(fin.outstandingReceivables), 'Realized Sale Value minus Cash Collected'],
          ['5. Total Development Cost (Est.)', formatINRFull(fin.totalDevelopmentCost), formatINRCompact(fin.totalDevelopmentCost), 'Survey, legal, approvals, roads, utilities, contingency'],
          ['6. Land Opportunity Value', formatINRFull(fin.landOpportunityValue), formatINRCompact(fin.landOpportunityValue), 'Editable owner land value assumption'],
          ['7. Financing, Taxes & Sales Costs', formatINRFull(fin.financingAndOtherCosts), formatINRCompact(fin.financingAndOtherCosts), 'Interest, taxes, marketing, other'],
          ['8. Estimated Net Project Profit', formatINRFull(fin.estimatedNetProfit), formatINRCompact(fin.estimatedNetProfit), 'Potential Revenue minus Total Costs (Dev+Land+Fin/Tax)'],
          ['9. Estimated Project ROI', `${fin.estimatedRoiPct.toFixed(1)}%`, `${fin.estimatedRoiPct.toFixed(1)}%`, 'Estimated Net Profit / Total Project Costs'],
          ['10. Unsold Inventory Value', formatINRFull(fin.unsoldInventoryValue), formatINRCompact(fin.unsoldInventoryValue), `${fin.availableCount} available + ${fin.reservedCount} reserved`],
          ['11. Official vs KML Boundary Area', kmlAreaSummary, kmlMetrics ? `${kmlMetrics.areaAcres.toFixed(2)} Ac` : `~${REFERENCE_KML_ACRES.toFixed(2)} Ac`, 'REQUIRES ETS/DGPS SURVEY RECONCILIATION'],
        ],
      };

    case 'expense_report':
      return {
        title: 'Project Expense & Budget Report',
        assumptions: commonAssumptions,
        headers: ['Expense Category', 'Group', 'Estimated (₹ Lakhs)', 'Actual Spent (₹ Lakhs)', 'Remaining (₹ Lakhs)', 'Notes'],
        rows: [
          ...state.budget.map((b) => [
            b.name,
            b.group,
            b.estimatedLakhs,
            b.actualSpentLakhs,
            Number(Math.max(0, b.estimatedLakhs - b.actualSpentLakhs).toFixed(2)),
            b.notes,
          ]),
          [
            'TOTAL BUDGET CATEGORIES',
            'All',
            Number((fin.totalEstimatedBudget / 100000).toFixed(2)),
            Number((fin.totalActualSpent / 100000).toFixed(2)),
            Number((fin.remainingBudget / 100000).toFixed(2)),
            `Excludes Land Opportunity Value (₹${state.metadata.landOpportunityValueLakhs}L)`,
          ],
        ],
      };

    case 'infrastructure_report':
      return {
        title: 'Infrastructure Engineering & Cost Report',
        assumptions: commonAssumptions,
        headers: ['Component', 'Category', 'Placement', 'Proposed Dimensions', 'Length / Area', 'Est. Cost (₹L)', 'Verification', 'Notes'],
        rows: state.infrastructure.map((inf) => [
          inf.name,
          inf.category,
          inf.subLayer,
          inf.proposedDimensions,
          inf.lengthOrArea,
          inf.estimatedCostLakhs,
          inf.verificationStatus,
          inf.maintenanceNotes,
        ]),
      };

    case 'access_report':
      return {
        title: 'Location, Boundary Discrepancy & Legal Road Access Report',
        assumptions: `${commonAssumptions} | Primary Site Access: ${state.metadata.accessVerificationStatus}`,
        headers: ['Route Name', 'Route Type', 'Width (m)', 'Length (m)', 'Est. Cost (₹L)', 'Legal Status', 'Required Documentation', 'Notes'],
        rows: [
          ...state.accessScenarios.map((sc) => [
            sc.name,
            sc.routeType,
            sc.corridorWidthM,
            sc.corridorLengthM,
            sc.estimatedCostLakhs,
            sc.legalStatus,
            sc.requiredDocumentation,
            sc.notes,
          ]),
          [
            'Boundary Reconciliation Note',
            'Geospatial Audit',
            0,
            kmlMetrics ? Math.round(kmlMetrics.perimeterM) : 0,
            0,
            state.metadata.siteBoundaryVerified ? 'Verified' : 'Requires Survey',
            'Licensed ETS/DGPS Survey + 7/12 Extract',
            kmlAreaSummary,
          ],
        ],
      };

    case 'development_phase':
      return {
        title: 'Development Phases & Milestone Report',
        assumptions: commonAssumptions,
        headers: ['Phase', 'Planned Start', 'Planned End', 'Actual Start', 'Budget (₹L)', 'Spent (₹L)', 'Completion %', 'Status', 'Documents / Notes'],
        rows: state.phases.map((ph) => [
          ph.name,
          ph.plannedStartDate || '-',
          ph.plannedCompletionDate || '-',
          ph.actualStartDate || '-',
          ph.budgetLakhs,
          ph.expensesLakhs,
          `${ph.completionPct}%`,
          ph.status,
          `${ph.documents} | ${ph.notes}`,
        ]),
      };
  }
}

export function exportTownshipReport(
  kind: ReportKind,
  format: ExportFormat,
  state: TownshipState,
  selectedPlot?: PlotRecord | null,
): void {
  const { title, assumptions, headers, rows } = buildReportRows(kind, state, selectedPlot);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeFileBase = `holoplan_jalgaon_${kind}_${dateStamp}`;

  if (format === 'csv') {
    const escapeCell = (val: string | number) => {
      const s = String(val ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvLines = [
      escapeCell(state.metadata.projectName),
      escapeCell(title),
      escapeCell(`Generated: ${dateStamp} | ${assumptions}`),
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
      [`Assumptions & Verification: ${assumptions}`],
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

  const sanitizePdfText = (val: string | number) =>
    String(val ?? '')
      .replace(/₹/g, 'INR ')
      .replace(/[—–]/g, '-')
      .replace(/→/g, '->')
      .replace(/≥/g, '>=')
      .replace(/≤/g, '<=')
      .replace(/…/g, '...');

  const doc = new jsPDF({
    orientation: headers.length > 5 ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 14;

  doc.setFillColor(10, 20, 48);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(34, 211, 238);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(sanitizePdfText(state.metadata.projectName), 12, 10);

  doc.setTextColor(241, 245, 249);
  doc.setFontSize(10);
  doc.text(sanitizePdfText(title), 12, 16);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(
    sanitizePdfText(`${state.metadata.location}, ${state.metadata.state} | Generated: ${dateStamp}`),
    12,
    21.5,
  );
  doc.text(sanitizePdfText(assumptions).slice(0, 145), 12, 25.5);

  y = 33;
  doc.setTextColor(180, 83, 9);
  doc.setFontSize(7.2);
  const discLines = doc.splitTextToSize(sanitizePdfText(DISCLAIMER), pageWidth - 24);
  doc.text(discLines, 12, y);
  y += discLines.length * 3.8 + 3;

  const colWidth = (pageWidth - 24) / headers.length;
  const maxHeaderChars = Math.max(14, Math.floor(colWidth * 0.65));
  const maxCellChars = Math.max(18, Math.floor(colWidth * 0.72));
  const drawHeader = () => {
    doc.setFillColor(226, 232, 240);
    doc.rect(12, y, pageWidth - 24, 7, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    headers.forEach((h, i) => {
      doc.text(sanitizePdfText(h).slice(0, maxHeaderChars), 13 + i * colWidth, y + 4.8);
    });
    y += 8;
  };

  drawHeader();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.4);

  rows.forEach((row, idx) => {
    if (y > pageHeight - 14) {
      doc.addPage();
      y = 14;
      drawHeader();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.4);
    }
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(12, y - 3.5, pageWidth - 24, 5.8, 'F');
    }
    doc.setTextColor(30, 41, 59);
    row.forEach((cell, i) => {
      const txt = sanitizePdfText(cell).slice(0, maxCellChars);
      doc.text(txt, 13 + i * colWidth, y + 0.5);
    });
    y += 5.8;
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
