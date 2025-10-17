"use client"

import type React from "react"
import { createContext, useContext, useState, useEffect } from "react"

const initialEnterpriseBudgets = [
  {
    id: "maize",
    name: "Maize",
    type: "crop",
    data: {
      area: 510,
      expenses: [
        { id: "seed", name: "Seed", unit: "kg", price: 50, quantity: 25, category: "Pre-Harvest" },
        { id: "fertilizer", name: "Fertilizer", unit: "kg", price: 20, quantity: 100, category: "Pre-Harvest" },
        { id: "herbicide", name: "Herbicide", unit: "litre", price: 150, quantity: 10, category: "Pre-Harvest" },
        { id: "pesticide", name: "Pesticide", unit: "litre", price: 200, quantity: 8, category: "Pre-Harvest" },
        { id: "fuel", name: "Fuel", unit: "litre", price: 25, quantity: 100, category: "Pre-Harvest" },
        { id: "labour", name: "Labour", unit: "days", price: 200, quantity: 20, category: "Pre-Harvest" },
        { id: "bags", name: "Bags for Harvesting", unit: "bag", price: 15, quantity: 300, category: "Harvesting" },
        { id: "transport", name: "Transport", unit: "trip", price: 500, quantity: 10, category: "Harvesting" },
      ],
      revenue: {
        yieldPerHa: 5,
        pricePerTon: 3500,
        areaHa: 510,
      },
    },
  },
  {
    id: "teff",
    name: "Teff",
    type: "fodder",
    data: {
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
    },
  },
  {
    id: "beef-cattle",
    name: "Beef Cattle",
    type: "livestock",
    data: {
      openingStock: [
        { animal: "Cows", number: 588, unitValue: 20000, total: 11760000, lsu: 588 },
        { animal: "Bulls", number: 25, unitValue: 40000, total: 1000000, lsu: 25 },
        { animal: "Heifers", number: 150, unitValue: 15000, total: 2250000, lsu: 120 },
      ],
      purchases: [{ animal: "Bulls", number: 5, unitValue: 45000, total: 225000 }],
      closingStock: [
        { animal: "Cows", number: 600, unitValue: 20000, total: 12000000, lsu: 600 },
        { animal: "Bulls", number: 30, unitValue: 40000, total: 1200000, lsu: 30 },
        { animal: "Heifers", number: 160, unitValue: 15000, total: 2400000, lsu: 128 },
      ],
      grossProduction: [
        { item: "Weaner Sales", quantity: 200, price: 7500, value: 1500000 },
        { item: "Cull Cow Sales", quantity: 50, price: 18000, value: 900000 },
      ],
      capitalIncome: {
        "Government Subsidies": 50000,
        "Insurance Claims": 25000,
      },
      costs: {
        "Feed & Supplements": 450000,
        "Veterinary & Medicine": 120000,
        Labour: 300000,
        "Repairs & Maintenance": 80000,
        Transport: 60000,
      },
      incomeTax: 150000,
      totals: {
        "Total Opening Stock": 15010000,
        "Total Purchases": 225000,
        "Total Closing Stock": 15600000,
        "Total Gross Production": 2400000,
        "Total Capital Income": 75000,
        "Total Costs": 1010000,
        "Gross Margin": 1465000,
      },
    },
  },
]

const BudgetContext = createContext<any>(null)

export function BudgetProvider({ children }: { children: React.ReactNode }) {
  const load = (key: string, fallback: any) => {
    if (typeof window === "undefined") return fallback
    try {
      const val = localStorage.getItem(key)
      return val ? JSON.parse(val) : fallback
    } catch {
      return fallback
    }
  }

  const [enterpriseBudgets, setEnterpriseBudgets] = useState(() => {
    // Load from localStorage first, fallback to initial data
    const saved = load("enterpriseBudgets", initialEnterpriseBudgets)
    console.log("Loaded from localStorage:", saved);
    
    // Merge saved data with initial structure to ensure all budgets exist
    // But preserve any calculated values or user modifications
    const merged = initialEnterpriseBudgets.map(initialBudget => {
      const savedBudget = saved.find((b: any) => b.id === initialBudget.id)
      if (savedBudget) {
        // Preserve calculated values and user modifications
        const result = {
          ...initialBudget,
          ...savedBudget,
          data: {
            ...initialBudget.data,
            ...savedBudget.data
          }
        }
        console.log(`Merged budget ${initialBudget.id}:`, result);
        return result;
      }
      return initialBudget
    })
    
    // Add any new budgets that were created and saved
    const newBudgets = saved.filter((savedBudget: any) => 
      !initialEnterpriseBudgets.some(initial => initial.id === savedBudget.id)
    )
    
    const final = [...merged, ...newBudgets];
    console.log("Final enterprise budgets:", final);
    return final;
  })
  
  const [grazingCapacity, setGrazingCapacity] = useState(() => load("grazingCapacity", 5))
  const [naturalPastureArea, setNaturalPastureArea] = useState(() => load("naturalPastureArea", 0))
  
  // Loans array for loan management and amortization
  const [loans, setLoans] = useState(() => load("loans", []))

  useEffect(() => {
    console.log("Enterprise budgets updated:", enterpriseBudgets);
    localStorage.setItem("enterpriseBudgets", JSON.stringify(enterpriseBudgets))
  }, [enterpriseBudgets])

  useEffect(() => {
    localStorage.setItem("grazingCapacity", JSON.stringify(grazingCapacity))
  }, [grazingCapacity])

  useEffect(() => {
    localStorage.setItem("naturalPastureArea", JSON.stringify(naturalPastureArea))
  }, [naturalPastureArea])

  useEffect(() => {
    localStorage.setItem("loans", JSON.stringify(loans))
  }, [loans])

  return (
    <BudgetContext.Provider
      value={{
        enterpriseBudgets,
        setEnterpriseBudgets,
        grazingCapacity,
        setGrazingCapacity,
        naturalPastureArea,
        setNaturalPastureArea,
        loans,
        setLoans,
      }}
    >
      {children}
    </BudgetContext.Provider>
  )
}

export function useBudgets() {
  const ctx = useContext(BudgetContext)
  if (!ctx) throw new Error("useBudgets must be used inside BudgetProvider")
  return ctx
}
