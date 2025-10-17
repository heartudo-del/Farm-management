"use client";

import { useState } from "react";
import { useBudgets } from "@/contexts/BudgetContext";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Download, RefreshCw } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface FinancialData {
  incomeStatement: {
    totalSales: number;
    totalInternalConsumption: number;
    totalStockAdjustment: number;
    totalVariableCosts: number;
    totalFixedCosts: number;
    netFarmIncome: number;
    interestExpense: number;
    farmProfit: number;
    incomeTax: number;
    privateExpenses: number;
    privateProductConsumed: number;
    growthInNetWorth: number;
  };
  balanceSheet: {
    fixedAssets: number;
    mediumTermAssets: number;
    currentAssets: number;
    totalAssets: number;
    longTermLiabilities: number;
    mediumTermLiabilities: number;
    currentLiabilities: number;
    totalLiabilities: number;
    netWorth: number;
    openingNetWorth: number;
    closingNetWorth: number;
  };
}

interface CropGrossProduction {
  items?: Array<{
    pricePerUnit?: number;
    quantityPerHa?: number;
    name?: string;
  }>;
}

interface LivestockGrossProduction {
  items?: Array<{
    unitValue?: number;
    quantity?: number;
    name?: string;
  }>;
}

interface CostItem {
  unitCost?: number;
  quantity?: number;
  name?: string;
}

interface EnterpriseBudget {
  type: string;
  data?: {
    areaHa?: number;
    grossProduction?: CropGrossProduction | LivestockGrossProduction | any;
    costs?: {
      [key: string]: CostItem[];
    };
  };
}

export default function FinancialStatements() {
  const { enterpriseBudgets, loans, setEnterpriseBudgets } = useBudgets();
  const [activeTab, setActiveTab] = useState<"income" | "balance" | "ratios">("income");
  const [lastRefresh, setLastRefresh] = useState(Date.now());

  // Refresh function to force recalculation
  const handleRefresh = () => {
    setLastRefresh(Date.now());
    // Force enterprise budgets to recalculate their values
    enterpriseBudgets.forEach((budget) => {
      if (budget.type === "livestock" && budget.data) {
        // Trigger a re-save to update calculated values
        const updated = enterpriseBudgets.map((b) => {
          if (b.id === budget.id) {
            // Recalculate totals for this budget
            const openingArr = Array.isArray(b.data.openingStock) ? b.data.openingStock : [b.data.openingStock];
            const purchasesArr = Array.isArray(b.data.purchases) ? b.data.purchases : [b.data.purchases];
            const closingArr = Array.isArray(b.data.closingStock) ? b.data.closingStock : [b.data.closingStock];
            const grossProdArr = Array.isArray(b.data.grossProduction) ? b.data.grossProduction : [b.data.grossProduction];
            const productIncomeArr = Array.isArray(b.data.productIncome) ? b.data.productIncome : [b.data.productIncome];
            
            const totalOpeningStock = openingArr.reduce((sum: any, item: any) => sum + (Number(item.total) || 0), 0);
            const totalPurchases = purchasesArr.reduce((sum: any, item: any) => sum + (Number(item.total) || 0), 0);
            const totalClosingStock = closingArr.reduce((sum: any, item: any) => sum + (Number(item.total) || 0), 0);
            const totalGrossProduction = grossProdArr.reduce((sum: any, item: any) => sum + (Number(item.value) || 0), 0);
            const totalProductIncome = productIncomeArr.reduce((sum: any, item: any) => 
              sum + (Number(item.value) || ((item.weightKg || 0) * (item.pricePerKg || 0) * (item.number || 0))), 0
            );
            const totalCapitalIncome = b.data.capitalIncome 
              ? Object.values(b.data.capitalIncome).reduce((sum: number, val: any) => sum + (Number(val.total || val.value || val) || 0), 0) 
              : 0;
            const totalCosts = b.data.costs 
              ? Object.values(b.data.costs).reduce((sum: number, val: any) => {
                  if (typeof val === 'object' && val !== null) {
                    if (Array.isArray(val)) {
                      return sum + val.reduce((subSum: number, item: any) => subSum + (Number(item.total || item.value || (item.pricePerUnit || item.unitValue || item.price) * (item.quantity || 1)) || 0), 0);
                    }
                    return sum + Object.values(val).reduce((subSum: number, subVal: any) => 
                      subSum + (Number(subVal.total || subVal.value || (subVal.pricePerUnit || subVal.unitValue || subVal.price) * (subVal.quantity || 1)) || 0), 0
                    );
                  }
                  return sum + (Number(val.total || val.value || (val.pricePerUnit || val.unitValue || val.price) * (val.quantity || 1)) || 0);
                }, 0)
              : 0;
            const totalIncomeTax = Number(b.data.incomeTax) || 0;
            const totalLSU = closingArr.reduce((sum: any, item: any) => sum + (Number(item.lsu) || 0), 0);
            
            // Calculate total GPV including product income
            const totalGPV = totalGrossProduction + totalProductIncome + totalCapitalIncome;
            
            return {
              ...b,
              data: {
                ...b.data,
                calculated: {
                  totalGrossProductionValue: totalGPV,
                  totalAllocatedCosts: totalCosts + totalIncomeTax,
                  totalOpeningStock,
                  totalPurchases,
                  totalClosingStock,
                  totalGrossProduction: totalGrossProduction + totalProductIncome,
                  totalCapitalIncome,
                  totalCosts,
                  totalIncomeTax,
                  totalLSU,
                  grossMargin: totalGPV - (totalCosts + totalIncomeTax),
                  stockAdjustment: totalClosingStock - totalOpeningStock - totalPurchases,
                }
              }
            };
          }
          return b;
        });
        setEnterpriseBudgets(updated);
      }
    });
  };

  const calculateFinancialData = (): FinancialData => {
    let totalSales = 0;
    let totalInternalConsumption = 0;
    let totalStockAdjustment = 0;
    let totalVariableCosts = 0;
    let totalFixedCosts = 0;

    enterpriseBudgets.forEach((ent: EnterpriseBudget) => {
      // PRIORITY: Read from calculated values if available (from saved enterprise budgets)
      if (ent.data?.calculated) {
        totalSales += ent.data.calculated.totalGrossProductionValue || 0;
        totalVariableCosts += ent.data.calculated.totalAllocatedCosts || 0;
        totalStockAdjustment += ent.data.calculated.stockAdjustment || 0;
        return; // Skip old calculation logic if calculated values exist
      }

      // FALLBACK: Use old calculation logic for backward compatibility
      if (ent.type === "crop" || ent.type === "fodder") {
        const areaHa = ent.data?.areaHa || 1;

        // Enhanced safety check for crop gross production
        const grossProduction = ent.data?.grossProduction;
        if (grossProduction && typeof grossProduction === 'object') {
          const items = Array.isArray(grossProduction) 
            ? grossProduction 
            : grossProduction.items || [];
          
          items.forEach((item: any) => {
            const value = (item.pricePerUnit || 0) * (item.quantityPerHa || 0) * areaHa;
            totalSales += value;
          });
        }

        // Enhanced cost calculation with better error handling
        if (ent.data?.costs) {
          Object.values(ent.data.costs).forEach((category: any) => {
            if (Array.isArray(category)) {
              category.forEach((cost) => {
                const costValue = (cost.unitCost || 0) * (cost.quantity || 0);
                totalVariableCosts += costValue;
              });
            }
          });
        }
      }

      if (ent.type === "livestock") {
        // FIXED: Enhanced safety check for livestock gross production
        const grossProduction = ent.data?.grossProduction;
        if (grossProduction && typeof grossProduction === 'object') {
          // Check if it's an array directly or has items property
          let items: any[] = [];
          if (Array.isArray(grossProduction)) {
            items = grossProduction;
          } else if (Array.isArray(grossProduction.items)) {
            items = grossProduction.items;
          }
          
          items.forEach((item: any) => {
            const value = (item.unitValue || item.value || 0) * (item.quantity || item.number || 0);
            totalSales += value;
          });
        }

        // Enhanced cost calculation for livestock
        if (ent.data?.costs) {
          Object.values(ent.data.costs).forEach((category: any) => {
            if (Array.isArray(category)) {
              category.forEach((cost) => {
                const costValue = (cost.unitCost || 0) * (cost.quantity || 0);
                totalVariableCosts += costValue;
              });
            } else if (typeof category === 'object' && category !== null) {
              // Handle nested cost objects (new categorized structure)
              Object.values(category).forEach((cost: any) => {
                const costValue = (cost.total || cost.value || ((cost.pricePerUnit || cost.unitValue || cost.price || 0) * (cost.quantity || 1))) || 0;
                totalVariableCosts += costValue;
              });
            }
          });
        }
      }
    });

    const netFarmIncome = totalSales + totalInternalConsumption + totalStockAdjustment - totalVariableCosts - totalFixedCosts;
    
    // Calculate interest expense from loans
    const interestExpense = (loans || []).reduce((sum: number, loan: any) => {
      return sum + (loan.amount * (loan.interestRate / 100));
    }, 0);
    
    const farmProfit = netFarmIncome - interestExpense;
    const incomeTax = farmProfit * 0.27;
    const privateExpenses = 60000;
    const privateProductConsumed = 47430;
    const growthInNetWorth = farmProfit - incomeTax - privateExpenses - privateProductConsumed;

    const fixedAssets = 32686200;
    const mediumTermAssets = 15154925.7;
    const currentAssets = 58126110.53;
    const totalAssets = fixedAssets + mediumTermAssets + currentAssets;

    // Calculate liabilities from loans
    const longTermLiabilities = (loans || []).reduce((sum: number, loan: any) => 
      loan.type === "long" ? sum + loan.amount : sum, 0
    ) || 1638756.4; // fallback to default if no loans
    
    const mediumTermLiabilities = (loans || []).reduce((sum: number, loan: any) => 
      loan.type === "medium" ? sum + loan.amount : sum, 0
    ) || 719145.96; // fallback to default if no loans
    
    const shortTermLoans = (loans || []).reduce((sum: number, loan: any) => 
      loan.type === "short" ? sum + loan.amount : sum, 0
    );
    
    // Current liabilities includes short-term loans, overdraft, and income tax
    const currentLiabilities = shortTermLoans + 467500 + incomeTax; // 467500 is overdraft
    const totalLiabilities = longTermLiabilities + mediumTermLiabilities + currentLiabilities;

    const openingNetWorth = 96588829.08;
    const closingNetWorth = openingNetWorth + growthInNetWorth;
    const netWorth = totalAssets - totalLiabilities;

    return {
      incomeStatement: {
        totalSales,
        totalInternalConsumption,
        totalStockAdjustment: 0,
        totalVariableCosts,
        totalFixedCosts,
        netFarmIncome,
        interestExpense,
        farmProfit,
        incomeTax,
        privateExpenses,
        privateProductConsumed,
        growthInNetWorth,
      },
      balanceSheet: {
        fixedAssets,
        mediumTermAssets,
        currentAssets,
        totalAssets,
        longTermLiabilities,
        mediumTermLiabilities,
        currentLiabilities,
        totalLiabilities,
        netWorth,
        openingNetWorth,
        closingNetWorth,
      },
    };
  };

  const calculateRatios = () => {
    const data = calculateFinancialData();
    const avgOwnCapital = (data.balanceSheet.openingNetWorth + data.balanceSheet.closingNetWorth) / 2;
    const workingCapital = data.balanceSheet.currentAssets - data.balanceSheet.currentLiabilities;

    const safeDiv = (a: number, b: number, defaultVal: number = 0) => (b === 0 ? defaultVal : a / b);

    return {
      liquidity: {
        currentRatio: safeDiv(data.balanceSheet.currentAssets, data.balanceSheet.currentLiabilities),
        workingCapital: workingCapital,
      },
      solvency: {
        debtAssetRatio: safeDiv(data.balanceSheet.totalLiabilities, data.balanceSheet.totalAssets) * 100,
        equityAssetRatio: safeDiv(data.balanceSheet.netWorth, data.balanceSheet.totalAssets) * 100,
        debtEquityRatio: safeDiv(data.balanceSheet.totalLiabilities, data.balanceSheet.netWorth) * 100,
      },
      profitability: {
        netIncome: data.incomeStatement.netFarmIncome,
        roa: safeDiv(data.incomeStatement.netFarmIncome, data.balanceSheet.totalAssets) * 100,
        roe: safeDiv(data.incomeStatement.netFarmIncome, avgOwnCapital) * 100,
        operatingProfitMargin: safeDiv(data.incomeStatement.netFarmIncome, data.incomeStatement.totalSales) * 100,
      },
      repaymentCapacity: {
        termDebtRatio: safeDiv(data.incomeStatement.netFarmIncome, data.balanceSheet.longTermLiabilities + data.balanceSheet.mediumTermLiabilities) * 100,
        capitalReplacementRatio: 0,
      },
      financialEfficiency: {
        assetTurnoverRatio: safeDiv(data.incomeStatement.totalSales, data.balanceSheet.totalAssets) * 100,
        operatingExpenseRatio: safeDiv(data.incomeStatement.totalVariableCosts + data.incomeStatement.totalFixedCosts, data.incomeStatement.totalSales) * 100,
        depreciationExpenseRatio: 0,
        interestExpenseRatio: safeDiv(data.incomeStatement.interestExpense, data.incomeStatement.totalSales) * 100,
        netIncomeRatio: safeDiv(data.incomeStatement.netFarmIncome, data.incomeStatement.totalSales) * 100,
      },
    };
  };

  const getRatioStatus = (value: number, strong: number, weak: number, reverse = false): string => {
    if (reverse) {
      if (value <= strong) return "strong";
      if (value <= weak) return "stable";
      return "weak";
    }
    if (value >= strong) return "strong";
    if (value >= weak) return "stable";
    return "weak";
  };

  const formatCurrency = (val: number) => `R ${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const formatPercent = (val: number) => `${val.toFixed(2)}%`;
  const formatNumber = (val: number) => val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const exportToPDF = () => {
    const data = calculateFinancialData();
    const ratios = calculateRatios();
    
    const pdf = new jsPDF("p", "mm", "a4");
    const pageWidth = pdf.internal.pageSize.getWidth();
    const margin = 15;

    // Page 1: Income Statement
    pdf.setFontSize(18);
    pdf.text("INCOME STATEMENT", pageWidth / 2, 20, { align: "center" });

    autoTable(pdf, {
      startY: 30,
      head: [["Gross Production Value", "Amount"]],
      body: [
        ["Sales", ""],
        ["  Cash Crop", formatCurrency(data.incomeStatement.totalSales)],
        ["  Total Sales", formatCurrency(data.incomeStatement.totalSales)],
        ["", ""],
        ["Internal Consumption", ""],
        ["  Crop - Livestock", formatCurrency(data.incomeStatement.totalInternalConsumption)],
        ["  Total Internal Consumption", formatCurrency(data.incomeStatement.totalInternalConsumption)],
        ["", ""],
        ["Stock Adjustment", formatCurrency(data.incomeStatement.totalStockAdjustment)],
        ["", ""],
        ["Variables and Fixed Cost", ""],
        ["  Variable Costs", formatCurrency(data.incomeStatement.totalVariableCosts)],
        ["  Fixed Farming Cost", formatCurrency(data.incomeStatement.totalFixedCosts)],
        ["  Total Variable and Fixed Cost", formatCurrency(data.incomeStatement.totalVariableCosts + data.incomeStatement.totalFixedCosts)],
        ["", ""],
        [{ content: "Net Farm Income", styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }, { content: formatCurrency(data.incomeStatement.netFarmIncome), styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }],
        ["", ""],
        ["Less:", ""],
        ["  Interest (from Loans)", formatCurrency(data.incomeStatement.interestExpense)],
        [{ content: "Farm Profit", styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }, { content: formatCurrency(data.incomeStatement.farmProfit), styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }],
        ["  Income Tax Provision", formatCurrency(data.incomeStatement.incomeTax)],
        ["  Private and Household Expenses", formatCurrency(data.incomeStatement.privateExpenses)],
        ["  Private Farm Product Consumed", formatCurrency(data.incomeStatement.privateProductConsumed)],
        [{ content: "Growth in Net Worth", styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }, { content: formatCurrency(data.incomeStatement.growthInNetWorth), styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }],
      ],
      theme: "grid",
      headStyles: { fillColor: [34, 197, 94], textColor: [255, 255, 255] },
    });

    // Page 2: Balance Sheet
    pdf.addPage();
    pdf.setFontSize(18);
    pdf.text("BALANCE SHEET", pageWidth / 2, 20, { align: "center" });

    autoTable(pdf, {
      startY: 30,
      head: [["Assets", "Opening", "Closing"]],
      body: [
        [{ content: "Fixed Assets", styles: { fontStyle: "bold" } }, "", ""],
        ["  Land", formatCurrency(30491200), formatCurrency(30491200)],
        ["  Other Non-Farming Property", formatCurrency(2195000), formatCurrency(2195000)],
        ["  Total Fixed Assets", formatCurrency(data.balanceSheet.fixedAssets), formatCurrency(data.balanceSheet.fixedAssets)],
        ["", "", ""],
        [{ content: "Medium Term Assets", styles: { fontStyle: "bold" } }, "", ""],
        ["  Vehicle, Machinery & Equipment", formatCurrency(3697604.9), formatCurrency(3511727.65)],
        ["  Breeding Stock", formatCurrency(11643198.05), formatCurrency(11643198.05)],
        ["  Total Medium Term Assets", formatCurrency(15340802.95), formatCurrency(data.balanceSheet.mediumTermAssets)],
        ["", "", ""],
        [{ content: "Current Assets", styles: { fontStyle: "bold" } }, "", ""],
        ["  Cash on Hand", formatCurrency(21658158.59), formatCurrency(21658158.59)],
        ["  Bank Cheque Account", formatCurrency(12780589.98), formatCurrency(12780589.98)],
        ["  Stock on Hand", formatCurrency(3609534.94), formatCurrency(3609534.94)],
        ["  Marketable Livestock", formatCurrency(14537278.05), formatCurrency(14537278.05)],
        ["  Inputs", formatCurrency(5540548.97), formatCurrency(5540548.97)],
        ["  Total Current Assets", formatCurrency(data.balanceSheet.currentAssets), formatCurrency(data.balanceSheet.currentAssets)],
        ["", "", ""],
        [{ content: "TOTAL ASSETS", styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }, { content: formatCurrency(106153113.49), styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }, { content: formatCurrency(data.balanceSheet.totalAssets), styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }],
      ],
      theme: "grid",
      headStyles: { fillColor: [34, 197, 94], textColor: [255, 255, 255] },
    });

    autoTable(pdf, {
      startY: (pdf as any).lastAutoTable.finalY + 10,
      head: [["Liabilities", "Opening", "Closing"]],
      body: [
        [{ content: "Long Term Liabilities", styles: { fontStyle: "bold" } }, "", ""],
        ["  Long Term Loan", formatCurrency(2000000), formatCurrency(data.balanceSheet.longTermLiabilities)],
        ["", "", ""],
        [{ content: "Medium Term Liabilities", styles: { fontStyle: "bold" } }, "", ""],
        ["  Medium Term Loan", formatCurrency(1000000), formatCurrency(data.balanceSheet.mediumTermLiabilities)],
        ["", "", ""],
        [{ content: "Current Liabilities", styles: { fontStyle: "bold" } }, "", ""],
        ["  Overdraft", formatCurrency(500000), formatCurrency(467500)],
        ["  Income Tax", formatCurrency(6064284.41), formatCurrency(data.incomeStatement.incomeTax)],
        ["  Total Current Liabilities", formatCurrency(6564284.41), formatCurrency(data.balanceSheet.currentLiabilities)],
        ["", "", ""],
        [{ content: "TOTAL LIABILITIES", styles: { fontStyle: "bold", fillColor: [239, 68, 68] } }, { content: formatCurrency(9564284.41), styles: { fontStyle: "bold", fillColor: [239, 68, 68] } }, { content: formatCurrency(data.balanceSheet.totalLiabilities), styles: { fontStyle: "bold", fillColor: [239, 68, 68] } }],
        ["", "", ""],
        [{ content: "NET WORTH", styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }, { content: formatCurrency(data.balanceSheet.openingNetWorth), styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }, { content: formatCurrency(data.balanceSheet.netWorth), styles: { fontStyle: "bold", fillColor: [34, 197, 94] } }],
      ],
      theme: "grid",
      headStyles: { fillColor: [34, 197, 94], textColor: [255, 255, 255] },
    });

    // Page 3: Financial Ratios
    pdf.addPage();
    pdf.setFontSize(18);
    pdf.text("FINANCIAL RATIOS", pageWidth / 2, 20, { align: "center" });

    pdf.setFontSize(10);
    pdf.text("Below is a list of financial ratios with relative strength measures (Strong, Stable, Weak)", margin, 30);

    autoTable(pdf, {
      startY: 35,
      head: [["Category / Ratio", "Value", "Strong", "Stable", "Weak"]],
      body: [
        [{ content: "LIQUIDITY", styles: { fontStyle: "bold", fillColor: [229, 231, 235] } }, "", "", "", ""],
        ["Current Ratio", formatNumber(ratios.liquidity.currentRatio), "\u2265 2.0", "1.0 - 2.0", "< 1.0"],
        ["Working Capital", formatCurrency(ratios.liquidity.workingCapital), "Positive", "-", "Negative"],
        ["", "", "", "", ""],
        [{ content: "SOLVENCY", styles: { fontStyle: "bold", fillColor: [229, 231, 235] } }, "", "", "", ""],
        ["Debt/Asset Ratio", formatPercent(ratios.solvency.debtAssetRatio), "< 30%", "30% - 60%", "> 60%"],
        ["Equity/Asset Ratio", formatPercent(ratios.solvency.equityAssetRatio), "> 70%", "40% - 70%", "< 40%"],
        ["Debt/Equity Ratio", formatPercent(ratios.solvency.debtEquityRatio), "< 43%", "43% - 150%", "> 150%"],
        ["", "", "", "", ""],
        [{ content: "PROFITABILITY", styles: { fontStyle: "bold", fillColor: [229, 231, 235] } }, "", "", "", ""],
        ["Net Income", formatCurrency(ratios.profitability.netIncome), "Positive", "-", "Negative"],
        ["Rate of Return on Assets (ROA)", formatPercent(ratios.profitability.roa), "> 5%", "1% - 5%", "< 1%"],
        ["Rate of Return on Equity (ROE)", formatPercent(ratios.profitability.roe), "> 10%", "5% - 10%", "< 5%"],
        ["Operating Profit Margin", formatPercent(ratios.profitability.operatingProfitMargin), "> 35%", "20% - 35%", "< 20%"],
        ["", "", "", "", ""],
        [{ content: "REPAYMENT CAPACITY", styles: { fontStyle: "bold", fillColor: [229, 231, 235] } }, "", "", "", ""],
        ["Term Debt Ratio", formatPercent(ratios.repaymentCapacity.termDebtRatio), "> 135%", "110% - 135%", "< 110%"],
        ["Capital Replacement Ratio", "N/A", "> 100%", "-", "< 100%"],
        ["", "", "", "", ""],
        [{ content: "FINANCIAL EFFICIENCY", styles: { fontStyle: "bold", fillColor: [229, 231, 235] } }, "", "", "", ""],
        ["Asset Turnover Ratio", formatPercent(ratios.financialEfficiency.assetTurnoverRatio), "> 40%", "20% - 40%", "< 20%"],
        ["Operating Expense Ratio", formatPercent(ratios.financialEfficiency.operatingExpenseRatio), "< 60%", "60% - 80%", "> 80%"],
        ["Depreciation Expense Ratio", "N/A", "< 10%", "10% - 20%", "> 20%"],
        ["Interest Expense Ratio", formatPercent(ratios.financialEfficiency.interestExpenseRatio), "< 10%", "10% - 20%", "> 20%"],
        ["Net Income Ratio", formatPercent(ratios.financialEfficiency.netIncomeRatio), "> 20%", "10% - 20%", "< 10%"],
      ],
      theme: "grid",
      headStyles: { fillColor: [34, 197, 94], textColor: [255, 255, 255] },
    });

    pdf.save("Financial_Statements.pdf");
  };

  const data = calculateFinancialData();
  const ratios = calculateRatios();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
          </Link>
          <h1 className="text-xl font-bold">Financial Statements</h1>
          <div className="flex gap-2">
            <Button onClick={handleRefresh} variant="outline">
              <RefreshCw className="w-4 h-4 mr-2" /> Refresh Data
            </Button>
            <Button onClick={exportToPDF}>
              <Download className="w-4 h-4 mr-2" /> Export PDF
            </Button>
          </div>
        </div>
      </header>

      {/* Tab Navigation */}
      <div className="container mx-auto px-6 py-4">
        <div className="flex space-x-1 bg-muted rounded-lg p-1">
          <Button
            variant={activeTab === "income" ? "default" : "ghost"}
            className="flex-1"
            onClick={() => setActiveTab("income")}
          >
            Income Statement
          </Button>
          <Button
            variant={activeTab === "balance" ? "default" : "ghost"}
            className="flex-1"
            onClick={() => setActiveTab("balance")}
          >
            Balance Sheet
          </Button>
          <Button
            variant={activeTab === "ratios" ? "default" : "ghost"}
            className="flex-1"
            onClick={() => setActiveTab("ratios")}
          >
            Financial Ratios
          </Button>
        </div>
      </div>

      <main className="container mx-auto px-6 pb-6">
        {/* Income Statement Tab */}
        {activeTab === "income" && (
          <Card>
            <CardHeader>
              <CardTitle>Income Statement</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-semibold" colSpan={2}>Gross Production Value</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="pl-8">Total Sales</TableCell>
                    <TableCell className="text-right">{formatCurrency(data.incomeStatement.totalSales)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="pl-8">Internal Consumption</TableCell>
                    <TableCell className="text-right">{formatCurrency(data.incomeStatement.totalInternalConsumption)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="pl-8">Stock Adjustment</TableCell>
                    <TableCell className="text-right">{formatCurrency(data.incomeStatement.totalStockAdjustment)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-semibold" colSpan={2}>Costs</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="pl-8">Variable Costs</TableCell>
                    <TableCell className="text-right">{formatCurrency(data.incomeStatement.totalVariableCosts)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="pl-8">Fixed Costs</TableCell>
                    <TableCell className="text-right">{formatCurrency(data.incomeStatement.totalFixedCosts)}</TableCell>
                  </TableRow>
                  <TableRow className="bg-green-50">
                    <TableCell className="font-bold">Net Farm Income</TableCell>
                    <TableCell className="text-right font-bold">{formatCurrency(data.incomeStatement.netFarmIncome)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="pl-8">Less: Interest</TableCell>
                    <TableCell className="text-right">{formatCurrency(data.incomeStatement.interestExpense)}</TableCell>
                  </TableRow>
                  <TableRow className="bg-green-50">
                    <TableCell className="font-bold">Farm Profit</TableCell>
                    <TableCell className="text-right font-bold">{formatCurrency(data.incomeStatement.farmProfit)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="pl-8">Income Tax</TableCell>
                    <TableCell className="text-right">{formatCurrency(data.incomeStatement.incomeTax)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="pl-8">Private Expenses</TableCell>
                    <TableCell className="text-right">{formatCurrency(data.incomeStatement.privateExpenses)}</TableCell>
                  </TableRow>
                  <TableRow className="bg-green-50">
                    <TableCell className="font-bold">Growth in Net Worth</TableCell>
                    <TableCell className="text-right font-bold">{formatCurrency(data.incomeStatement.growthInNetWorth)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Balance Sheet Tab */}
        {activeTab === "balance" && (
          <Card>
            <CardHeader>
              <CardTitle>Balance Sheet</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h3 className="font-semibold mb-2">Assets</h3>
                  <Table>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-semibold">Fixed Assets</TableCell>
                        <TableCell className="text-right">{formatCurrency(data.balanceSheet.fixedAssets)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold">Medium Term Assets</TableCell>
                        <TableCell className="text-right">{formatCurrency(data.balanceSheet.mediumTermAssets)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold">Current Assets</TableCell>
                        <TableCell className="text-right">{formatCurrency(data.balanceSheet.currentAssets)}</TableCell>
                      </TableRow>
                      <TableRow className="bg-green-50">
                        <TableCell className="font-bold">Total Assets</TableCell>
                        <TableCell className="text-right font-bold">{formatCurrency(data.balanceSheet.totalAssets)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
                <div>
                  <h3 className="font-semibold mb-2">Liabilities & Equity</h3>
                  <Table>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-semibold">Long Term Liabilities</TableCell>
                        <TableCell className="text-right">{formatCurrency(data.balanceSheet.longTermLiabilities)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold">Medium Term Liabilities</TableCell>
                        <TableCell className="text-right">{formatCurrency(data.balanceSheet.mediumTermLiabilities)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold">Current Liabilities</TableCell>
                        <TableCell className="text-right">{formatCurrency(data.balanceSheet.currentLiabilities)}</TableCell>
                      </TableRow>
                      <TableRow className="bg-red-50">
                        <TableCell className="font-bold">Total Liabilities</TableCell>
                        <TableCell className="text-right font-bold">{formatCurrency(data.balanceSheet.totalLiabilities)}</TableCell>
                      </TableRow>
                      <TableRow className="bg-green-50">
                        <TableCell className="font-bold">Net Worth</TableCell>
                        <TableCell className="text-right font-bold">{formatCurrency(data.balanceSheet.netWorth)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Financial Ratios Tab */}
        {activeTab === "ratios" && (
          <Card>
            <CardHeader>
              <CardTitle>Financial Ratios</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold mb-2 text-lg">Liquidity</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ratio</TableHead>
                        <TableHead className="text-right">Value</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell>Current Ratio</TableCell>
                        <TableCell className="text-right">{formatNumber(ratios.liquidity.currentRatio)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.liquidity.currentRatio, 2.0, 1.0) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.liquidity.currentRatio, 2.0, 1.0) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.liquidity.currentRatio, 2.0, 1.0) === 'strong' ? 'Strong' : getRatioStatus(ratios.liquidity.currentRatio, 2.0, 1.0) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Working Capital</TableCell>
                        <TableCell className="text-right">{formatCurrency(ratios.liquidity.workingCapital)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${ratios.liquidity.workingCapital > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                            {ratios.liquidity.workingCapital > 0 ? 'Strong' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                <div>
                  <h3 className="font-semibold mb-2 text-lg">Solvency</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ratio</TableHead>
                        <TableHead className="text-right">Value</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell>Debt/Asset Ratio</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.solvency.debtAssetRatio)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.solvency.debtAssetRatio, 30, 60, true) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.solvency.debtAssetRatio, 30, 60, true) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.solvency.debtAssetRatio, 30, 60, true) === 'strong' ? 'Strong' : getRatioStatus(ratios.solvency.debtAssetRatio, 30, 60, true) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Equity/Asset Ratio</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.solvency.equityAssetRatio)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.solvency.equityAssetRatio, 70, 40) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.solvency.equityAssetRatio, 70, 40) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.solvency.equityAssetRatio, 70, 40) === 'strong' ? 'Strong' : getRatioStatus(ratios.solvency.equityAssetRatio, 70, 40) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Debt/Equity Ratio</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.solvency.debtEquityRatio)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.solvency.debtEquityRatio, 43, 150, true) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.solvency.debtEquityRatio, 43, 150, true) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.solvency.debtEquityRatio, 43, 150, true) === 'strong' ? 'Strong' : getRatioStatus(ratios.solvency.debtEquityRatio, 43, 150, true) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                <div>
                  <h3 className="font-semibold mb-2 text-lg">Profitability</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ratio</TableHead>
                        <TableHead className="text-right">Value</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell>Rate of Return on Assets (ROA)</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.profitability.roa)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.profitability.roa, 5, 1) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.profitability.roa, 5, 1) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.profitability.roa, 5, 1) === 'strong' ? 'Strong' : getRatioStatus(ratios.profitability.roa, 5, 1) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Rate of Return on Equity (ROE)</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.profitability.roe)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.profitability.roe, 10, 5) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.profitability.roe, 10, 5) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.profitability.roe, 10, 5) === 'strong' ? 'Strong' : getRatioStatus(ratios.profitability.roe, 10, 5) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Operating Profit Margin</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.profitability.operatingProfitMargin)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.profitability.operatingProfitMargin, 35, 20) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.profitability.operatingProfitMargin, 35, 20) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.profitability.operatingProfitMargin, 35, 20) === 'strong' ? 'Strong' : getRatioStatus(ratios.profitability.operatingProfitMargin, 35, 20) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                <div>
                  <h3 className="font-semibold mb-2 text-lg">Repayment Capacity</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ratio</TableHead>
                        <TableHead className="text-right">Value</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell>Term Debt Ratio</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.repaymentCapacity.termDebtRatio)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.repaymentCapacity.termDebtRatio, 135, 110) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.repaymentCapacity.termDebtRatio, 135, 110) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.repaymentCapacity.termDebtRatio, 135, 110) === 'strong' ? 'Strong' : getRatioStatus(ratios.repaymentCapacity.termDebtRatio, 135, 110) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                <div>
                  <h3 className="font-semibold mb-2 text-lg">Financial Efficiency</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ratio</TableHead>
                        <TableHead className="text-right">Value</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell>Asset Turnover Ratio</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.financialEfficiency.assetTurnoverRatio)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.financialEfficiency.assetTurnoverRatio, 40, 20) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.financialEfficiency.assetTurnoverRatio, 40, 20) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.financialEfficiency.assetTurnoverRatio, 40, 20) === 'strong' ? 'Strong' : getRatioStatus(ratios.financialEfficiency.assetTurnoverRatio, 40, 20) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Operating Expense Ratio</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.financialEfficiency.operatingExpenseRatio)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.financialEfficiency.operatingExpenseRatio, 60, 80, true) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.financialEfficiency.operatingExpenseRatio, 60, 80, true) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.financialEfficiency.operatingExpenseRatio, 60, 80, true) === 'strong' ? 'Strong' : getRatioStatus(ratios.financialEfficiency.operatingExpenseRatio, 60, 80, true) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Interest Expense Ratio</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.financialEfficiency.interestExpenseRatio)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.financialEfficiency.interestExpenseRatio, 10, 20, true) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.financialEfficiency.interestExpenseRatio, 10, 20, true) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.financialEfficiency.interestExpenseRatio, 10, 20, true) === 'strong' ? 'Strong' : getRatioStatus(ratios.financialEfficiency.interestExpenseRatio, 10, 20, true) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Net Income Ratio</TableCell>
                        <TableCell className="text-right">{formatPercent(ratios.financialEfficiency.netIncomeRatio)}</TableCell>
                        <TableCell className="text-center">
                          <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRatioStatus(ratios.financialEfficiency.netIncomeRatio, 20, 10) === 'strong' ? 'bg-green-100 text-green-800' : getRatioStatus(ratios.financialEfficiency.netIncomeRatio, 20, 10) === 'stable' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getRatioStatus(ratios.financialEfficiency.netIncomeRatio, 20, 10) === 'strong' ? 'Strong' : getRatioStatus(ratios.financialEfficiency.netIncomeRatio, 20, 10) === 'stable' ? 'Stable' : 'Weak'}
                          </span>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
