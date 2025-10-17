"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Download, TrendingUp, PlusCircle, Trash2, RefreshCw } from "lucide-react";
import { useBudgets } from "@/contexts/BudgetContext";

const MONTHS = [
  "Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"
];

const formatCurrency = (value = 0) =>
  `R ${Number(value || 0).toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Helper to make zero-filled 12 length array
const zeros12 = () => Array.from({ length: 12 }, () => 0);

// Utility to convert object or array to array
function asArray(maybeArray) {
  if (!maybeArray) return [];
  return Array.isArray(maybeArray) ? maybeArray : Object.values(maybeArray);
}

export default function CashFlowPage() {
  const { enterpriseBudgets, setEnterpriseBudgets, loans } = useBudgets();
  const [lastRefresh, setLastRefresh] = useState(Date.now());

  // Config + custom sections (editable by user)
  const [config, setConfig] = useState(() => ({
    beginningBalance: 1000000,
    interestRateNegative: 12.5,
    interestRatePositive: 2.0,
  }));

  // user-added rows for capital, debt, other (editable + removable)
  const [customCapitalRows, setCustomCapitalRows] = useState(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem("cashflow_custom_capital") : null;
    return saved ? JSON.parse(saved) : [];
  });
  const [customDebtRows, setCustomDebtRows] = useState(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem("cashflow_custom_debt") : null;
    return saved ? JSON.parse(saved) : [];
  });
  const [customOtherRows, setCustomOtherRows] = useState(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem("cashflow_custom_other") : null;
    return saved ? JSON.parse(saved) : [];
  });

  // Persist config from localStorage if exists
  useEffect(() => {
    const savedCfg = typeof window !== "undefined" ? window.localStorage.getItem("cashflow_config") : null;
    if (savedCfg) {
      try {
        const parsed = JSON.parse(savedCfg);
        setConfig(prev => ({ ...prev, ...parsed }));
      } catch {}
    }
  }, []);

  // Refresh function to force recalculation
  const handleRefresh = useCallback(() => {
    setLastRefresh(Date.now());
    // Force enterprise budgets to recalculate their values
    enterpriseBudgets.forEach((budget) => {
      if (budget.type === "livestock" && budget.data) {
        // Trigger a re-save to update calculated values
        const updated = enterpriseBudgets.map((b) => {
          if (b.id === budget.id) {
            // Recalculate totals for this budget
            const openingArr = asArray(b.data.openingStock);
            const purchasesArr = asArray(b.data.purchases);
            const closingArr = asArray(b.data.closingStock);
            const grossProdArr = asArray(b.data.grossProduction);
            const productIncomeArr = asArray(b.data.productIncome);
            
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
  }, [enterpriseBudgets, setEnterpriseBudgets]);

  // --- Helpers to extract monthly arrays from enterprise budgets ---
  const enterpriseIncomeMonths = useCallback((ent) => {
    const months = zeros12();
    if (!ent || !ent.data) return months;

    // Calculate total income from all sources
    let totalIncome = 0;

    // 1. Check for calculated values first (from saved enterprise budgets)
    if (ent.data.calculated && typeof ent.data.calculated.totalGrossProductionValue === 'number') {
      totalIncome = ent.data.calculated.totalGrossProductionValue;
    } else {
      // 2. Calculate from current data if no calculated values exist
      
      // For livestock budgets - check grossProduction + productIncome + capitalIncome
      if (ent.type === "livestock") {
        // Trade Income (grossProduction)
        if (ent.data.grossProduction) {
          const grossProdArr = asArray(ent.data.grossProduction);
          grossProdArr.forEach((item: any) => {
            const value = typeof item.value === "number" ? item.value : 
                        ((item.weightKg || 0) * (item.pricePerKg || 0) * (item.number || 0));
            totalIncome += Number(value || 0);
          });
        }
        
        // Product Income (Consumption)
        if (ent.data.productIncome) {
          const productIncomeArr = asArray(ent.data.productIncome);
          productIncomeArr.forEach((item: any) => {
            const value = typeof item.value === "number" ? item.value : 
                        ((item.weightKg || 0) * (item.pricePerKg || 0) * (item.number || 0));
            totalIncome += Number(value || 0);
          });
        }
        
        // Capital Income
        if (ent.data.capitalIncome) {
          Object.values(ent.data.capitalIncome).forEach((val: any) => {
            totalIncome += Number(val.total || val.value || val || 0);
          });
        }
      }
      
      // For crop budgets - check revenue or grossProduction
      else if (ent.type === "crop" || ent.type === "fodder") {
        if (ent.data.revenue) {
          const revenue = ent.data.revenue;
          if (revenue.pricePerTon && revenue.yieldPerHa && ent.data.areaHa) {
            totalIncome = revenue.pricePerTon * revenue.yieldPerHa * ent.data.areaHa;
          }
        } else if (ent.data.grossProduction) {
          const grossProdArr = asArray(ent.data.grossProduction);
          grossProdArr.forEach((item: any) => {
            const value = typeof item.value === "number" ? item.value : 
                        ((item.pricePerUnit || 0) * (item.quantityPerHa || 0) * (ent.data.areaHa || 1));
            totalIncome += Number(value || 0);
          });
        }
      }
    }

    // Distribute total income evenly across all months
    if (totalIncome > 0) {
      const monthlyAmount = totalIncome / 12;
      for (let i = 0; i < 12; i++) {
        months[i] += Number(monthlyAmount || 0);
      }
    }
    
    return months;
  }, []);

  // returns array[12] of sums for costs in that enterprise (sum across all cost categories)
  const enterpriseCostMonths = useCallback((ent) => {
    const months = zeros12();
    if (!ent || !ent.data) return months;
    
    // Calculate total costs from all sources
    let totalCosts = 0;

    // 1. Check for calculated costs first (from saved enterprise budgets)
    if (ent.data.calculated && typeof ent.data.calculated.totalAllocatedCosts === 'number') {
      totalCosts = ent.data.calculated.totalAllocatedCosts;
    } else {
      // 2. Calculate from current data if no calculated values exist
      
      // Handle different cost structures
      const costsObj = ent.data.costs || ent.data.preHarvestCosts || ent.data.harvestCosts || {};
      
      if (Array.isArray(costsObj)) {
        // Array of costs
        costsObj.forEach((c) => {
          const val = typeof c.total === "number" ? c.total : 
                     typeof c.value === "number" ? c.value :
                     ((c.unitCost || 0) * (c.quantity || 0)) ||
                     ((c.pricePerUnit || 0) * (c.quantityPerHa || 0) * (ent.data.areaHa || 1));
          totalCosts += Number(val || 0);
        });
      } else {
        // Object with cost categories (including new categorized structure)
        Object.values(costsObj).forEach((category) => {
          if (Array.isArray(category)) {
            // Array of costs within a category
            category.forEach((c) => {
              const val = typeof c.total === "number" ? c.total : 
                         typeof c.value === "number" ? c.value :
                         ((c.unitCost || 0) * (c.quantity || 0)) ||
                         ((c.pricePerUnit || 0) * (c.quantityPerHa || 0) * (ent.data.areaHa || 1));
              totalCosts += Number(val || 0);
            });
          } else if (typeof category === 'object' && category !== null) {
            // Nested object structure (new categorized costs)
            Object.values(category).forEach((costItem) => {
              const val = typeof costItem.total === "number" ? costItem.total : 
                         typeof costItem.value === "number" ? costItem.value :
                         ((costItem.pricePerUnit || costItem.unitValue || costItem.price || 0) * (costItem.quantity || 1)) ||
                         ((costItem.unitCost || 0) * (costItem.quantity || 0));
              totalCosts += Number(val || 0);
            });
          }
        });
      }
      
      // Add income tax for livestock budgets
      if (ent.type === "livestock" && ent.data.incomeTax) {
        totalCosts += Number(ent.data.incomeTax || 0);
      }
    }

    // Distribute total costs evenly across all months
    if (totalCosts > 0) {
      const monthlyAmount = totalCosts / 12;
      for (let i = 0; i < 12; i++) {
        months[i] += Number(monthlyAmount || 0);
      }
    }
    
    return months;
  }, []);

  // Build linked rows: Production Income rows and Production Cost rows based on enterpriseBudgets
  const linkedProductionIncomeRows = useMemo(() => {
    const rows = [];
    (enterpriseBudgets || []).forEach((ent) => {
      const incMonths = enterpriseIncomeMonths(ent);
      rows.push({ key: ent.id, label: ent.name || "Unnamed", months: incMonths });
    });
    if (rows.length === 0) rows.push({ key: "__placeholder_income", label: "Production Income (none)", months: zeros12() });
    return rows;
  }, [enterpriseBudgets, enterpriseIncomeMonths, lastRefresh]);

  const linkedProductionCostRows = useMemo(() => {
    const rows = [];
    (enterpriseBudgets || []).forEach((ent) => {
      const costMonths = enterpriseCostMonths(ent);
      rows.push({ key: ent.id, label: ent.name || "Unnamed", months: costMonths });
    });
    if (rows.length === 0) rows.push({ key: "__placeholder_cost", label: "Production Cost (none)", months: zeros12() });
    return rows;
  }, [enterpriseBudgets, enterpriseCostMonths, lastRefresh]);

  // --- compute totals (combined linked + custom) ---
  const sumRowsMonthly = useCallback((rows) => {
    const res = zeros12();
    rows.forEach(r => {
      r.months.forEach((v, i) => {
        res[i] += Number(v || 0);
      });
    });
    return res;
  }, []);

  // custom rows come with shape: { id, name, months: [12] }
  const productionIncomeTotalMonthly = useMemo(() => sumRowsMonthly(linkedProductionIncomeRows), [linkedProductionIncomeRows, sumRowsMonthly]);
  const productionCostTotalMonthly = useMemo(() => sumRowsMonthly(linkedProductionCostRows), [linkedProductionCostRows, sumRowsMonthly]);

  // custom sections totals
  const customCapitalMonthly = useMemo(() => sumRowsMonthly(customCapitalRows || []), [customCapitalRows, sumRowsMonthly, lastRefresh]);
  const customDebtMonthly = useMemo(() => sumRowsMonthly(customDebtRows || []), [customDebtRows, sumRowsMonthly, lastRefresh]);
  const customOtherMonthly = useMemo(() => sumRowsMonthly(customOtherRows || []), [customOtherRows, sumRowsMonthly, lastRefresh]);

  // total cash inflow/outflow per month
  const totalCashInflowMonthly = productionIncomeTotalMonthly;
  const totalCashOutflowMonthly = productionCostTotalMonthly.map((v,i) => v + customCapitalMonthly[i] + customDebtMonthly[i] + customOtherMonthly[i]);

  // annual totals
  const sumArray = useCallback((arr) => arr.reduce((s,a) => s + (Number(a) || 0), 0), []);
  const annual = useMemo(() => ({
    productionIncome: sumArray(productionIncomeTotalMonthly),
    productionCost: sumArray(productionCostTotalMonthly),
    capitalExpenses: sumArray(customCapitalMonthly),
    debtRepayment: sumArray(customDebtMonthly),
    otherExpenses: sumArray(customOtherMonthly),
    totalCashInflow: sumArray(totalCashInflowMonthly),
    totalCashOutflow: sumArray(totalCashOutflowMonthly),
  }), [
    productionIncomeTotalMonthly,
    productionCostTotalMonthly,
    customCapitalMonthly,
    customDebtMonthly,
    customOtherMonthly,
    totalCashInflowMonthly,
    totalCashOutflowMonthly,
    sumArray
  ]);

  // --- Bank summary (opening, supply shortfall, interest, end) rolling forward month-to-month ---
  const bankSummary = useMemo(() => {
    const bankRows = [];
    let lastEnd = Number(config.beginningBalance || 0);
    for (let i = 0; i < 12; i++) {
      const openingBalance = lastEnd;
      const inflow = Number(totalCashInflowMonthly[i] || 0);
      const outflow = Number(totalCashOutflowMonthly[i] || 0);
      const supplyShortfall = inflow - outflow; // positive means surplus into bank
      const beforeInterest = openingBalance + supplyShortfall;
      const interestRate = beforeInterest < 0 ? (Number(config.interestRateNegative || 0) / 100) : (Number(config.interestRatePositive || 0) / 100);
      const interest = beforeInterest * (interestRate / 12); // monthly interest
      const endBalance = beforeInterest + interest;
      bankRows.push({ openingBalance, supplyShortfall, interest, endBalance });
      lastEnd = endBalance;
    }
    return bankRows;
  }, [config, totalCashInflowMonthly, totalCashOutflowMonthly]);

  // --- Handlers for custom rows (capital / debt / other) ---
  const addCustomRow = (section) => {
    const newRow = {
      id: section + "_" + Date.now(),
      name: "New " + section + " item",
      months: zeros12(),
    };
    if (section === "capital") setCustomCapitalRows(prev => [...prev, newRow]);
    if (section === "debt") setCustomDebtRows(prev => [...prev, newRow]);
    if (section === "other") setCustomOtherRows(prev => [...prev, newRow]);
  };

  const updateCustomRowName = (section, id, name) => {
    const upd = (rows) => rows.map(r => r.id === id ? { ...r, name } : r);
    if (section === "capital") setCustomCapitalRows(prev => upd(prev));
    if (section === "debt") setCustomDebtRows(prev => upd(prev));
    if (section === "other") setCustomOtherRows(prev => upd(prev));
  };

  const updateCustomRowMonth = (section, id, monthIndex, value) => {
    const parsed = Number(value) || 0;
    const upd = (rows) => rows.map(r => r.id === id ? { ...r, months: r.months.map((m,i) => i === monthIndex ? parsed : m) } : r);
    if (section === "capital") setCustomCapitalRows(prev => upd(prev));
    if (section === "debt") setCustomDebtRows(prev => upd(prev));
    if (section === "other") setCustomOtherRows(prev => upd(prev));
  };

  const removeCustomRow = (section, id) => {
    if (!confirm("Delete this custom row?")) return;
    if (section === "capital") setCustomCapitalRows(prev => prev.filter(r => r.id !== id));
    if (section === "debt") setCustomDebtRows(prev => prev.filter(r => r.id !== id));
    if (section === "other") setCustomOtherRows(prev => prev.filter(r => r.id !== id));
  };

  // Save config to localStorage and also write into enterpriseBudgets an entry with id 'cashflow_config' so it persists in context
  const handleSaveConfig = () => {
    const cfg = {
      beginningBalance: Number(config.beginningBalance || 0),
      interestRateNegative: Number(config.interestRateNegative || 0),
      interestRatePositive: Number(config.interestRatePositive || 0),
    };
    localStorage.setItem("cashflow_config", JSON.stringify(cfg));
    localStorage.setItem("cashflow_custom_capital", JSON.stringify(customCapitalRows));
    localStorage.setItem("cashflow_custom_debt", JSON.stringify(customDebtRows));
    localStorage.setItem("cashflow_custom_other", JSON.stringify(customOtherRows));

    // Also store a "cashflow_config" entry in enterpriseBudgets array (so it's available in the shared context)
    if (typeof setEnterpriseBudgets === "function") {
      const cfgEntry = {
        id: "cashflow_config",
        name: "Cash Flow Saved Config",
        type: "system",
        data: {
          config: cfg,
          customCapitalRows,
          customDebtRows,
          customOtherRows,
        }
      };
      // If exists replace, else append
      setEnterpriseBudgets(prev => {
        const found = (prev || []).find((p) => p.id === "cashflow_config");
        if (found) return prev.map((p) => p.id === "cashflow_config" ? cfgEntry : p);
        return [...(prev || []), cfgEntry];
      });
    }

    alert("Cash Flow configuration saved locally and to BudgetContext (cashflow_config).");
  };

  // Load config from enterpriseBudgets if present (only runs once)
  useEffect(() => {
    const cfgEntry = (enterpriseBudgets || []).find((e) => e.id === "cashflow_config");
    if (cfgEntry && cfgEntry.data && !localStorage.getItem("cashflow_config")) {
      const d = cfgEntry.data;
      if (d.config) setConfig(prev => ({ ...prev, ...d.config }));
      if (Array.isArray(d.customCapitalRows)) setCustomCapitalRows(d.customCapitalRows);
      if (Array.isArray(d.customDebtRows)) setCustomDebtRows(d.customDebtRows);
      if (Array.isArray(d.customOtherRows)) setCustomOtherRows(d.customOtherRows);
    }
  }, [enterpriseBudgets]);

  // Export PDF: full structured table + bank summary
  const handleExportPDF = () => {
    const doc = new jsPDF('landscape');
    doc.setFontSize(18);
    doc.text('Cash Flow Report', 14, 20);
    
    // Add summary table
    const summaryData = [
      ['Section', 'Annual Total'],
      ['Total Production Income', formatCurrency(annual.productionIncome)],
      ['Total Production Cost', formatCurrency(annual.productionCost)],
      ['Total Capital Expenses', formatCurrency(annual.capitalExpenses)],
      ['Total Debt Repayment', formatCurrency(annual.debtRepayment)],
      ['Total Other Expenses', formatCurrency(annual.otherExpenses)],
      ['Total Cash Inflow', formatCurrency(annual.totalCashInflow)],
      ['Total Cash Outflow', formatCurrency(annual.totalCashOutflow)],
      ['Net Cash Flow', formatCurrency(annual.totalCashInflow - annual.totalCashOutflow)]
    ];
    
    autoTable(doc, {
      startY: 30,
      head: [summaryData[0]],
      body: summaryData.slice(1),
      theme: 'grid',
      styles: { fontSize: 8 }
    });
    
    // Add monthly breakdown
    const monthHeaders = ['Item', 'Annual', ...MONTHS];
    const monthlyData = [];
    
    // Production Income
    monthlyData.push(['Production Income', '', '', '', '', '', '', '', '', '', '', '', '', '']);
    linkedProductionIncomeRows.forEach(row => {
      const annualTotal = sumArray(row.months);
      monthlyData.push([row.label, formatCurrency(annualTotal), ...row.months.map(m => formatCurrency(m))]);
    });
    monthlyData.push(['Total Production Income', formatCurrency(annual.productionIncome), ...productionIncomeTotalMonthly.map(m => formatCurrency(m))]);
    
    // Production Costs
    monthlyData.push(['Production Costs', '', '', '', '', '', '', '', '', '', '', '', '', '']);
    linkedProductionCostRows.forEach(row => {
      const annualTotal = sumArray(row.months);
      monthlyData.push([row.label, formatCurrency(annualTotal), ...row.months.map(m => formatCurrency(m))]);
    });
    monthlyData.push(['Total Production Cost', formatCurrency(annual.productionCost), ...productionCostTotalMonthly.map(m => formatCurrency(m))]);
    
    // Custom sections
    monthlyData.push(['Capital Expenses', '', '', '', '', '', '', '', '', '', '', '', '', '']);
    customCapitalRows.forEach(row => {
      const annualTotal = sumArray(row.months);
      monthlyData.push([row.name, formatCurrency(annualTotal), ...row.months.map(m => formatCurrency(m))]);
    });
    monthlyData.push(['Total Capital Expenses', formatCurrency(annual.capitalExpenses), ...customCapitalMonthly.map(m => formatCurrency(m))]);
    
    monthlyData.push(['Debt Repayment', '', '', '', '', '', '', '', '', '', '', '', '', '']);
    customDebtRows.forEach(row => {
      const annualTotal = sumArray(row.months);
      monthlyData.push([row.name, formatCurrency(annualTotal), ...row.months.map(m => formatCurrency(m))]);
    });
    monthlyData.push(['Total Debt Repayment', formatCurrency(annual.debtRepayment), ...customDebtMonthly.map(m => formatCurrency(m))]);
    
    monthlyData.push(['Other Expenses', '', '', '', '', '', '', '', '', '', '', '', '', '']);
    customOtherRows.forEach(row => {
      const annualTotal = sumArray(row.months);
      monthlyData.push([row.name, formatCurrency(annualTotal), ...row.months.map(m => formatCurrency(m))]);
    });
    monthlyData.push(['Total Other Expenses', formatCurrency(annual.otherExpenses), ...customOtherMonthly.map(m => formatCurrency(m))]);
    
    // Totals
    monthlyData.push(['Total Cash Outflow', formatCurrency(annual.totalCashOutflow), ...totalCashOutflowMonthly.map(m => formatCurrency(m))]);
    
    // Bank summary
    monthlyData.push(['Bank Summary', '', '', '', '', '', '', '', '', '', '', '', '', '']);
    monthlyData.push(['Beginning Balance', formatCurrency(config.beginningBalance), ...bankSummary.map(b => formatCurrency(b.openingBalance))]);
    monthlyData.push(['Supply/Shortfall', formatCurrency(sumArray(bankSummary.map(b => b.supplyShortfall))), ...bankSummary.map(b => formatCurrency(b.supplyShortfall))]);
    monthlyData.push(['Interest', formatCurrency(sumArray(bankSummary.map(b => b.interest))), ...bankSummary.map(b => formatCurrency(b.interest))]);
    monthlyData.push(['End Balance', formatCurrency(bankSummary[11].endBalance), ...bankSummary.map(b => formatCurrency(b.endBalance))]);
    
    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [monthHeaders],
      body: monthlyData,
      theme: 'grid',
      styles: { fontSize: 6 },
      columnStyles: {
        0: { cellWidth: 40 },
        1: { cellWidth: 25 }
      }
    });
    
    doc.save('cashflow_report.pdf');
  };

  // Render helpers for table rows: a linked row (non-removable), and a custom row (editable/removable)
  const renderLinkedRow = (label, monthsArr) => {
    const annual = sumArray(monthsArr);
    return (
      <TableRow key={label}>
        <TableCell className="pl-6">{label}</TableCell>
        <TableCell className="font-semibold text-right">{formatCurrency(annual)}</TableCell>
        {monthsArr.map((v, i) => <TableCell key={i} className="text-right">{formatCurrency(v)}</TableCell>)}
      </TableRow>
    );
  };

  const renderCustomRow = (section, row) => {
    const annual = sumArray(row.months);
    return (
      <TableRow key={row.id}>
        <TableCell className="pl-6">
          <div className="flex items-center gap-2">
            <Input value={row.name} onChange={(e) => updateCustomRowName(section, row.id, e.target.value)} />
          </div>
        </TableCell>
        <TableCell className="font-semibold text-right">{formatCurrency(annual)}</TableCell>
        {row.months.map((m, idx) =>
          <TableCell key={idx}><Input type="number" className="w-full text-right h-8" value={m} onChange={(e) => updateCustomRowMonth(section, row.id, idx, e.target.value)} /></TableCell>
        )}
        <TableCell><Button variant="ghost" size="icon" onClick={() => removeCustomRow(section, row.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button></TableCell>
      </TableRow>
    );
  };

  // UI
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-2" />Back</Button></Link>
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 bg-primary rounded-lg"><TrendingUp className="w-6 h-6 text-primary-foreground" /></div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">Cash Flow</h1>
                <p className="text-sm text-muted-foreground">Monthly inflows and outflows across enterprises (linked + custom)</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={handleRefresh} variant="outline">
              <RefreshCw className={`w-4 h-4 mr-2 ${lastRefresh ? 'animate-spin' : ''}`} /> Refresh Data
            </Button>
            <Button onClick={handleExportPDF}>
              <Download className="w-4 h-4 mr-2" />Export PDF
            </Button>
            <Button onClick={handleSaveConfig}>Save Config</Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-6 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Configuration</CardTitle>
            <CardDescription>Opening balance and interest rates (monthly interest applied)</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2"><Label>Beginning Balance (R)</Label><Input type="number" value={config.beginningBalance} onChange={(e)=> setConfig(prev => ({ ...prev, beginningBalance: Number(e.target.value || 0) }))} /></div>
            <div className="space-y-2"><Label>Overdraft Interest (%)</Label><Input type="number" value={config.interestRateNegative} onChange={(e)=> setConfig(prev => ({ ...prev, interestRateNegative: Number(e.target.value || 0) }))} /></div>
            <div className="space-y-2"><Label>Positive Balance Interest (%)</Label><Input type="number" value={config.interestRatePositive} onChange={(e)=> setConfig(prev => ({ ...prev, interestRatePositive: Number(e.target.value || 0) }))} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="overflow-x-auto p-0">
            <Table className="min-w-full text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[300px]">Cash Flow</TableHead>
                  <TableHead className="w-[150px] text-right">Annual</TableHead>
                  {MONTHS.map((m,i) => <TableHead key={m} className="w-[120px] text-right">{m}</TableHead>)}
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {/* Production Income */}
                <TableRow className="bg-green-50"><TableCell colSpan={14} className="font-bold">Production Income</TableCell></TableRow>
                {linkedProductionIncomeRows.map(r => renderLinkedRow(r.label, r.months))}
                <TableRow>{/* totals */}
                  <TableCell className="font-bold">Total Production Income</TableCell>
                  <TableCell className="font-semibold text-right">{formatCurrency(annual.productionIncome)}</TableCell>
                  {productionIncomeTotalMonthly.map((v,i) => <TableCell key={i} className="text-right">{formatCurrency(v)}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

                <TableRow className="bg-red-50"><TableCell colSpan={14} className="font-bold">Cash Outflow</TableCell></TableRow>

                {/* Production Costs (linked per enterprise) */}
                <TableRow><TableCell colSpan={14} className="font-semibold pl-4">Production Cost (linked per enterprise)</TableCell></TableRow>
                {linkedProductionCostRows.map(r => renderLinkedRow(r.label, r.months))}
                <TableRow>
                  <TableCell className="font-bold">Total Production Cost</TableCell>
                  <TableCell className="font-semibold text-right">{formatCurrency(annual.productionCost)}</TableCell>
                  {productionCostTotalMonthly.map((v,i) => <TableCell key={i} className="text-right">{formatCurrency(v)}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

                {/* Capital Expenses (custom rows editable) */}
                <TableRow><TableCell colSpan={14} className="font-semibold pl-4">Capital Expenses <Button variant="ghost" size="sm" onClick={() => addCustomRow("capital")} className="ml-2"><PlusCircle className="w-4 h-4" /></Button></TableCell></TableRow>
                {customCapitalRows.length === 0 && <TableRow><TableCell className="pl-6 text-muted-foreground">No capital expense rows (add one)</TableCell><TableCell></TableCell>{MONTHS.map((_,i)=> <TableCell key={i}></TableCell>)}<TableCell></TableCell></TableRow>}
                {customCapitalRows.map(r => renderCustomRow("capital", r))}
                <TableRow>
                  <TableCell className="font-bold">Total Capital Expenses</TableCell>
                  <TableCell className="font-semibold text-right">{formatCurrency(annual.capitalExpenses)}</TableCell>
                  {customCapitalMonthly.map((v,i) => <TableCell key={i} className="text-right">{formatCurrency(v)}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

                {/* Debt Repayment */}
                <TableRow><TableCell colSpan={14} className="font-semibold pl-4">Debt Repayment <Button variant="ghost" size="sm" onClick={() => addCustomRow("debt")} className="ml-2"><PlusCircle className="w-4 h-4" /></Button></TableCell></TableRow>
                {customDebtRows.length === 0 && <TableRow><TableCell className="pl-6 text-muted-foreground">No debt rows (add one)</TableCell><TableCell></TableCell>{MONTHS.map((_,i)=> <TableCell key={i}></TableCell>)}<TableCell></TableCell></TableRow>}
                {customDebtRows.map(r => renderCustomRow("debt", r))}
                <TableRow>
                  <TableCell className="font-bold">Total Debt Repayment</TableCell>
                  <TableCell className="font-semibold text-right">{formatCurrency(annual.debtRepayment)}</TableCell>
                  {customDebtMonthly.map((v,i) => <TableCell key={i} className="text-right">{formatCurrency(v)}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

                {/* Other Expenses */}
                <TableRow><TableCell colSpan={14} className="font-semibold pl-4">Other Expenses <Button variant="ghost" size="sm" onClick={() => addCustomRow("other")} className="ml-2"><PlusCircle className="w-4 h-4" /></Button></TableCell></TableRow>
                {customOtherRows.length === 0 && <TableRow><TableCell className="pl-6 text-muted-foreground">No other expense rows (add one)</TableCell><TableCell></TableCell>{MONTHS.map((_,i)=> <TableCell key={i}></TableCell>)}<TableCell></TableCell></TableRow>}
                {customOtherRows.map(r => renderCustomRow("other", r))}
                <TableRow>
                  <TableCell className="font-bold">Total Other Expenses</TableCell>
                  <TableCell className="font-semibold text-right">{formatCurrency(annual.otherExpenses)}</TableCell>
                  {customOtherMonthly.map((v,i) => <TableCell key={i} className="text-right">{formatCurrency(v)}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

                {/* Total Outflow */}
                <TableRow className="font-bold bg-muted/50">
                  <TableCell>Total Cash Outflow</TableCell>
                  <TableCell className="text-right">{formatCurrency(annual.totalCashOutflow)}</TableCell>
                  {totalCashOutflowMonthly.map((v,i) => <TableCell key={i} className="text-right">{formatCurrency(v)}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

                {/* Bank account summary */}
                <TableRow className="bg-gray-100"><TableCell colSpan={14} className="font-bold">Bank Account</TableCell></TableRow>
                <TableRow>
                  <TableCell>Beginning Balance</TableCell>
                  <TableCell className="text-right">{formatCurrency(config.beginningBalance)}</TableCell>
                  {bankSummary.map((s,i) => <TableCell key={i} className="text-right">{formatCurrency(s.openingBalance)}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

                <TableRow>
                  <TableCell>Monthly Supply/Shortfalls</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(sumArray(bankSummary.map(b => b.supplyShortfall)))}</TableCell>
                  {bankSummary.map((s,i) => <TableCell key={i} className={`text-right font-semibold ${s.supplyShortfall >= 0 ? 'text-green-600' : 'text-red-500'}`}>{formatCurrency(s.supplyShortfall)}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

                <TableRow>
                  <TableCell>Interest (-)</TableCell>
                  <TableCell className="text-right text-red-500">{formatCurrency(sumArray(bankSummary.map(b => b.interest < 0 ? b.interest : 0)))}</TableCell>
                  {bankSummary.map((s,i) => <TableCell key={i} className="text-right text-red-500">{s.interest < 0 ? formatCurrency(s.interest) : "-"}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

                <TableRow>
                  <TableCell>Interest (+)</TableCell>
                  <TableCell className="text-right text-green-600">{formatCurrency(sumArray(bankSummary.map(b => b.interest > 0 ? b.interest : 0)))}</TableCell>
                  {bankSummary.map((s,i) => <TableCell key={i} className="text-right text-green-600">{s.interest > 0 ? formatCurrency(s.interest) : "-"}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

                <TableRow className="font-bold bg-muted/50">
                  <TableCell>End Balance</TableCell>
                  <TableCell className="text-right">{formatCurrency(bankSummary[11].endBalance)}</TableCell>
                  {bankSummary.map((s,i) => <TableCell key={i} className="text-right">{formatCurrency(s.endBalance)}</TableCell>)}
                  <TableCell></TableCell>
                </TableRow>

              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
