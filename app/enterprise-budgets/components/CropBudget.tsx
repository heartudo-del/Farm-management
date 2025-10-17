"use client";

import { useState, useEffect } from "react";
import { useBudgets } from "@/contexts/BudgetContext";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Download, Plus, Trash } from "lucide-react";

/* ----------------------------------------------------------------------
   Safe formatters – never crash on undefined / NaN
----------------------------------------------------------------------- */
const safeFmt = (value) => {
  const n = Number(value);
  return isNaN(n) ? "‑" : `R ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const safeFmtNum = (value) => {
  const n = Number(value);
  return isNaN(n) ? "‑" : n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
};

/* ----------------------------------------------------------------------
   Utility – turn an array‑or‑object into a clean array
----------------------------------------------------------------------- */
function asArray(maybeArray) {
  if (!maybeArray) return [];
  return Array.isArray(maybeArray) ? maybeArray : Object.values(maybeArray);
}

/* ----------------------------------------------------------------------
   Main component
----------------------------------------------------------------------- */
export default function CropBudget({ budgetId }) {
  const { enterpriseBudgets, setEnterpriseBudgets } = useBudgets();

  // Find this crop budget
  const budget = enterpriseBudgets.find((b) => b.id === budgetId && (b.type === "crop" || b.type === "fodder"));
  
  if (!budget) {
    return <div>No crop budget found for ID: {budgetId}</div>;
  }

  // Get area from budget data
  const areaHa = budget.data?.areaHa || budget.data?.area || budget.data?.totalArea || budget.data?.revenue?.areaHa || 1;
  
  // Initialize state from budget data
  const [production, setProduction] = useState(() => {
    if (budget.data?.grossProduction) {
      // Handle fodder structure
      return [{
        id: "main",
        name: budget.name,
        unit: budget.data.grossProduction.yield?.unit || "ton",
        pricePerUnit: budget.data.grossProduction.yield?.pricePerUnit || 3727,
        quantityPerHa: budget.data.grossProduction.yield?.quantityPerHa || 5.5,
      }];
    } else if (budget.data?.revenue) {
      // Handle crop structure
      return [{
        id: "main",
        name: budget.name,
        unit: "ton",
        pricePerUnit: budget.data.revenue.pricePerTon || 3727,
        quantityPerHa: budget.data.revenue.yieldPerHa || 5.5,
      }];
    }
    return [{
      id: "main",
      name: budget.name,
      unit: "ton",
      pricePerUnit: 3727,
      quantityPerHa: 5.5,
    }];
  });

  const [fertilizers, setFertilizers] = useState(() => {
    if (budget.data?.preHarvestCosts) {
      // Handle fodder structure
      const fertItems = [];
      if (budget.data.preHarvestCosts.N) {
        fertItems.push({
          id: "N",
          name: "N",
          unit: "Kg",
          pricePerUnit: budget.data.preHarvestCosts.N.pricePerUnit || 25.89,
          quantityPerHa: budget.data.preHarvestCosts.N.quantityPerHa || 107.5,
        });
      }
      if (budget.data.preHarvestCosts.P) {
        fertItems.push({
          id: "P",
          name: "P",
          unit: "Kg",
          pricePerUnit: budget.data.preHarvestCosts.P.pricePerUnit || 29.99,
          quantityPerHa: budget.data.preHarvestCosts.P.quantityPerHa || 21.5,
        });
      }
      if (budget.data.preHarvestCosts.K) {
        fertItems.push({
          id: "K",
          name: "K",
          unit: "Kg",
          pricePerUnit: budget.data.preHarvestCosts.K.pricePerUnit || 26.55,
          quantityPerHa: budget.data.preHarvestCosts.K.quantityPerHa || 20,
        });
      }
      return fertItems;
    }
    // Default fertilizers
    return [
      { id: "N", name: "N", unit: "Kg", pricePerUnit: 25.89, quantityPerHa: 107.5 },
      { id: "P", name: "P", unit: "Kg", pricePerUnit: 29.99, quantityPerHa: 21.5 },
      { id: "K", name: "K", unit: "Kg", pricePerUnit: 26.55, quantityPerHa: 20 },
    ];
  });

  const [preHarvestCosts, setPreHarvestCosts] = useState(() => {
    if (budget.data?.preHarvestCosts) {
      // Handle fodder structure
      const costs = [];
      
      // Add non-fertilizer items
      Object.entries(budget.data.preHarvestCosts).forEach(([key, item]) => {
        if (!['N', 'P', 'K'].includes(key)) { // Skip fertilizers
          costs.push({
            id: key,
            name: key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1'),
            unit: item.unit || "unit",
            pricePerUnit: item.pricePerUnit || 0,
            quantityPerHa: item.quantityPerHa || 0,
          });
        }
      });
      
      return costs;
    }
    // Default pre-harvest costs
    return [
      { id: "seeds", name: "Seeds", unit: "Kernels", pricePerUnit: 0.08, quantityPerHa: 25000 },
      { id: "insurance", name: "Insurance", unit: "%", pricePerUnit: 20498.5, quantityPerHa: 2 },
      { id: "fuel", name: "Fuel(80%)", unit: "Liter", pricePerUnit: 22.11, quantityPerHa: 50.504 },
      { id: "repair", name: "Repair and maintenance (80%)", unit: "ha", pricePerUnit: 776.61, quantityPerHa: 1 },
      { id: "interest", name: "Interest on operating Capital", unit: "%", pricePerUnit: 6.25, quantityPerHa: 9178 },
    ];
  });

  const [harvestCosts, setHarvestCosts] = useState(() => {
    if (budget.data?.harvestCosts) {
      // Handle fodder structure
      const costs = [];
      
      Object.entries(budget.data.harvestCosts).forEach(([key, item]) => {
        costs.push({
          id: key,
          name: key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1'),
          unit: item.unit || "unit",
          pricePerUnit: item.pricePerUnit || 0,
          quantityPerHa: item.quantityPerHa || 0,
        });
      });
      
      return costs;
    }
    // Default harvest costs
    return [
      { id: "fuel20", name: "Fuel(20%)", unit: "Liter", pricePerUnit: 22.11, quantityPerHa: 12.626 },
      { id: "repair20", name: "Repair and maintenance (20%)", unit: "ha", pricePerUnit: 776.61, quantityPerHa: 1 },
      { id: "combine", name: "Contract combine harvester", unit: "ha", pricePerUnit: 1100, quantityPerHa: 1 },
      { id: "transport", name: "Transport", unit: "R/ton", pricePerUnit: 180, quantityPerHa: 5.5 },
    ];
  });

  // Calculations
  const mainProduction = production[0] || { pricePerUnit: 3727, quantityPerHa: 5.5 };
  const valuePerHa = mainProduction.pricePerUnit * mainProduction.quantityPerHa;
  const totalProductionValue = valuePerHa * areaHa;
  
  const residueValuePerHa = 1000 * mainProduction.quantityPerHa; // R1000 per ha
  const totalResidueValue = residueValuePerHa * areaHa;
  
  const totalGrossProductionValue = totalProductionValue + totalResidueValue;

  // Pre-harvest costs calculation
  const fertilizerCosts = fertilizers.map(fert => ({
    ...fert,
    valuePerHa: fert.pricePerUnit * fert.quantityPerHa,
    totalValue: fert.pricePerUnit * fert.quantityPerHa * areaHa
  }));
  
  const preHarvestItems = preHarvestCosts.map(cost => ({
    ...cost,
    valuePerHa: cost.pricePerUnit * cost.quantityPerHa,
    totalValue: cost.pricePerUnit * cost.quantityPerHa * areaHa
  }));
  
  const totalPreHarvestCosts = [...fertilizerCosts, ...preHarvestItems].reduce((sum, item) => sum + (item.totalValue || 0), 0);

  // Harvest costs calculation
  const harvestItems = harvestCosts.map(cost => ({
    ...cost,
    valuePerHa: cost.pricePerUnit * cost.quantityPerHa,
    totalValue: cost.pricePerUnit * cost.quantityPerHa * areaHa
  }));
  
  const totalHarvestCosts = harvestItems.reduce((sum, item) => sum + (item.totalValue || 0), 0);
  
  const totalAllocatedCosts = totalPreHarvestCosts + totalHarvestCosts;
  const marginAboveCosts = totalGrossProductionValue - totalAllocatedCosts;
  
  const breakEvenYield = totalAllocatedCosts / (mainProduction.pricePerUnit * areaHa);
  const breakEvenPrice = totalAllocatedCosts / (mainProduction.quantityPerHa * areaHa);

  // Save calculated values back to context for use in cash flow and income statement
  const saveToContext = () => {
    // Convert UI arrays back to the provider's expected format
    const preHarvestCostsObj = {};
    // Add fertilizers
    fertilizers.forEach(fert => {
      preHarvestCostsObj[fert.id] = {
        unit: fert.unit,
        pricePerUnit: fert.pricePerUnit,
        quantityPerHa: fert.quantityPerHa
      };
    });
    // Add other pre-harvest costs
    preHarvestCosts.forEach(cost => {
      preHarvestCostsObj[cost.id] = {
        unit: cost.unit,
        pricePerUnit: cost.pricePerUnit,
        quantityPerHa: cost.quantityPerHa
      };
    });

    const harvestCostsObj = {};
    harvestCosts.forEach(cost => {
      harvestCostsObj[cost.id] = {
        unit: cost.unit,
        pricePerUnit: cost.pricePerUnit,
        quantityPerHa: cost.quantityPerHa
      };
    });

    // Update the budget with all data including calculated values
    const updatedBudgets = enterpriseBudgets.map((b) => {
      if (b.id === budget.id) {
        return {
          ...b,
          data: {
            ...b.data,
            // Keep the raw editable data
            areaHa: areaHa,
            production: production,
            preHarvestCosts: preHarvestCostsObj,
            harvestCosts: harvestCostsObj,
            // Add calculated financial values that cash flow and financial statements can read
            calculated: {
              totalGrossProductionValue: totalGrossProductionValue,
              totalAllocatedCosts: totalAllocatedCosts,
              totalPreHarvestCosts: totalPreHarvestCosts,
              totalHarvestCosts: totalHarvestCosts,
              marginAboveCosts: marginAboveCosts,
              areaHa: areaHa,
              mainProduction: {
                ...mainProduction,
                valuePerHa: valuePerHa,
                totalProductionValue: totalProductionValue
              },
              // Monthly breakdown for cash flow (assuming even distribution)
              monthly: {
                income: Array(12).fill(totalGrossProductionValue / 12),
                costs: Array(12).fill(totalAllocatedCosts / 12)
              }
            }
          }
        };
      }
      return b;
    });
    
    setEnterpriseBudgets(updatedBudgets);
    console.log("Crop budget saved:", updatedBudgets.find(b => b.id === budget.id));
    alert("Changes saved successfully! Data will now reflect in Cash Flow and Financial Statements.");
  };

  // Handlers
  const updateProduction = (field, value) => {
    setProduction(prev => [{
      ...prev[0],
      [field]: Number(value) || 0
    }]);
  };

  const updateFertilizer = (id, field, value) => {
    setFertilizers(prev => prev.map(fert => 
      fert.id === id ? { ...fert, [field]: Number(value) || 0 } : fert
    ));
  };

  const updatePreHarvestCost = (id, field, value) => {
    setPreHarvestCosts(prev => prev.map(cost => 
      cost.id === id ? { ...cost, [field]: typeof value === 'number' ? value : value } : cost
    ));
  };

  const updateHarvestCost = (id, field, value) => {
    setHarvestCosts(prev => prev.map(cost => 
      cost.id === id ? { ...cost, [field]: typeof value === 'number' ? value : value } : cost
    ));
  };

  const addPreHarvestCost = () => {
    const newId = `pre-${Date.now()}`;
    const newCost = {
      id: newId,
      name: "New Pre-harvest Cost",
      unit: "unit",
      pricePerUnit: 0,
      quantityPerHa: 0,
    };
    setPreHarvestCosts(prev => [...prev, newCost]);
  };

  const addHarvestCost = () => {
    const newId = `harvest-${Date.now()}`;
    const newCost = {
      id: newId,
      name: "New Harvest Cost",
      unit: "unit",
      pricePerUnit: 0,
      quantityPerHa: 0,
    };
    setHarvestCosts(prev => [...prev, newCost]);
  };

  const deletePreHarvestCost = (id) => {
    setPreHarvestCosts(prev => prev.filter(cost => cost.id !== id));
  };

  const deleteHarvestCost = (id) => {
    setHarvestCosts(prev => prev.filter(cost => cost.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between">
        <Button onClick={() => console.log("Export PDF")}>
          <Download className="w-4 h-4 mr-2" /> Download PDF
        </Button>
        <Button onClick={saveToContext} variant="default">
          Save to Dashboard
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{budget.name} Enterprise Budget - {areaHa} Ha</CardTitle>
        </CardHeader>
        <CardContent>
          {/* GROSS PRODUCTION VALUE */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-3">GROSS PRODUCTION VALUE</h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border p-2 text-left">Item</th>
                    <th className="border p-2 text-left">Unit</th>
                    <th className="border p-2 text-left">Price/unit</th>
                    <th className="border p-2 text-left">Quantity/ha</th>
                    <th className="border p-2 text-left">Value/Ha</th>
                    <th className="border p-2 text-left">Total Value</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border p-2 font-medium">{mainProduction.name}</td>
                    <td className="border p-2">{mainProduction.unit}</td>
                    <td className="border p-2">
                      <Input
                        type="number"
                        value={mainProduction.pricePerUnit}
                        onChange={(e) => updateProduction("pricePerUnit", e.target.value)}
                        className="w-24"
                      />
                    </td>
                    <td className="border p-2">
                      <Input
                        type="number"
                        value={mainProduction.quantityPerHa}
                        onChange={(e) => updateProduction("quantityPerHa", e.target.value)}
                        className="w-20"
                      />
                    </td>
                    <td className="border p-2 font-semibold">{safeFmt(valuePerHa)}</td>
                    <td className="border p-2 font-semibold">{safeFmt(totalProductionValue)}</td>
                  </tr>
                  <tr className="bg-green-50">
                    <td className="border p-2 font-bold" colSpan={5}>GROSS PRODUCTION VALUE</td>
                    <td className="border p-2 font-bold">{safeFmt(totalProductionValue)}</td>
                  </tr>
                  <tr>
                    <td className="border p-2">Residue for livestock</td>
                    <td className="border p-2">R1 000</td>
                    <td className="border p-2">{mainProduction.quantityPerHa}</td>
                    <td className="border p-2 font-semibold">{safeFmt(residueValuePerHa)}</td>
                    <td className="border p-2 font-semibold">{safeFmt(totalResidueValue)}</td>
                  </tr>
                  <tr className="bg-green-100">
                    <td className="border p-2 font-bold" colSpan={5}>Total gross production value</td>
                    <td className="border p-2 font-bold">{safeFmt(totalGrossProductionValue)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* ALLOCATED COST */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-3">ALLOCATED COST</h3>
            
            {/* Pre-harvested costs */}
            <div className="mb-4">
              <h4 className="font-medium mb-2">Pre-harvested costs</h4>
              
              {/* Fertilizers */}
              <h5 className="font-medium mb-1">Fertiliser</h5>
              <div className="overflow-x-auto mb-3">
                <table className="w-full border-collapse border">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="border p-2 text-left">Item</th>
                      <th className="border p-2 text-left">Unit</th>
                      <th className="border p-2 text-left">Price/unit</th>
                      <th className="border p-2 text-left">Quantity/ha</th>
                      <th className="border p-2 text-left">Value/Ha</th>
                      <th className="border p-2 text-left">Total Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fertilizerCosts.map((fert) => (
                      <tr key={fert.id}>
                        <td className="border p-2">{fert.name}</td>
                        <td className="border p-2">{fert.unit}</td>
                        <td className="border p-2">
                          <Input
                            type="number"
                            value={fert.pricePerUnit}
                            onChange={(e) => updateFertilizer(fert.id, "pricePerUnit", e.target.value)}
                            className="w-20"
                          />
                        </td>
                        <td className="border p-2">
                          <Input
                            type="number"
                            value={fert.quantityPerHa}
                            onChange={(e) => updateFertilizer(fert.id, "quantityPerHa", e.target.value)}
                            className="w-20"
                          />
                        </td>
                        <td className="border p-2">{safeFmt(fert.valuePerHa)}</td>
                        <td className="border p-2">{safeFmt(fert.totalValue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Other Pre-harvest costs */}
              <h5 className="font-medium mb-1">Other Pre-harvest costs</h5>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="border p-2 text-left">Item</th>
                      <th className="border p-2 text-left">Unit</th>
                      <th className="border p-2 text-left">Price/unit</th>
                      <th className="border p-2 text-left">Quantity/ha</th>
                      <th className="border p-2 text-left">Value/Ha</th>
                      <th className="border p-2 text-left">Total Value</th>
                      <th className="border p-2 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preHarvestItems.map((cost) => (
                      <tr key={cost.id}>
                        <td className="border p-2">
                          <Input
                            value={cost.name}
                            onChange={(e) => updatePreHarvestCost(cost.id, "name", e.target.value)}
                            className="w-32"
                          />
                        </td>
                        <td className="border p-2">
                          <Input
                            value={cost.unit}
                            onChange={(e) => updatePreHarvestCost(cost.id, "unit", e.target.value)}
                            className="w-20"
                          />
                        </td>
                        <td className="border p-2">
                          <Input
                            type="number"
                            value={cost.pricePerUnit}
                            onChange={(e) => updatePreHarvestCost(cost.id, "pricePerUnit", e.target.value)}
                            className="w-20"
                          />
                        </td>
                        <td className="border p-2">
                          <Input
                            type="number"
                            value={cost.quantityPerHa}
                            onChange={(e) => updatePreHarvestCost(cost.id, "quantityPerHa", e.target.value)}
                            className="w-20"
                          />
                        </td>
                        <td className="border p-2">{safeFmt(cost.valuePerHa)}</td>
                        <td className="border p-2">{safeFmt(cost.totalValue)}</td>
                        <td className="border p-2">
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => deletePreHarvestCost(cost.id)}
                          >
                            <Trash className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={6} className="border p-2">
                        <Button onClick={addPreHarvestCost} variant="outline" size="sm">
                          <Plus className="w-4 h-4 mr-2" /> Add Pre-harvest Cost
                        </Button>
                      </td>
                    </tr>
                    <tr className="bg-gray-100">
                      <td className="border p-2 font-bold" colSpan={5}>Total pre harvesting costs</td>
                      <td className="border p-2 font-bold">{safeFmt(totalPreHarvestCosts)}</td>
                      <td className="border p-2"></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Harvesting cost */}
            <div className="mb-4">
              <h4 className="font-medium mb-2">Harvesting cost</h4>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="border p-2 text-left">Item</th>
                      <th className="border p-2 text-left">Unit</th>
                      <th className="border p-2 text-left">Price/unit</th>
                      <th className="border p-2 text-left">Quantity/ha</th>
                      <th className="border p-2 text-left">Value/Ha</th>
                      <th className="border p-2 text-left">Total Value</th>
                      <th className="border p-2 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {harvestItems.map((cost) => (
                      <tr key={cost.id}>
                        <td className="border p-2">
                          <Input
                            value={cost.name}
                            onChange={(e) => updateHarvestCost(cost.id, "name", e.target.value)}
                            className="w-40"
                          />
                        </td>
                        <td className="border p-2">
                          <Input
                            value={cost.unit}
                            onChange={(e) => updateHarvestCost(cost.id, "unit", e.target.value)}
                            className="w-20"
                          />
                        </td>
                        <td className="border p-2">
                          <Input
                            type="number"
                            value={cost.pricePerUnit}
                            onChange={(e) => updateHarvestCost(cost.id, "pricePerUnit", e.target.value)}
                            className="w-20"
                          />
                        </td>
                        <td className="border p-2">
                          <Input
                            type="number"
                            value={cost.quantityPerHa}
                            onChange={(e) => updateHarvestCost(cost.id, "quantityPerHa", e.target.value)}
                            className="w-20"
                          />
                        </td>
                        <td className="border p-2">{safeFmt(cost.valuePerHa)}</td>
                        <td className="border p-2">{safeFmt(cost.totalValue)}</td>
                        <td className="border p-2">
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => deleteHarvestCost(cost.id)}
                          >
                            <Trash className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={6} className="border p-2">
                        <Button onClick={addHarvestCost} variant="outline" size="sm">
                          <Plus className="w-4 h-4 mr-2" /> Add Harvest Cost
                        </Button>
                      </td>
                    </tr>
                    <tr className="bg-gray-100">
                      <td className="border p-2 font-bold" colSpan={5}>Total harvesting cost</td>
                      <td className="border p-2 font-bold">{safeFmt(totalHarvestCosts)}</td>
                      <td className="border p-2"></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Total allocated costs */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border">
                <tbody>
                  <tr className="bg-green-100">
                    <td className="border p-2 font-bold" colSpan={5}>Total allocated costs</td>
                    <td className="border p-2 font-bold">{safeFmt(totalAllocatedCosts)}</td>
                  </tr>
                  <tr>
                    <td className="border p-2" colSpan={5}>Total allocated costs per ha</td>
                    <td className="border p-2">{safeFmt(totalAllocatedCosts / areaHa)}</td>
                  </tr>
                  <tr>
                    <td className="border p-2" colSpan={5}>Total allocated costs per ton</td>
                    <td className="border p-2">{safeFmt(totalAllocatedCosts / (mainProduction.quantityPerHa * areaHa))}</td>
                  </tr>
                  <tr className="bg-green-50">
                    <td className="border p-2 font-bold" colSpan={5}>Margin above specified costs</td>
                    <td className="border p-2 font-bold">{safeFmt(marginAboveCosts)}</td>
                  </tr>
                  <tr>
                    <td className="border p-2" colSpan={5}>Margin above specified cost per ha</td>
                    <td className="border p-2">{safeFmt(marginAboveCosts / areaHa)}</td>
                  </tr>
                  <tr>
                    <td className="border p-2" colSpan={5}>Margin above specified cost per ton</td>
                    <td className="border p-2">{safeFmt(marginAboveCosts / (mainProduction.quantityPerHa * areaHa))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Break-even Analysis */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-3">Break-even Analysis</h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border">
                <tbody>
                  <tr>
                    <td className="border p-2">Break-even yield</td>
                    <td className="border p-2">ton/ha</td>
                    <td className="border p-2 font-semibold">{breakEvenYield.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td className="border p-2">Break-even price</td>
                    <td className="border p-2">R/ton</td>
                    <td className="border p-2 font-semibold">{safeFmt(breakEvenPrice)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border">
              <tbody>
                <tr>
                  <td className="border p-2">Total direct allocated costs</td>
                  <td className="border p-2 font-semibold">{safeFmt(totalAllocatedCosts)}</td>
                </tr>
                <tr>
                  <td className="border p-2">Gross production value</td>
                  <td className="border p-2 font-semibold">{safeFmt(totalGrossProductionValue)}</td>
                </tr>
                <tr>
                  <td className="border p-2">Production costs: GPV</td>
                  <td className="border p-2 font-semibold">{((totalAllocatedCosts / totalGrossProductionValue) * 100).toFixed(0)}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
