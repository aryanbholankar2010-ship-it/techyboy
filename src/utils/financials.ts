import { PlotRecord, TownshipState } from '../types/township';

export interface PlotPaymentSummary {
  askingTotal: number;
  agreedValue: number;
  amountReceived: number;
  outstandingAmount: number;
  paymentStatus: 'Paid' | 'Partial' | 'Unpaid' | 'Not Applicable';
}

export function getPlotPaymentSummary(plot: PlotRecord): PlotPaymentSummary {
  const askingTotal = Math.round(plot.areaSqFt * plot.pricePerSqFt);
  const agreedValue =
    plot.status === 'sold'
      ? Math.round(plot.agreedSaleValue ?? askingTotal)
      : Math.round(plot.agreedSaleValue ?? 0);
  const amountReceived = Math.round(
    plot.paymentReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
  );

  if (plot.status !== 'sold' && amountReceived === 0) {
    return {
      askingTotal,
      agreedValue: 0,
      amountReceived: 0,
      outstandingAmount: 0,
      paymentStatus: 'Not Applicable',
    };
  }

  const target = agreedValue > 0 ? agreedValue : askingTotal;
  const outstandingAmount = Math.max(0, target - amountReceived);
  const paymentStatus =
    amountReceived <= 0
      ? 'Unpaid'
      : outstandingAmount === 0
        ? 'Paid'
        : 'Partial';

  return {
    askingTotal,
    agreedValue: target,
    amountReceived,
    outstandingAmount,
    paymentStatus,
  };
}

export interface FinancialSummary {
  totalLandSqFt: number;
  totalLandSqM: number;
  saleableAreaSqFt: number;
  roadAreaSqFt: number;
  openSpaceAreaSqFt: number;
  utilityCommonAreaSqFt: number;
  nonSaleableAreaSqFt: number;
  saleablePct: number;
  totalPlots: number;
  availableCount: number;
  soldCount: number;
  reservedCount: number;
  blockedCount: number;
  soldAreaSqFt: number;
  reservedAreaSqFt: number;
  availableAreaSqFt: number;
  blockedAreaSqFt: number;
  remainingSaleableAreaSqFt: number;
  avgPricePerSqFt: number;
  // Strictly separated revenues & receipts
  potentialGrossRevenue: number;
  realizedSaleValue: number; // Agreed sale value of Sold plots ONLY
  actualCashCollected: number; // Sum of actual payment receipts ONLY
  outstandingReceivables: number; // Realized sale value minus cash collected
  reservedPipelineRevenue: number;
  remainingInventoryValue: number;
  unsoldInventoryValue: number;
  // Comprehensive Cost & Land Model
  totalDevelopmentCost: number; // Infrastructure, survey, approvals, roads, etc.
  landOpportunityValue: number; // User-editable land opportunity cost
  financingAndOtherCosts: number; // Financing, interest, taxes, marketing, other
  totalEstimatedBudget: number; // Total of all budget categories (excluding land opportunity)
  totalAllProjectCosts: number; // All budget categories + Land opportunity value
  totalActualSpent: number;
  remainingBudget: number;
  costPerSaleableSqFt: number;
  costPerPlot: number;
  // Profit & ROI (accounting for dev + land + financing + taxes + sales)
  estimatedNetProfit: number;
  estimatedRoiPct: number;
  realizedNetCashPosition: number; // Actual cash collected minus actual spent
  avgProfitPerPlot: number;
}

export function computeFinancialSummary(state: TownshipState): FinancialSummary {
  const totalLandSqFt = state.metadata.totalAreaSqFt || 304920;
  const totalLandSqM = state.metadata.totalAreaSqM || 28328;

  let saleableAreaSqFt = 0;
  let soldCount = 0;
  let reservedCount = 0;
  let availableCount = 0;
  let blockedCount = 0;

  let soldAreaSqFt = 0;
  let reservedAreaSqFt = 0;
  let availableAreaSqFt = 0;
  let blockedAreaSqFt = 0;

  let realizedSaleValue = 0;
  let actualCashCollected = 0;
  let outstandingReceivables = 0;
  let reservedPipelineRevenue = 0;
  let remainingInventoryValue = 0;
  let potentialGrossRevenue = 0;
  let weightedPriceSum = 0;

  for (const plot of state.plots) {
    const plotAsking = Math.round(plot.areaSqFt * plot.pricePerSqFt);
    const pay = getPlotPaymentSummary(plot);
    saleableAreaSqFt += plot.areaSqFt;
    weightedPriceSum += plotAsking;
    actualCashCollected += pay.amountReceived;

    if (plot.status === 'sold') {
      soldCount += 1;
      soldAreaSqFt += plot.areaSqFt;
      realizedSaleValue += pay.agreedValue;
      outstandingReceivables += pay.outstandingAmount;
      potentialGrossRevenue += pay.agreedValue;
    } else if (plot.status === 'reserved') {
      reservedCount += 1;
      reservedAreaSqFt += plot.areaSqFt;
      reservedPipelineRevenue += plotAsking;
      potentialGrossRevenue += plotAsking;
    } else if (plot.status === 'available') {
      availableCount += 1;
      availableAreaSqFt += plot.areaSqFt;
      remainingInventoryValue += plotAsking;
      potentialGrossRevenue += plotAsking;
    } else {
      blockedCount += 1;
      blockedAreaSqFt += plot.areaSqFt;
    }
  }

  // Reconciled Land Area Breakdown (Total = Plot Area + Roads + Open Spaces + Utilities/Buffer)
  const nonSaleableAreaSqFt = Math.max(0, totalLandSqFt - saleableAreaSqFt);
  const roadAreaSqFt = Math.min(nonSaleableAreaSqFt, 50950);
  const remainingAfterRoads = Math.max(0, nonSaleableAreaSqFt - roadAreaSqFt);
  const openSpaceAreaSqFt = Math.min(remainingAfterRoads, 22400);
  const utilityCommonAreaSqFt = Math.max(0, nonSaleableAreaSqFt - roadAreaSqFt - openSpaceAreaSqFt);

  const saleablePct = totalLandSqFt > 0 ? (saleableAreaSqFt / totalLandSqFt) * 100 : 0;
  const remainingSaleableAreaSqFt = availableAreaSqFt + reservedAreaSqFt;
  const avgPricePerSqFt = saleableAreaSqFt > 0 ? weightedPriceSum / saleableAreaSqFt : 0;
  const unsoldInventoryValue = remainingInventoryValue + reservedPipelineRevenue;

  let totalDevelopmentCost = 0;
  let financingAndOtherCosts = 0;
  let totalActualSpent = 0;

  for (const b of state.budget) {
    const estInr = b.estimatedLakhs * 100000;
    const spentInr = b.actualSpentLakhs * 100000;
    totalActualSpent += spentInr;
    if (b.group === 'financing_tax' || b.group === 'other') {
      financingAndOtherCosts += estInr;
    } else {
      totalDevelopmentCost += estInr;
    }
  }

  const totalEstimatedBudget = totalDevelopmentCost + financingAndOtherCosts;
  const landOpportunityValue = (state.metadata.landOpportunityValueLakhs || 0) * 100000;
  const totalAllProjectCosts = totalEstimatedBudget + landOpportunityValue;
  const remainingBudget = Math.max(0, totalEstimatedBudget - totalActualSpent);

  const totalPlots = state.plots.length;
  const costPerSaleableSqFt = saleableAreaSqFt > 0 ? totalEstimatedBudget / saleableAreaSqFt : 0;
  const costPerPlot = totalPlots > 0 ? totalEstimatedBudget / totalPlots : 0;

  const estimatedNetProfit = potentialGrossRevenue - totalAllProjectCosts;
  const estimatedRoiPct =
    totalAllProjectCosts > 0 ? (estimatedNetProfit / totalAllProjectCosts) * 100 : 0;

  const realizedNetCashPosition = actualCashCollected - totalActualSpent;

  const activeSaleablePlotCount = availableCount + reservedCount + soldCount;
  const avgProfitPerPlot =
    activeSaleablePlotCount > 0 ? estimatedNetProfit / activeSaleablePlotCount : 0;

  return {
    totalLandSqFt,
    totalLandSqM,
    saleableAreaSqFt,
    roadAreaSqFt,
    openSpaceAreaSqFt,
    utilityCommonAreaSqFt,
    nonSaleableAreaSqFt,
    saleablePct,
    totalPlots,
    availableCount,
    soldCount,
    reservedCount,
    blockedCount,
    soldAreaSqFt,
    reservedAreaSqFt,
    availableAreaSqFt,
    blockedAreaSqFt,
    remainingSaleableAreaSqFt,
    avgPricePerSqFt,
    potentialGrossRevenue,
    realizedSaleValue,
    actualCashCollected,
    outstandingReceivables,
    reservedPipelineRevenue,
    remainingInventoryValue,
    unsoldInventoryValue,
    totalDevelopmentCost,
    landOpportunityValue,
    financingAndOtherCosts,
    totalEstimatedBudget,
    totalAllProjectCosts,
    totalActualSpent,
    remainingBudget,
    costPerSaleableSqFt,
    costPerPlot,
    estimatedNetProfit,
    estimatedRoiPct,
    realizedNetCashPosition,
    avgProfitPerPlot,
  };
}

export function formatINRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(2)} L`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function formatINRFull(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}₹${Math.round(Math.abs(amount)).toLocaleString('en-IN')}`;
}
