"use client"

import { useState, useMemo, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, Trash2, Download } from "lucide-react"
import { Label } from "@/components/ui/label"

const initialFodderData = {
  cropName: "Teff",
  totalArea: 154,
  annualRainfall: "650-800mm",
  grossProduction: {
    yield: { unit: "ton", pricePerUnit: 3260, quantityPerHa: 5 },
  },
  preHarvestCosts: {
    seeds: { unit: "Kg", pricePerUnit: 26.5, quantityPerHa: 25 },
    npk: { unit: "Kg", pricePerUnit: 7.5, quantityPerHa: 250 },
    fuel: { unit: "litre", pricePerUnit: 22.11, quantityPerHa: 49.72 },
    repairsAndMaintenance: { unit: "R", pricePerUnit: 1500, quantityPerHa: 1 },
    seasonalLabour: { unit: "R/day", pricePerUnit: 0, quantityPerHa: 0 },
    atranex: { unit: "litre", pricePerUnit: 48, quantityPerHa: 1.5 },
    metaganGold: { unit: "litre", pricePerUnit: 212, quantityPerHa: 1.2 },
  },
  harvestCosts: {
    repairsAndMaintenance: { unit: "R", pricePerUnit: 1500, quantityPerHa: 1 },
    bailingTwine: { unit: "R/bale", pricePerUnit: 6.3, quantityPerHa: 74.7 },
    transport: { unit: "R/km", pricePerUnit: 40.0, quantityPerHa: 1 },
    fuel: { unit: "Litre", pricePerUnit: 22.11, quantityPerHa: 60 },
  },
  allocation: {
    cattle: { usePercentage: 50 },
  },
}

const formatCurrency = (value) => {
  if (value === null || value === undefined || isNaN(value)) return "0.00"
  return Number(value).toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function FodderBudget({ budget, setBudgets }) {
  const [budgetData, setBudgetData] = useState(() => {
    // Check if budget.data has actual content, otherwise use initial data
    if (budget.data && Object.keys(budget.data).length > 0) {
      return { ...initialFodderData, ...budget.data }
    }
    return initialFodderData
  })
  const reportRef = useRef(null)

  // Save changes to context with calculated values
  const saveToDashboard = () => {
    // Calculate totals for saving
    const totalGrossProductionValue = calculated.grossProductionValue;
    const totalAllocatedCosts = calculated.totalCosts;
    const marginAboveCosts = totalGrossProductionValue - totalAllocatedCosts;
    
    setBudgets((prev) => 
      prev.map((b) => 
        b.id === budget.id ? { 
          ...b, 
          data: {
            ...budgetData,
            // Add calculated values for cash flow and financial statements
            calculated: {
              totalGrossProductionValue,
              totalAllocatedCosts,
              marginAboveCosts,
              areaHa: budgetData.totalArea,
              // Monthly breakdown for cash flow (assuming even distribution)
              monthly: {
                income: Array(12).fill(totalGrossProductionValue / 12),
                costs: Array(12).fill(totalAllocatedCosts / 12)
              }
            }
          }
        } : b
      )
    )
    console.log("Fodder budget saved:", budgetData);
    alert("Changes saved to dashboard! Data will now reflect in Cash Flow and Financial Statements.")
  }

  const handleUpdate = (path, value) => {
    const keys = path.split(".")
    const newData = JSON.parse(JSON.stringify(budgetData))
    let current = newData
    for (let i = 0; i < keys.length - 1; i++) {
      if (!current[keys[i]]) current[keys[i]] = {}
      current = current[keys[i]]
    }
    const lastKey = keys[keys.length - 1]
    current[lastKey] = ["pricePerUnit", "quantityPerHa", "totalArea", "usePercentage"].includes(lastKey)
      ? Number.parseFloat(value) || 0
      : value
    setBudgetData(newData)
  }

  const handleItemUpdate = (category, key, field, value) => {
    handleUpdate(`${category}.${key}.${field}`, value)
  }

  const addItem = (category) => {
    const newKey = `custom_${Date.now()}`
    const newItem = { unit: "unit", pricePerUnit: 0, quantityPerHa: 0 }
    const newData = { 
      ...budgetData, 
      [category]: { 
        ...(budgetData[category] || {}), 
        [newKey]: newItem 
      } 
    }
    setBudgetData(newData)
  }

  const removeItem = (category, key) => {
    if (!budgetData[category]) return
    const { [key]: _, ...remainingItems } = budgetData[category]
    const newData = { ...budgetData, [category]: remainingItems }
    setBudgetData(newData)
  }

  const calculated = useMemo(() => {
    const { totalArea = 0 } = budgetData
    
    // Safe processSection function with null checks
    const processSection = (section) => {
      if (!section || typeof section !== 'object') return []
      return Object.entries(section).map(([key, item]) => {
        const pricePerUnit = Number(item?.pricePerUnit) || 0
        const quantityPerHa = Number(item?.quantityPerHa) || 0
        const valuePerHa = pricePerUnit * quantityPerHa
        const totalValue = valuePerHa * (Number(totalArea) || 0)
        return { 
          key, 
          unit: item?.unit || "unit",
          pricePerUnit,
          quantityPerHa,
          valuePerHa,
          totalValue 
        }
      })
    }

    // Safe data extraction with fallbacks
    const grossProduction = budgetData.grossProduction || {}
    const yieldData = grossProduction.yield || { unit: "ton", pricePerUnit: 0, quantityPerHa: 0 }
    
    const gpvData = {
      key: "yield",
      unit: yieldData.unit || "ton",
      pricePerUnit: Number(yieldData.pricePerUnit) || 0,
      quantityPerHa: Number(yieldData.quantityPerHa) || 0,
      valuePerHa: (Number(yieldData.pricePerUnit) || 0) * (Number(yieldData.quantityPerHa) || 0),
      totalValue: ((Number(yieldData.pricePerUnit) || 0) * (Number(yieldData.quantityPerHa) || 0)) * (Number(totalArea) || 0)
    }
    
    const preHarvestData = processSection(budgetData.preHarvestCosts || {})
    const harvestData = processSection(budgetData.harvestCosts || {})

    const totalAllocatedCost = [...preHarvestData, ...harvestData].reduce((sum, item) => sum + (Number(item.totalValue) || 0), 0)
    const totalAllocatedCostPerHa = Number(totalArea) > 0 ? totalAllocatedCost / Number(totalArea) : 0
    const totalYieldTons = Number(yieldData.quantityPerHa) || 0
    const totalAllocatedCostPerTon = totalYieldTons > 0 ? totalAllocatedCostPerHa / totalYieldTons : 0
    const gpvTotalValue = Number(gpvData.totalValue) || 0
    const productionRate = gpvTotalValue > 0 ? (totalAllocatedCost / gpvTotalValue) * 100 : 0
    const allocationPercentage = Number(budgetData.allocation?.cattle?.usePercentage) || 0
    const allocationAmount = gpvTotalValue * (allocationPercentage / 100)

    return {
      gpvData,
      preHarvestData,
      harvestData,
      totalAllocatedCost,
      totalAllocatedCostPerHa,
      totalAllocatedCostPerTon,
      productionRate,
      allocationAmount,
    }
  }, [budgetData])

  // Simple PDF export function using browser print
  const exportToPDF = () => {
    if (reportRef.current) {
      const printContent = reportRef.current.innerHTML
      const originalContent = document.body.innerHTML
      
      // Create a new window for printing
      const printWindow = window.open('', '_blank')
      printWindow.document.write(`
        <html>
          <head>
            <title>${budget.name || 'Fodder Budget'} - Fodder Budget</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 20px; }
              table { width: 100%; border-collapse: collapse; margin: 10px 0; }
              th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
              th { background-color: #f2f2f2; }
              .text-right { text-align: right; }
              .font-semibold { font-weight: 600; }
              .bg-muted { background-color: #f5f5f5; }
              .pl-8 { padding-left: 32px; }
              h3 { margin-top: 20px; }
            </style>
          </head>
          <body>
            ${printContent}
          </body>
        </html>
      `)
      printWindow.document.close()
      printWindow.focus()
      setTimeout(() => {
        printWindow.print()
        printWindow.close()
      }, 250)
    }
  }

  const CostTable = ({ title, category, data }) => (
    <>
      <TableRow className="bg-muted/50 font-semibold">
        <TableCell colSpan={7}>{title}</TableCell>
      </TableRow>
      {data && data.length > 0 ? (
        data.map(({ key, unit, pricePerUnit, quantityPerHa, valuePerHa, totalValue }) => (
          <TableRow key={key}>
            <TableCell className="font-medium capitalize pl-8">{key.replace(/([A-Z])/g, " $1").trim()}</TableCell>
            <TableCell>
              <Input
                value={unit || ""}
                onChange={(e) => handleItemUpdate(category, key, "unit", e.target.value)}
                className="w-20"
              />
            </TableCell>
            <TableCell>
              <Input
                type="number"
                value={pricePerUnit || 0}
                onChange={(e) => handleItemUpdate(category, key, "pricePerUnit", e.target.value)}
                className="w-24 text-right"
              />
            </TableCell>
            <TableCell>
              <Input
                type="number"
                value={quantityPerHa || 0}
                onChange={(e) => handleItemUpdate(category, key, "quantityPerHa", e.target.value)}
                className="w-24 text-right"
              />
            </TableCell>
            <TableCell className="text-right">R{formatCurrency(valuePerHa)}</TableCell>
            <TableCell className="text-right">R{formatCurrency(totalValue)}</TableCell>
            <TableCell>
              {key.startsWith("custom_") && (
                <Button variant="ghost" size="icon" onClick={() => removeItem(category, key)}>
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))
      ) : (
        <TableRow>
          <TableCell colSpan={7} className="text-center text-muted-foreground py-4">
            No items in this section
          </TableCell>
        </TableRow>
      )}
      <TableRow>
        <TableCell colSpan={7} className="pl-8">
          <Button variant="outline" size="sm" onClick={() => addItem(category)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Cost Item
          </Button>
        </TableCell>
      </TableRow>
    </>
  )

  return (
    <div className="space-y-6">
      <div className="flex justify-between">
        <Button onClick={saveToDashboard}>
          Save to Dashboard
        </Button>
        <Button onClick={exportToPDF}>
          <Download className="w-4 h-4 mr-2" /> Download PDF
        </Button>
      </div>

      <Card ref={reportRef}>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle>Fodder Enterprise Budget</CardTitle>
              <Input
                value={budgetData.cropName || ""}
                onChange={(e) => handleUpdate("cropName", e.target.value)}
                className="text-2xl font-bold border-0 p-0 h-auto mt-1"
              />
            </div>
            <div>
              <Label>Total Area (ha)</Label>
              <Input
                type="number"
                value={budgetData.totalArea || 0}
                onChange={(e) => handleUpdate("totalArea", e.target.value)}
                className="w-32 text-lg font-semibold"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Item</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Price/cost per unit</TableHead>
                <TableHead>Quantity/ha</TableHead>
                <TableHead className="text-right">Value/ha</TableHead>
                <TableHead className="text-right">Total value</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="bg-muted/50 font-semibold">
                <TableCell colSpan={7}>Yield</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium pl-8">Gross production value</TableCell>
                <TableCell>
                  <Input
                    value={calculated.gpvData.unit || ""}
                    onChange={(e) => handleItemUpdate("grossProduction", "yield", "unit", e.target.value)}
                    className="w-20"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={calculated.gpvData.pricePerUnit || 0}
                    onChange={(e) => handleItemUpdate("grossProduction", "yield", "pricePerUnit", e.target.value)}
                    className="w-24 text-right"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={calculated.gpvData.quantityPerHa || 0}
                    onChange={(e) => handleItemUpdate("grossProduction", "yield", "quantityPerHa", e.target.value)}
                    className="w-24 text-right"
                  />
                </TableCell>
                <TableCell className="text-right">R{formatCurrency(calculated.gpvData.valuePerHa)}</TableCell>
                <TableCell className="text-right">R{formatCurrency(calculated.gpvData.totalValue)}</TableCell>
                <TableCell></TableCell>
              </TableRow>

              <TableRow className="bg-muted/50 font-semibold">
                <TableCell colSpan={7}>Allocated cost</TableCell>
              </TableRow>
              <CostTable title="Pre-harvest cost" category="preHarvestCosts" data={calculated.preHarvestData} />
              <CostTable title="Harvest costs" category="harvestCosts" data={calculated.harvestData} />

              <TableRow className="border-t-2 font-bold">
                <TableCell>Total allocated cost</TableCell>
                <TableCell colSpan={4}></TableCell>
                <TableCell className="text-right">R{formatCurrency(calculated.totalAllocatedCost)}</TableCell>
                <TableCell></TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Total allocated cost per ha</TableCell>
                <TableCell colSpan={4}></TableCell>
                <TableCell className="text-right">R{formatCurrency(calculated.totalAllocatedCostPerHa)}</TableCell>
                <TableCell></TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Total allocated cost per ton</TableCell>
                <TableCell colSpan={4}></TableCell>
                <TableCell className="text-right">R{formatCurrency(calculated.totalAllocatedCostPerTon)}</TableCell>
                <TableCell></TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Production rate</TableCell>
                <TableCell colSpan={4}></TableCell>
                <TableCell className="text-right">{(calculated.productionRate || 0).toFixed(0)}%</TableCell>
                <TableCell></TableCell>
              </TableRow>
            </TableBody>
          </Table>

          <div className="mt-8">
            <h3 className="text-lg font-semibold mb-2">Allocation of fodder</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type of livestock</TableHead>
                  <TableHead>Use%</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>Cattle</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      value={budgetData.allocation?.cattle?.usePercentage || 0}
                      onChange={(e) => handleUpdate("allocation.cattle.usePercentage", e.target.value)}
                      className="w-24"
                    />
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    R{formatCurrency(calculated.allocationAmount)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
