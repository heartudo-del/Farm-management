"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  BarChart3,
  Calculator,
  DollarSign,
  FileText,
  Home,
  Leaf,
  Package,
  PieChart,
  Sprout,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useBudgets } from "@/contexts/BudgetContext";
import LoanAmortization from "@/components/LoanAmortization";

const initialTotalSize = 5500;
const initialOddLots = 30;

const initialFarmData = {
  farmName: "GreenVelly",
  town: "Clarens",
  totalSize: initialTotalSize,
  annualRainfall: "650-800mm",
  landUse: {
    crops: [
      { id: "maize", name: "Maize", area: 510, type: "crop" },
      { id: "teff", name: "Teff", area: 154, type: "fodder" },
    ],
    oddLots: initialOddLots,
  },
  assets: {
    fixedAssets: 36000000,
    mediumAssets: 15900000,
    operationalAssets: 5890000,
  },
  liabilities: {
    longTerm: 2000000,
    mediumTerm: 1000000,
    overdraft: 500000,
  },
};

export default function FarmDashboard() {
  const [farmData, setFarmData] = useState(initialFarmData);

  const {
    grazingCapacity,
    setGrazingCapacity,
    setEnterpriseBudgets,
    setNaturalPastureArea,
  } = useBudgets();

  const totalAssets =
    farmData.assets.fixedAssets +
    farmData.assets.mediumAssets +
    farmData.assets.operationalAssets;
  const totalLiabilities =
    farmData.liabilities.longTerm +
    farmData.liabilities.mediumTerm +
    farmData.liabilities.overdraft;
  const netWorth = totalAssets - totalLiabilities;

  // --- CALCULATE NATURAL PASTURE ---
  const naturalPasture = farmData.totalSize -
    farmData.landUse.crops.reduce((sum, c) => sum + c.area, 0) -
    farmData.landUse.oddLots;

  // --- SYNC enterpriseBudgets WITH LAND USE ---
  useEffect(() => {
    setNaturalPastureArea(naturalPasture);
    setEnterpriseBudgets((prev) => {
      // Keep any non-land enterprises (like livestock)
      const nonLand = prev.filter((e) => e.type === "livestock");

      // Rebuild crops/fodder from farmData
      const landEnterprises = farmData.landUse.crops.map((c) => ({
        id: c.id,
        name: c.name,
        type: c.type,
        data: { areaHa: c.area },
      }));

      return [...nonLand, ...landEnterprises];
    });
  }, [farmData.landUse, setEnterpriseBudgets]);

  const handleCropChange = (id: string, value: string) => {
    const numericValue = Number(value) || 0;
    setFarmData((prev) => ({
      ...prev,
      landUse: {
        ...prev.landUse,
        crops: prev.landUse.crops.map((c) =>
          c.id === id ? { ...c, area: numericValue } : c
        ),
      },
    }));
  };

  const handleOddLotsChange = (value: string) => {
    setFarmData((prev) => ({
      ...prev,
      landUse: { ...prev.landUse, oddLots: Number(value) || 0 },
    }));
  };

  const handleTotalSizeChange = (value: string) => {
    setFarmData((prev) => ({
      ...prev,
      totalSize: Number(value) || 0,
    }));
  };

  const navigationItems = [
    {
      id: "enterprises",
      label: "Enterprise Budgets",
      icon: Calculator,
      href: "/enterprise-budgets",
      description: "Detailed budgets for crops and livestock",
    },
    {
      id: "inventory",
      label: "Inventory Management",
      icon: Package,
      href: "/inventory",
      description: "Track farm inputs and outputs",
    },
    {
      id: "fodder-flow",
      label: "Fodder Flow Plan",
      icon: Leaf,
      href: "/fodder-flow-plan",
      description: "Plan seasonal camp rotation and feed",
    },
    {
      id: "cashflow",
      label: "Cash Flow",
      icon: TrendingUp,
      href: "/cash-flow",
      description: "Monthly and annual cash flow analysis",
    },
    {
      id: "statements",
      label: "Financial Statements",
      icon: FileText,
      href: "/financial-statements",
      description: "Income statements and balance sheets",
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 bg-primary rounded-lg">
                <Sprout className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">
                  Farm Management System
                </h1>
                <p className="text-sm text-muted-foreground">
                  {farmData.farmName} - {farmData.town}
                </p>
              </div>
            </div>
            <Badge variant="secondary" className="text-sm">
              {farmData.totalSize.toLocaleString()} ha
            </Badge>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-6 py-6 space-y-6">
        {/* --- SUMMARY CARDS --- */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Assets</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                R{(totalAssets / 1000000).toFixed(1)}M
              </div>
              <p className="text-xs text-muted-foreground">
                Fixed + Medium + Operational
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Net Worth</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                R{(netWorth / 1000000).toFixed(1)}M
              </div>
              <p className="text-xs text-muted-foreground">Assets - Liabilities</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Farm Size</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {farmData.totalSize.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">Hectares</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Enterprises</CardTitle>
              <PieChart className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{navigationItems.length}</div>
              <p className="text-xs text-muted-foreground">Active modules</p>
            </CardContent>
          </Card>
        </div>

        {/* --- FARM INFO --- */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Home className="w-5 h-5" />
              Farm Information
            </CardTitle>
            <CardDescription>
              Basic farm details and land allocation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Farm Name</Label>
                <Input
                  value={farmData.farmName}
                  onChange={(e) =>
                    setFarmData({ ...farmData, farmName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Town</Label>
                <Input
                  value={farmData.town}
                  onChange={(e) =>
                    setFarmData({ ...farmData, town: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="totalSize">Total Farm Size (ha)</Label>
                <Input
                  id="totalSize"
                  type="number"
                  value={farmData.totalSize}
                  onChange={(e) => handleTotalSizeChange(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="grazingCapacity">Grazing Capacity (ha/LSU)</Label>
                <Input
                  id="grazingCapacity"
                  type="number"
                  value={grazingCapacity}
                  onChange={(e) => setGrazingCapacity(Number(e.target.value))}
                />
              </div>
              <div className="space-y-2">
                <Label>Annual Rainfall</Label>
                <Input
                  value={farmData.annualRainfall}
                  onChange={(e) =>
                    setFarmData({ ...farmData, annualRainfall: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-lg font-semibold">Land Use Allocation</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {farmData.landUse.crops.map((crop) => (
                  <div key={crop.id} className="space-y-2">
                    <Label htmlFor={crop.id}>{crop.name} (ha)</Label>
                    <Input
                      id={crop.id}
                      type="number"
                      value={crop.area}
                      onChange={(e) =>
                        handleCropChange(crop.id, e.target.value)
                      }
                    />
                  </div>
                ))}
                <div className="space-y-2">
                  <Label htmlFor="oddLots">Odd Lots (ha)</Label>
                  <Input
                    id="oddLots"
                    type="number"
                    value={farmData.landUse.oddLots}
                    onChange={(e) => handleOddLotsChange(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Recommended: 20-50 ha
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="naturalPasture">Natural Pasture (ha)</Label>
                  <Input
                    id="naturalPasture"
                    type="number"
                    value={naturalPasture}
                    readOnly
                    disabled
                    className="bg-muted/50 font-bold"
                  />
                  <p className="text-xs text-muted-foreground">
                    Calculated automatically
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* --- LOAN AMORTIZATION SCHEDULE --- */}
        <LoanAmortization />

        {/* --- MODULE LINKS --- */}
        <Card>
          <CardHeader>
            <CardTitle>Farm Management Reports</CardTitle>
            <CardDescription>
              Access detailed reports and analysis tools
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {navigationItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.id} href={item.href}>
                    <Card className="hover:shadow-md transition-shadow cursor-pointer">
                      <CardHeader className="pb-3">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-10 h-10 bg-primary/10 rounded-lg">
                            <Icon className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            <CardTitle className="text-base">{item.label}</CardTitle>
                            <CardDescription className="text-sm">
                              {item.description}
                            </CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
