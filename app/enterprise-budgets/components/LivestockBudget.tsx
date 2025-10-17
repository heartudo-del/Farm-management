"use client";

import { useMemo, useState, useCallback } from "react";
import { useBudgets } from "@/contexts/BudgetContext";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Download, Plus, Trash } from "lucide-react";
import LivestockHerdCalculator from "./LivestockHerdCalculator";

/* ----------------------------------------------------------------------
   Safe formatters – never crash on undefined / NaN
----------------------------------------------------------------------- */
const safeFmt = (value: any) => {
  const n = Number(value);
  return isNaN(n) ? "‑" : `R ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const safeFmtNum = (value: any) => {
  const n = Number(value);
  return isNaN(n) ? "‑" : n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 1 });
};

const safeFmtInt = (value: any) => {
  const n = Number(value);
  return isNaN(n) ? "‑" : n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

/* ----------------------------------------------------------------------
   Utility – turn an array‑or‑object into a clean array
----------------------------------------------------------------------- */
function asArray<T>(maybeArray: T[] | Record<string, T> | undefined): T[] {
  if (!maybeArray) return [];
  return Array.isArray(maybeArray) ? maybeArray : Object.values(maybeArray);
}

/* ----------------------------------------------------------------------
   Main component – receives ONLY the budgetId
----------------------------------------------------------------------- */
export default function LivestockBudget({ budgetId }: { budgetId: string }) {
  const { enterpriseBudgets, setEnterpriseBudgets, naturalPastureArea, grazingCapacity, setGrazingCapacity } = useBudgets();

  // --------------------------------------------------------------
  // Find the livestock budget
  // --------------------------------------------------------------
  const budget = enterpriseBudgets.find(
    (b) => b.id === budgetId && b.type === "livestock"
  );

  if (!budget) {
    return (
      <div className="p-4 text-red-600">
        ⚠️ No Livestock Budget Found (id: {budgetId})
      </div>
    );
  }

  // --------------------------------------------------------------
  // Local editable copy of the budget data
  // --------------------------------------------------------------
  const [data, setData] = useState<any>(budget.data ?? {});
  const [livestockType, setLivestockType] = useState<"large" | "small">("large");
  const [herdSummary, setHerdSummary] = useState<any>(null);

  // --------------------------------------------------------------
  // Normalise every "list" field so we can safely map/reduce
  // --------------------------------------------------------------
  const openingArr = asArray(data.openingStock);
  const purchasesArr = asArray(data.purchases);
  const grossProdArr = asArray(data.grossProduction);

  // Mirror Closing stock to Opening stock by default
  const mirroredClosing = useMemo(() => openingArr.map((o: any) => ({
    animal: o.animal,
    number: o.number,
    unitValue: o.unitValue,
    total: o.total,
    lsu: o.lsu,
  })), [openingArr]);

  // Ensure closing stock mirrors opening if not manually edited
  const closingArr = asArray(data.closingStock && data.closingStock.length ? data.closingStock : mirroredClosing);

  // --------------------------------------------------------------
  // Handlers for updating data
  // --------------------------------------------------------------
  const updateOpeningStock = (index: number, field: string, value: any) => {
    const updated = [...openingArr];
    updated[index] = { ...updated[index], [field]: value };
    setData({ ...data, openingStock: updated });
  };

  const updatePurchase = (index: number, field: string, value: any) => {
    const updated = [...purchasesArr];
    updated[index] = { ...updated[index], [field]: value };
    setData({ ...data, purchases: updated });
  };

  const updateClosingStock = (index: number, field: string, value: any) => {
    const updated = [...closingArr];
    updated[index] = { ...updated[index], [field]: value };
    setData({ ...data, closingStock: updated });
  };

  const updateGrossProduction = (index: number, field: string, value: any) => {
    const updated = [...grossProdArr];
    updated[index] = { ...updated[index], [field]: value };
    
    // Auto-calculate value when weight or price changes
    if (field === 'weightKg' || field === 'pricePerKg') {
      const item = updated[index];
      const calculatedValue = (item.weightKg || 0) * (item.pricePerKg || 0) * (item.number || 0);
      updated[index] = { ...item, value: calculatedValue };
    }
    
    setData({ ...data, grossProduction: updated });
  };

  // Product Income (Consumption)
  const productIncomeArr = asArray(data.productIncome);
  const addProductIncome = () => {
    const newItem = { item: "Private Consumption", weightKg: 0, pricePerKg: 0, number: 0, value: 0 };
    setData({ ...data, productIncome: [...productIncomeArr, newItem] });
  };
  const updateProductIncome = (index: number, field: string, value: any) => {
    const updated = [...productIncomeArr];
    updated[index] = { ...updated[index], [field]: value };
    setData({ ...data, productIncome: updated });
  };
  const deleteProductIncome = (index: number) => {
    const updated = productIncomeArr.filter((_: any, i: number) => i !== index);
    setData({ ...data, productIncome: updated });
  };

  const updateCapitalIncome = (key: string, field: string, value: any) => {
    setData({
      ...data,
      capitalIncome: {
        ...data.capitalIncome,
        [key]: {
          ...data.capitalIncome[key],
          [field]: value
        }
      }
    });
  };

  const updateCost = (category: string, key: string, field: string, value: any) => {
    setData({
      ...data,
      costs: {
        ...data.costs,
        [category]: {
          ...data.costs[category],
          [key]: {
            ...data.costs[category][key],
            [field]: value
          }
        }
      }
    });
  };

  // Cost helpers for categorized sections
  const ensureCosts = () => {
    if (!data.costs || typeof data.costs !== 'object') {
      const defaults: any = { Feed: {}, Veterinary: {}, Other: {} };
      setData({ ...data, costs: defaults });
      return defaults;
    }
    return data.costs;
  };
  const addCostRow = (category: string) => {
    const costs: any = ensureCosts();
    const key = `Item ${Object.keys(costs[category] || {}).length + 1}`;
    const newRow = { unit: '', pricePerUnit: 0, quantity: 1, total: 0 };
    setData({ ...data, costs: { ...costs, [category]: { ...(costs[category] || {}), [key]: newRow } } });
  };
  const deleteCostRow = (category: string, key: string) => {
    const costs: any = ensureCosts();
    const { [key]: _removed, ...rest } = costs[category] || {};
    setData({ ...data, costs: { ...costs, [category]: rest } });
  };

  const updateIncomeTax = (value: any) => {
    setData({ ...data, incomeTax: value });
  };

  const addOpeningStock = () => {
    const newItem = {
      animal: "New Animal",
      number: 0,
      unitValue: 0,
      total: 0,
      lsu: 0
    };
    setData({
      ...data,
      openingStock: [...openingArr, newItem]
    });
  };

  const addPurchase = () => {
    const newItem = {
      animal: "New Animal",
      number: 0,
      unitValue: 0,
      total: 0
    };
    setData({
      ...data,
      purchases: [...purchasesArr, newItem]
    });
  };

  const addGrossProduction = () => {
    const newItem = {
      item: "New Item",
      weightKg: 0,
      pricePerKg: 0,
      number: 0,
      value: 0
    };
    setData({
      ...data,
      grossProduction: [...grossProdArr, newItem]
    });
  };

  const deleteOpeningStock = (index: number) => {
    const updated = openingArr.filter((_: any, i: number) => i !== index);
    setData({ ...data, openingStock: updated });
  };

  const deletePurchase = (index: number) => {
    const updated = purchasesArr.filter((_: any, i: number) => i !== index);
    setData({ ...data, purchases: updated });
  };

  const deleteGrossProduction = (index: number) => {
    const updated = grossProdArr.filter((_: any, i: number) => i !== index);
    setData({ ...data, grossProduction: updated });
  };

  // --------------------------------------------------------------
  // Apply herd calculator outputs into tables (read-only numbers)
  // --------------------------------------------------------------
  const applyHerdToTables = useCallback((calc: any) => {
    setHerdSummary(calc);
    const labels = calc.labels;
    const opening = [
      { animal: labels.plural, number: calc.cows, unitValue: 0, total: 0, lsu: calc.cows },
      { animal: labels.male + "", number: calc.bulls, unitValue: 0, total: 0, lsu: calc.bulls },
      { animal: "Replacement " + labels.replacement, number: calc.replacements, unitValue: 0, total: 0, lsu: calc.replacements },
    ];
    const closing = opening.map(x => ({ ...x }));
    const tradeRows = [
      { item: `Old ${labels.plural} Sold`, weightKg: 0, pricePerKg: 0, number: calc.oldCowsForSale, value: 0 },
      { item: `${labels.offspring} Sold`, weightKg: 0, pricePerKg: 0, number: Math.max(calc.calvesForSale, 0), value: 0 },
      ...(labels.offspring === 'Lambs' ? [{ item: 'Wool', weightKg: 0, pricePerKg: 0, number: calc.cows, value: 0 }] : []),
    ];

    setData((prev: any) => ({
      ...prev,
      openingStock: opening,
      closingStock: closing,
      grossProduction: tradeRows,
    }));
  }, []);

  const handleLivestockTypeChange = useCallback((val: any) => setLivestockType(val), []);
  const handleStockingRateChange = useCallback((val: number) => setGrazingCapacity(val), [setGrazingCapacity]);

  // Calculate totals for saving
  // --------------------------------------------------------------
  const calculateTotals = () => {
    const totalOpeningStock = openingArr.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
    const totalPurchases = purchasesArr.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
    const totalClosingStock = closingArr.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
    const totalGrossProduction = grossProdArr.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
    const totalProductIncome = productIncomeArr.reduce((sum, item) => 
      sum + (Number(item.value) || ((item.weightKg || 0) * (item.pricePerKg || 0) * (item.number || 0))), 0
    );
    const totalCapitalIncome = data.capitalIncome 
      ? Object.values(data.capitalIncome).reduce((sum: number, val: any) => sum + (Number(val.total || val.value || val) || 0), 0) 
      : 0;
    const totalCosts = data.costs 
      ? Object.values(data.costs).reduce((sum: number, val: any) => {
          if (typeof val === 'object' && val !== null) {
            if (Array.isArray(val)) {
              return sum + val.reduce((subSum, item) => subSum + (Number(item.total || item.value || (item.pricePerUnit || item.unitValue || item.price) * (item.quantity || 1)) || 0), 0);
            }
            return sum + Object.values(val).reduce((subSum: number, subVal: any) => 
              subSum + (Number(subVal.total || subVal.value || (subVal.pricePerUnit || subVal.unitValue || subVal.price) * (subVal.quantity || 1)) || 0), 0
            );
          }
          return sum + (Number(val.total || val.value || (val.pricePerUnit || val.unitValue || val.price) * (val.quantity || 1)) || 0);
        }, 0)
      : 0;
    const totalIncomeTax = Number(data.incomeTax) || 0;
    const totalLSU = closingArr.reduce((sum, item) => sum + (Number(item.lsu) || 0), 0);
    
    return {
      totalOpeningStock,
      totalPurchases,
      totalClosingStock,
      totalGrossProduction,
      totalProductIncome,
      totalCapitalIncome,
      totalCosts,
      totalIncomeTax,
      totalLSU
    };
  };

  // --------------------------------------------------------------
  // Save edited data back to the context (single button)
  // --------------------------------------------------------------
  const saveToContext = () => {
    const totals = calculateTotals();
    
    // Calculate total GPV including product income
    const totalGPV = totals.totalGrossProduction + totals.totalProductIncome + totals.totalCapitalIncome;
    
    const updated = enterpriseBudgets.map((b) => {
      if (b.id === budget.id) {
        return {
          ...b,
          data: {
            ...data,
            // Add calculated values that cash flow and financial statements can read
            calculated: {
              totalGrossProductionValue: totalGPV,
              totalAllocatedCosts: totals.totalCosts + totals.totalIncomeTax,
              totalOpeningStock: totals.totalOpeningStock,
              totalPurchases: totals.totalPurchases,
              totalClosingStock: totals.totalClosingStock,
              totalGrossProduction: totals.totalGrossProduction + totals.totalProductIncome,
              totalCapitalIncome: totals.totalCapitalIncome,
              totalCosts: totals.totalCosts,
              totalIncomeTax: totals.totalIncomeTax,
              totalLSU: totals.totalLSU,
              grossMargin: totalGPV - (totals.totalCosts + totals.totalIncomeTax),
              // Stock adjustment for financial statements
              stockAdjustment: totals.totalClosingStock - totals.totalOpeningStock - totals.totalPurchases,
            }
          }
        };
      }
      return b;
    });
      setEnterpriseBudgets(updated);
      console.log("Livestock budget saved:", updated.find(b => b.id === budget.id));
      alert("Livestock budget saved successfully! Changes will now reflect in Cash Flow and Financial Statements.");
  };

  // --------------------------------------------------------------
  // Render – everything inside ONE Card (like the crop page)
  // --------------------------------------------------------------
  return (
    <Card className="overflow-hidden">
      {/* -------------------------- Header -------------------------- */}
      <CardHeader className="flex items-center justify-between bg-gray-100">
        <CardTitle className="text-lg">{budget.name} – Livestock Enterprise Budget</CardTitle>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => console.log("Export PDF – plug‑in later")}
          >
            <Download className="w-4 h-4 mr-1" /> PDF
          </Button>
          <Button onClick={saveToContext} variant="default" size="sm">
            Save to Dashboard
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-8">

        {/* ==================== Herd Size & Composition Calculator ==================== */}
        <LivestockHerdCalculator
          naturalPastureArea={naturalPastureArea || 0}
          stockingRate={grazingCapacity || 0}
          livestockType={livestockType}
          onStockingRateChange={handleStockingRateChange}
          onLivestockTypeChange={handleLivestockTypeChange}
          onCalculate={applyHerdToTables}
        />

        {/* ==================== Opening Stock ==================== */}
        <section>
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-lg font-semibold">Opening Stock</h3>
            {/* Read-only numbers sourced from herd calculator; remove Add button */}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border border-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="border px-3 py-2 text-left">Animal</th>
                  <th className="border px-3 py-2 text-left">Number</th>
                  <th className="border px-3 py-2 text-left">Unit Value</th>
                  <th className="border px-3 py-2 text-left">Total</th>
                  <th className="border px-3 py-2 text-left">LSU</th>
                </tr>
              </thead>
              <tbody>
                {openingArr.map((item: any, i: number) => (
                  <tr key={i}>
                    <td className="border px-3 py-2">
                      <Input value={item.animal || ""} readOnly className="w-full bg-muted/50" />
                    </td>
                    <td className="border px-3 py-2">
                      <Input type="number" value={item.number || 0} readOnly className="w-full text-right bg-muted/50" />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.unitValue || 0}
                        onChange={(e) => updateOpeningStock(i, "unitValue", parseFloat(e.target.value) || 0)}
                        className="w-full text-right"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input type="number" value={item.total || 0} readOnly className="w-full text-right bg-muted/50" />
                    </td>
                    <td className="border px-3 py-2">
                      <Input type="number" value={item.lsu || 0} readOnly className="w-full text-right bg-muted/50" />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-green-50 font-semibold">
                <tr>
                  <td className="border px-3 py-2 font-bold">Total</td>
                  <td className="border px-3 py-2 text-right">{safeFmtInt(openingArr.reduce((sum, item) => sum + (Number(item.number) || 0), 0))}</td>
                  <td className="border px-3 py-2"></td>
                  <td className="border px-3 py-2 text-right">{safeFmt(openingArr.reduce((sum, item) => sum + (Number(item.total) || 0), 0))}</td>
                  <td className="border px-3 py-2 text-right">{safeFmtNum(openingArr.reduce((sum, item) => sum + (Number(item.lsu) || 0), 0))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          
          <div className="mt-2 text-sm">
            <p><strong>Cull cow mass:</strong> 500kg | <strong>Weaning mass:</strong> 250kg | <strong>Breeding cows mass:</strong> 450kg</p>
            <p><strong>Weaner price:</strong> R31,45/Kg | <strong>Bull:Cow ratio:</strong> 01:25 | <strong>Replacement %:</strong> 20%</p>
          </div>
        </section>

        {/* ==================== Purchases ==================== */}
        <section>
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-lg font-semibold">Purchases</h3>
            <Button onClick={addPurchase} variant="outline" size="sm">
              <Plus className="w-4 h-4 mr-1" /> Add Purchase
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border border-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="border px-3 py-2 text-left">Animal</th>
                  <th className="border px-3 py-2 text-left">Number</th>
                  <th className="border px-3 py-2 text-left">Unit Value</th>
                  <th className="border px-3 py-2 text-left">Total</th>
                  <th className="border px-3 py-2 text-left">Weaning mass</th>
                  <th className="border px-3 py-2 text-left">Breeding cow mass</th>
                  <th className="border px-3 py-2 text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {purchasesArr.map((item: any, i: number) => (
                  <tr key={i}>
                    <td className="border px-3 py-2">
                      <Input
                        value={item.animal || ""}
                        onChange={(e) => updatePurchase(i, "animal", e.target.value)}
                        className="w-full"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.number || 0}
                        onChange={(e) => updatePurchase(i, "number", parseFloat(e.target.value) || 0)}
                        className="w-full text-right"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.unitValue || 0}
                        onChange={(e) => updatePurchase(i, "unitValue", parseFloat(e.target.value) || 0)}
                        className="w-full text-right"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.total || 0}
                        onChange={(e) => updatePurchase(i, "total", parseFloat(e.target.value) || 0)}
                        className="w-full text-right"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.weaningMass || ""}
                        onChange={(e) => updatePurchase(i, "weaningMass", e.target.value)}
                        className="w-full text-right"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.breedingCowMass || ""}
                        onChange={(e) => updatePurchase(i, "breedingCowMass", e.target.value)}
                        className="w-full text-right"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => deletePurchase(i)}
                      >
                        <Trash className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {purchasesArr.length === 0 && (
                  <tr>
                    <td colSpan={7} className="border px-3 py-2 text-center text-gray-500">
                      No Data Available
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-green-50 font-semibold">
                <tr>
                  <td className="border px-3 py-2 font-bold">Total</td>
                  <td className="border px-3 py-2 text-right">{safeFmtInt(purchasesArr.reduce((sum, item) => sum + (Number(item.number) || 0), 0))}</td>
                  <td className="border px-3 py-2"></td>
                  <td className="border px-3 py-2 text-right">{safeFmt(purchasesArr.reduce((sum, item) => sum + (Number(item.total) || 0), 0))}</td>
                  <td className="border px-3 py-2"></td>
                  <td className="border px-3 py-2"></td>
                  <td className="border px-3 py-2"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* ==================== Closing Stock ==================== */}
        <section>
          <h3 className="text-lg font-semibold mb-2">Closing Stock</h3>
          <div className="overflow-x-auto">
            <table className="w-full border border-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="border px-3 py-2 text-left">Animal</th>
                  <th className="border px-3 py-2 text-left">Number</th>
                  <th className="border px-3 py-2 text-left">Unit Value</th>
                  <th className="border px-3 py-2 text-left">Total</th>
                  <th className="border px-3 py-2 text-left">LSU</th>
                </tr>
              </thead>
              <tbody>
                {closingArr.map((item: any, i: number) => (
                  <tr key={i}>
                    <td className="border px-3 py-2">
                      <Input value={item.animal || ""} readOnly className="w-full bg-muted/50" />
                    </td>
                    <td className="border px-3 py-2">
                      <Input type="number" value={item.number || 0} readOnly className="w-full text-right bg-muted/50" />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.unitValue || 0}
                        onChange={(e) => updateClosingStock(i, "unitValue", parseFloat(e.target.value) || 0)}
                        className="w-full text-right"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input type="number" value={item.total || 0} readOnly className="w-full text-right bg-muted/50" />
                    </td>
                    <td className="border px-3 py-2">
                      <Input type="number" value={item.lsu || 0} readOnly className="w-full text-right bg-muted/50" />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-green-50 font-semibold">
                <tr>
                  <td className="border px-3 py-2 font-bold">Total</td>
                  <td className="border px-3 py-2 text-right">{safeFmtInt(closingArr.reduce((sum, item) => sum + (Number(item.number) || 0), 0))}</td>
                  <td className="border px-3 py-2"></td>
                  <td className="border px-3 py-2 text-right">{safeFmt(closingArr.reduce((sum, item) => sum + (Number(item.total) || 0), 0))}</td>
                  <td className="border px-3 py-2 text-right">{safeFmtNum(closingArr.reduce((sum, item) => sum + (Number(item.lsu) || 0), 0))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* ==================== Gross Production Value ==================== */}
        <section>
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-lg font-semibold">Gross Production value</h3>
            <Button onClick={addGrossProduction} variant="outline" size="sm">
              <Plus className="w-4 h-4 mr-1" /> Add Item
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border border-gray-200 text-sm mb-4">
              <thead className="bg-gray-50">
                <tr>
                  <th className="border px-3 py-2 text-left">Trade income</th>
                  <th className="border px-3 py-2 text-left">Weight(kg)</th>
                  <th className="border px-3 py-2 text-left">R/kg</th>
                  <th className="border px-3 py-2 text-left">Number</th>
                  <th className="border px-3 py-2 text-left">total</th>
                  <th className="border px-3 py-2 text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {grossProdArr.map((item: any, i: number) => (
                  <tr key={i}>
                    <td className="border px-3 py-2">
                      <Input
                        value={item.item || ""}
                        onChange={(e) => updateGrossProduction(i, "item", e.target.value)}
                        className="w-full"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.weightKg || item.weight || 0}
                        onChange={(e) => updateGrossProduction(i, "weightKg", parseFloat(e.target.value) || 0)}
                        className="w-full text-right"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.pricePerKg || item.price || 0}
                        onChange={(e) => updateGrossProduction(i, "pricePerKg", parseFloat(e.target.value) || 0)}
                        className="w-full text-right"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.number || item.quantity || 0}
                        readOnly
                        className="w-full text-right bg-muted/50"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Input
                        type="number"
                        value={item.value || (item.weightKg || 0) * (item.pricePerKg || 0) * (item.number || 0)}
                        readOnly
                        className="w-full text-right bg-muted/50"
                      />
                    </td>
                    <td className="border px-3 py-2">
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteGrossProduction(i)}
                      >
                        <Trash className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-green-100 font-semibold">
                <tr>
                  <td className="border px-3 py-2 font-bold" colSpan={4}>Product income</td>
                  <td className="border px-3 py-2 text-right">{safeFmt(grossProdArr.reduce((sum, item) => sum + (Number(item.value) || 0), 0))}</td>
                  <td className="border px-3 py-2"></td>
                </tr>
              </tfoot>
            </table>
            {/* Product Income (Consumption) */}
            <div className="flex justify-between items-center mb-2">
              <h4 className="text-base font-semibold">Product Income (Consumption)</h4>
              <Button onClick={addProductIncome} variant="outline" size="sm">
                <Plus className="w-4 h-4 mr-1" /> Add Item
              </Button>
            </div>
            <table className="w-full border border-gray-200 text-sm mb-2">
              <thead className="bg-gray-50">
                <tr>
                  <th className="border px-3 py-2 text-left">Item</th>
                  <th className="border px-3 py-2 text-left">Weight(kg)</th>
                  <th className="border px-3 py-2 text-left">R/kg</th>
                  <th className="border px-3 py-2 text-left">Number</th>
                  <th className="border px-3 py-2 text-left">Total</th>
                  <th className="border px-3 py-2 text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {productIncomeArr.map((item: any, i: number) => (
                  <tr key={i}>
                    <td className="border px-3 py-2">
                      <Input value={item.item || ""} onChange={(e) => updateProductIncome(i, 'item', e.target.value)} className="w-full" />
                    </td>
                    <td className="border px-3 py-2">
                      <Input type="number" value={item.weightKg || 0} onChange={(e) => updateProductIncome(i, 'weightKg', parseFloat(e.target.value) || 0)} className="w-full text-right" />
                    </td>
                    <td className="border px-3 py-2">
                      <Input type="number" value={item.pricePerKg || 0} onChange={(e) => updateProductIncome(i, 'pricePerKg', parseFloat(e.target.value) || 0)} className="w-full text-right" />
                    </td>
                    <td className="border px-3 py-2">
                      <Input type="number" value={item.number || 0} onChange={(e) => updateProductIncome(i, 'number', parseFloat(e.target.value) || 0)} className="w-full text-right" />
                    </td>
                    <td className="border px-3 py-2">
                      <Input type="number" value={item.value || (item.weightKg || 0) * (item.pricePerKg || 0) * (item.number || 0)} onChange={(e) => updateProductIncome(i, 'value', parseFloat(e.target.value) || 0)} className="w-full text-right" />
                    </td>
                    <td className="border px-3 py-2">
                      <Button variant="destructive" size="sm" onClick={() => deleteProductIncome(i)}>
                        <Trash className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {productIncomeArr.length === 0 && (
                  <tr>
                    <td colSpan={6} className="border px-3 py-2 text-center text-gray-500">No Data Available</td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-green-100 font-semibold">
                <tr>
                  <td className="border px-3 py-2 font-bold" colSpan={4}>Total Product Income</td>
                  <td className="border px-3 py-2 text-right">{safeFmt(productIncomeArr.reduce((sum, item) => sum + (Number(item.value) || ((item.weightKg || 0)*(item.pricePerKg || 0)*(item.number || 0))), 0))}</td>
                  <td className="border px-3 py-2"></td>
                </tr>
              </tfoot>
            </table>

            <div className="overflow-x-auto">
              <table className="w-full border border-gray-200 text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="border px-3 py-2 text-left">Capital income</th>
                    <th className="border px-3 py-2 text-left">Animal numbers</th>
                    <th className="border px-3 py-2 text-left">R/unit</th>
                    <th className="border px-3 py-2 text-left">Total R</th>
                  </tr>
                </thead>
                <tbody>
                  {data.capitalIncome && Object.keys(data.capitalIncome).length > 0 ? (
                    Object.entries(data.capitalIncome).map(([key, val]: [string, any], i) => (
                      <tr key={i}>
                        <td className="border px-3 py-2">{key}</td>
                        <td className="border px-3 py-2">
                          <Input
                            type="number"
                            value={val.animalNumbers || ""}
                            onChange={(e) => updateCapitalIncome(key, "animalNumbers", e.target.value)}
                            className="w-full text-right"
                          />
                        </td>
                        <td className="border px-3 py-2">
                          <Input
                            type="number"
                            value={val.pricePerUnit || val.unitValue || 0}
                            onChange={(e) => updateCapitalIncome(key, "pricePerUnit", parseFloat(e.target.value) || 0)}
                            className="w-full text-right"
                          />
                        </td>
                        <td className="border px-3 py-2">
                          <Input
                            type="number"
                            value={val.total || val.value || val || 0}
                            onChange={(e) => updateCapitalIncome(key, "total", parseFloat(e.target.value) || 0)}
                            className="w-full text-right"
                          />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="border px-3 py-2 text-center text-gray-500">
                        No Data Available
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot className="bg-green-100 font-semibold">
                  <tr>
                    <td className="border px-3 py-2 font-bold" colSpan={3}>Total gross production value</td>
                    <td className="border px-3 py-2 text-right">
                      {safeFmt(
                        grossProdArr.reduce((sum, item) => sum + (Number(item.value) || 0), 0) +
                        productIncomeArr.reduce((sum, item) => sum + (Number(item.value) || ((item.weightKg || 0)*(item.pricePerKg || 0)*(item.number || 0))), 0) +
                        (data.capitalIncome ? Object.values(data.capitalIncome).reduce((sum: number, val: any) => sum + (Number(val.total || val.value || val) || 0), 0) : 0)
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </section>

        {/* ==================== Direct Allocatable Costs ==================== */}
        <section>
          <h3 className="text-lg font-semibold mb-2">Direct allocatable costs</h3>
          {['Feed', 'Veterinary', 'Other'].map((category) => (
            <div key={category} className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-base font-semibold">{category} Cost</h4>
                <Button onClick={() => addCostRow(category)} variant="outline" size="sm">
                  <Plus className="w-4 h-4 mr-1" /> Add Item
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border border-gray-200 text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="border px-3 py-2 text-left">Item</th>
                      <th className="border px-3 py-2 text-left">Unit</th>
                      <th className="border px-3 py-2 text-left">R/unit</th>
                      <th className="border px-3 py-2 text-left">Quantity</th>
                      <th className="border px-3 py-2 text-left">R per Herd</th>
                      <th className="border px-3 py-2 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.costs && data.costs[category] && Object.keys(data.costs[category]).length > 0 ? (
                      Object.entries(data.costs[category]).map(([key, val]: [string, any]) => (
                        <tr key={key}>
                          <td className="border px-3 py-2">
                            <Input
                              value={key}
                              onChange={(e) => {
                                const updatedCosts = { ...data.costs } as any;
                                const current = { ...(updatedCosts[category] || {}) };
                                current[e.target.value] = current[key];
                                if (e.target.value !== key) delete current[key];
                                updatedCosts[category] = current;
                                setData({ ...data, costs: updatedCosts });
                              }}
                              className="w-full"
                            />
                          </td>
                          <td className="border px-3 py-2">
                            <Input value={val.unit || ''} onChange={(e) => updateCost(category, key, 'unit', e.target.value)} className="w-full text-right" />
                          </td>
                          <td className="border px-3 py-2">
                            <Input type="number" value={val.pricePerUnit || val.unitValue || val.price || 0} onChange={(e) => updateCost(category, key, 'pricePerUnit', parseFloat(e.target.value) || 0)} className="w-full text-right" />
                          </td>
                          <td className="border px-3 py-2">
                            <Input type="number" value={val.quantity || 0} onChange={(e) => updateCost(category, key, 'quantity', parseFloat(e.target.value) || 0)} className="w-full text-right" />
                          </td>
                          <td className="border px-3 py-2">
                            <Input type="number" value={val.total || val.value || (val.pricePerUnit || val.unitValue || val.price) * (val.quantity || 1) || 0} onChange={(e) => updateCost(category, key, 'total', parseFloat(e.target.value) || 0)} className="w-full text-right" />
                          </td>
                          <td className="border px-3 py-2">
                            <Button variant="destructive" size="sm" onClick={() => deleteCostRow(category, key)}>
                              <Trash className="w-4 h-4" />
                            </Button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="border px-3 py-2 text-center text-gray-500">No Data Available</td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot className="bg-green-50 font-semibold">
                    <tr>
                      <td className="border px-3 py-2 font-bold" colSpan={4}>Total {category} Cost</td>
                      <td className="border px-3 py-2 text-right">
                        {safeFmt(
                          data.costs && data.costs[category]
                            ? Object.values(data.costs[category]).reduce((sum: number, val: any) => sum + (Number(val.total || val.value || (val.pricePerUnit || val.unitValue || val.price) * (val.quantity || 1)) || 0), 0)
                            : 0
                        )}
                      </td>
                      <td className="border px-3 py-2"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          ))}

          {/* Overall Direct Allocatable Cost total */}
          <div className="overflow-x-auto">
            <table className="w-full border border-gray-200 text-sm">
              <tbody>
                <tr className="bg-green-100 font-semibold">
                  <td className="border px-3 py-2 font-bold">Total direct allocatable cost</td>
                  <td className="border px-3 py-2 text-right">
                    {safeFmt(
                      (data.costs 
                        ? Object.values(data.costs).reduce((sum: number, val: any) => {
                            if (typeof val === 'object' && val !== null) {
                              if (Array.isArray(val)) {
                                return sum + val.reduce((subSum, item) => subSum + (Number(item.total || item.value || (item.pricePerUnit || item.unitValue || item.price) * (item.quantity || 1)) || 0), 0);
                              }
                              return sum + Object.values(val).reduce((subSum: number, subVal: any) => 
                                subSum + (Number(subVal.total || subVal.value || (subVal.pricePerUnit || subVal.unitValue || subVal.price) * (subVal.quantity || 1)) || 0), 0
                              );
                            }
                            return sum + (Number(val.total || val.value || (val.pricePerUnit || val.unitValue || val.price) * (val.quantity || 1)) || 0);
                          }, 0)
                        : 0) + (Number(data.incomeTax) || 0)
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* ==================== Summary Metrics ==================== */}
        <section>
          <h3 className="text-lg font-semibold mb-2">Summary</h3>
          <div className="overflow-x-auto">
            <table className="w-full border border-gray-200 text-sm">
              <tbody>
                <tr>
                  <td className="border px-3 py-2">Gross margin per animal</td>
                  <td className="border px-3 py-2 text-right">
                    {safeFmt(
                      closingArr.reduce((sum, item) => sum + (Number(item.number) || 0), 0) > 0
                        ? ((grossProdArr.reduce((sum, item) => sum + (Number(item.value) || 0), 0) +
                          (data.capitalIncome ? Object.values(data.capitalIncome).reduce((sum: number, val: any) => sum + (Number(val.total || val.value || val) || 0), 0) : 0)) -
                          ((data.costs 
                            ? Object.values(data.costs).reduce((sum: number, val: any) => {
                                if (typeof val === 'object' && val !== null) {
                                  if (Array.isArray(val)) {
                                    return sum + val.reduce((subSum, item) => subSum + (Number(item.total || item.value || (item.pricePerUnit || item.unitValue || item.price) * (item.quantity || 1)) || 0), 0);
                                  }
                                  return sum + Object.values(val).reduce((subSum: number, subVal: any) => 
                                    subSum + (Number(subVal.total || subVal.value || (subVal.pricePerUnit || subVal.unitValue || subVal.price) * (subVal.quantity || 1)) || 0), 0
                                  );
                                }
                                return sum + (Number(val.total || val.value || (val.pricePerUnit || val.unitValue || val.price) * (val.quantity || 1)) || 0);
                              }, 0)
                            : 0) + (Number(data.incomeTax) || 0))) /
                          closingArr.reduce((sum, item) => sum + (Number(item.number) || 0), 0)
                        : 0
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Gross margine per/Female</td>
                  <td className="border px-3 py-2 text-right">
                    {safeFmt(
                      closingArr.filter(item => item.animal && item.animal.toLowerCase().includes('cow')).reduce((sum, item) => sum + (Number(item.number) || 0), 0) > 0
                        ? ((grossProdArr.reduce((sum, item) => sum + (Number(item.value) || 0), 0) +
                          (data.capitalIncome ? Object.values(data.capitalIncome).reduce((sum: number, val: any) => sum + (Number(val.total || val.value || val) || 0), 0) : 0)) -
                          ((data.costs 
                            ? Object.values(data.costs).reduce((sum: number, val: any) => {
                                if (typeof val === 'object' && val !== null) {
                                  if (Array.isArray(val)) {
                                    return sum + val.reduce((subSum, item) => subSum + (Number(item.total || item.value || (item.pricePerUnit || item.unitValue || item.price) * (item.quantity || 1)) || 0), 0);
                                  }
                                  return sum + Object.values(val).reduce((subSum: number, subVal: any) => 
                                    subSum + (Number(subVal.total || subVal.value || (subVal.pricePerUnit || subVal.unitValue || subVal.price) * (subVal.quantity || 1)) || 0), 0
                                  );
                                }
                                return sum + (Number(val.total || val.value || (val.pricePerUnit || val.unitValue || val.price) * (val.quantity || 1)) || 0);
                              }, 0)
                            : 0) + (Number(data.incomeTax) || 0))) /
                          closingArr.filter(item => item.animal && item.animal.toLowerCase().includes('cow')).reduce((sum, item) => sum + (Number(item.number) || 0), 0)
                        : 0
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Gross margine per LSU</td>
                  <td className="border px-3 py-2 text-right">
                    {safeFmt(
                      closingArr.reduce((sum, item) => sum + (Number(item.lsu) || 0), 0) > 0
                        ? ((grossProdArr.reduce((sum, item) => sum + (Number(item.value) || 0), 0) +
                          (data.capitalIncome ? Object.values(data.capitalIncome).reduce((sum: number, val: any) => sum + (Number(val.total || val.value || val) || 0), 0) : 0)) -
                          ((data.costs 
                            ? Object.values(data.costs).reduce((sum: number, val: any) => {
                                if (typeof val === 'object' && val !== null) {
                                  if (Array.isArray(val)) {
                                    return sum + val.reduce((subSum, item) => subSum + (Number(item.total || item.value || (item.pricePerUnit || item.unitValue || item.price) * (item.quantity || 1)) || 0), 0);
                                  }
                                  return sum + Object.values(val).reduce((subSum: number, subVal: any) => 
                                    subSum + (Number(subVal.total || subVal.value || (subVal.pricePerUnit || subVal.unitValue || subVal.price) * (subVal.quantity || 1)) || 0), 0
                                  );
                                }
                                return sum + (Number(val.total || val.value || (val.pricePerUnit || val.unitValue || val.price) * (val.quantity || 1)) || 0);
                              }, 0)
                            : 0) + (Number(data.incomeTax) || 0))) /
                          closingArr.reduce((sum, item) => sum + (Number(item.lsu) || 0), 0)
                        : 0
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Production cost/lsu</td>
                  <td className="border px-3 py-2 text-right">
                    {safeFmt(
                      closingArr.reduce((sum, item) => sum + (Number(item.lsu) || 0), 0) > 0
                        ? ((data.costs 
                            ? Object.values(data.costs).reduce((sum: number, val: any) => {
                                if (typeof val === 'object' && val !== null) {
                                  if (Array.isArray(val)) {
                                    return sum + val.reduce((subSum, item) => subSum + (Number(item.total || item.value || (item.pricePerUnit || item.unitValue || item.price) * (item.quantity || 1)) || 0), 0);
                                  }
                                  return sum + Object.values(val).reduce((subSum: number, subVal: any) => 
                                    subSum + (Number(subVal.total || subVal.value || (subVal.pricePerUnit || subVal.unitValue || subVal.price) * (subVal.quantity || 1)) || 0), 0
                                  );
                                }
                                return sum + (Number(val.total || val.value || (val.pricePerUnit || val.unitValue || val.price) * (val.quantity || 1)) || 0);
                              }, 0)
                            : 0) + (Number(data.incomeTax) || 0)) /
                          closingArr.reduce((sum, item) => sum + (Number(item.lsu) || 0), 0)
                        : 0
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Production Cost:GPV</td>
                  <td className="border px-3 py-2 text-right">
                    {(() => {
                      const gpv = grossProdArr.reduce((sum, item) => sum + (Number(item.value) || 0), 0) +
                        productIncomeArr.reduce((sum, item) => sum + (Number(item.value) || ((item.weightKg || 0)*(item.pricePerKg || 0)*(item.number || 0))), 0) +
                        (data.capitalIncome ? Object.values(data.capitalIncome).reduce((sum: number, val: any) => sum + (Number(val.total || val.value || val) || 0), 0) : 0);
                      const costs = (data.costs 
                        ? Object.values(data.costs).reduce((sum: number, val: any) => {
                            if (typeof val === 'object' && val !== null) {
                              if (Array.isArray(val)) {
                                return sum + val.reduce((subSum, item) => subSum + (Number(item.total || item.value || (item.pricePerUnit || item.unitValue || item.price) * (item.quantity || 1)) || 0), 0);
                              }
                              return sum + Object.values(val).reduce((subSum: number, subVal: any) => 
                                subSum + (Number(subVal.total || subVal.value || (subVal.pricePerUnit || subVal.unitValue || subVal.price) * (subVal.quantity || 1)) || 0), 0
                              );
                            }
                            return sum + (Number(val.total || val.value || (val.pricePerUnit || val.unitValue || val.price) * (val.quantity || 1)) || 0);
                          }, 0)
                        : 0) + (Number(data.incomeTax) || 0);
                      const pct = gpv > 0 ? Math.round((costs / gpv) * 100) : 0;
                      return <span className={pct <= 50 ? 'text-green-600 font-semibold' : 'text-red-600 font-semibold'}>{pct}%</span>;
                    })()}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

      </CardContent>
    </Card>
  );
}
