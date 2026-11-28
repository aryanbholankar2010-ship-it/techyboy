import { TownshipState } from '../types/township';

export interface FinancialSummary {
  totalLandSqFt: number;
  saleableAreaSqFt: number;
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
  // Strictly separated revenues
  actualCollectedRevenue: number; // ONLY Sold plots
  reservedPipelineRevenue: number; // Reserved plots
  remainingInventoryValue: number; // Available plots
  totalPotentialRevenue: number; // Sold + Reserved + Available (excludes blocked)
  // Budget & expenses in INR
  totalEstimatedBudget: number;
  totalActualSpent: number;
  remainingBudget: number;
  costPerSaleableSqFt: number;
  costPerPlot: number;
  // Profit & ROI
  estimatedNetProfit: number;
  estimatedRoiPct: number;
  realizedNetProfit: number;
  realizedRoiPct: number;
  avgProfitPerPlot: number;
}

export function computeFinancialSummary(state: TownshipState): FinancialSummary {
  const totalLandSqFt = state.metadata.totalAreaSqFt || 304920;

  let saleableAreaSqFt = 0;
  let soldCount = 0;
  let reservedCount = 0;
  let availableCount = 0;
  let blockedCount = 0;

  let soldAreaSqFt = 0;
  let reservedAreaSqFt = 0;
  let availableAreaSqFt = 0;
  let blockedAreaSqFt = 0;

  let actualCollectedRevenue = 0;
  let reservedPipelineRevenue = 0;
  let remainingInventoryValue = 0;
  let weightedPriceSum = 0;

  for (const plot of state.plots) {
    const plotVal = plot.areaSqFt * plot.pricePerSqFt;
    saleableAreaSqFt += plot.areaSqFt;
    weightedPriceSum += plotVal;

    if (plot.status === 'sold') {
      soldCount += 1;
      soldAreaSqFt += plot.areaSqFt;
      actualCollectedRevenue += plotVal;
    } else if (plot.status === 'reserved') {
      reservedCount += 1;
      reservedAreaSqFt += plot.areaSqFt;
      reservedPipelineRevenue += plotVal;
    } else if (plot.status === 'available') {
      availableCount += 1;
      availableAreaSqFt += plot.areaSqFt;
      remainingInventoryValue += plotVal;
    } else {
      blockedCount += 1;
      blockedAreaSqFt += plot.areaSqFt;
    }
  }

  const nonSaleableAreaSqFt = Math.max(0, totalLandSqFt - saleableAreaSqFt);
  const saleablePct = totalLandSqFt > 0 ? (saleableAreaSqFt / totalLandSqFt) * 100 : 0;
  const remainingSaleableAreaSqFt = availableAreaSqFt + reservedAreaSqFt;
  const avgPricePerSqFt = saleableAreaSqFt > 0 ? weightedPriceSum / saleableAreaSqFt : 0;

  // Potential revenue only includes saleable plots (excludes blocked plots)
  const totalPotentialRevenue = actualCollectedRevenue + reservedPipelineRevenue + remainingInventoryValue;

  const totalEstimatedBudget = state.budget.reduce((sum, item) => sum + item.estimatedLakhs * 100000, 0);
  const totalActualSpent = state.budget.reduce((sum, item) => sum + item.actualSpentLakhs * 100000, 0);
  const remainingBudget = Math.max(0, totalEstimatedBudget - totalActualSpent);

  const totalPlots = state.plots.length;
  const costPerSaleableSqFt = saleableAreaSqFt > 0 ? totalEstimatedBudget / saleableAreaSqFt : 0;
  const costPerPlot = totalPlots > 0 ? totalEstimatedBudget / totalPlots : 0;

  const estimatedNetProfit = totalPotentialRevenue - totalEstimatedBudget;
  const estimatedRoiPct =
    totalEstimatedBudget > 0 ? (estimatedNetProfit / totalEstimatedBudget) * 100 : 0;

  const realizedNetProfit = actualCollectedRevenue - totalActualSpent;
  const realizedRoiPct =
    totalActualSpent > 0 ? (realizedNetProfit / totalActualSpent) * 100 : 0;

  const activeSaleablePlotCount = availableCount + reservedCount + soldCount;
  const avgProfitPerPlot =
    activeSaleablePlotCount > 0 ? estimatedNetProfit / activeSaleablePlotCount : 0;

  return {
    totalLandSqFt,
    saleableAreaSqFt,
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
    actualCollectedRevenue,
    reservedPipelineRevenue,
    remainingInventoryValue,
    totalPotentialRevenue,
    totalEstimatedBudget,
    totalActualSpent,
    remainingBudget,
    costPerSaleableSqFt,
    costPerPlot,
    estimatedNetProfit,
    estimatedRoiPct,
    realizedNetProfit,
    realizedRoiPct,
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
