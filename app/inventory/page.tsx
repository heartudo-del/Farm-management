"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

import {
  ArrowLeft,
  Download,
  Package,
  Plus,
  Trash2,
  Home,
  Tractor,
  Beef,
} from "lucide-react";

import { useBudgets } from "@/contexts/BudgetContext";

// --- INITIAL NON-SHARED INVENTORY (local only) ---
const initialOtherInventory = {
  fixedImprovements: [
    {
      id: "fi1",
      description: "Private Homes",
      area: 2,
      unit: "ha",
      totalValue: 1000000,
      expectedLifetime: 40,
    },
    {
      id: "fi2",
      description: "Workers Home",
      area: 1,
      unit: "ha",
      totalValue: 100000,
      expectedLifetime: 40,
    },
    {
      id: "fi3",
      description: "Barn/Farm Shed",
      area: 5,
      unit: "ha",
      totalValue: 1000000,
      expectedLifetime: 30,
    },
    {
      id: "fi4",
      description: "Fencing",
      area: 15,
      unit: "km",
      valuePerUnit: 37500,
      expectedLifetime: 15,
    },
  ],
  vehicles: [
    {
      id: "v1",
      description: "Bakkie, Toyota Hilux Single Cab",
      expectedLifetime: 5,
      number: 1,
      salvageValue: 49350,
      marketValue: 550980,
    },
  ],
  machinery: [
    {
      id: "m1",
      description: "John Deere Tractor 8R410 MFWD Cab",
      expectedLifetime: 10,
      number: 1,
      salvageValue: 857559,
      marketValue: 8575587,
    },
  ],
  farmImplements: [
    {
      id: "i1",
      description: "Planter (Row Crops), John Deere",
      expectedLifetime: 10,
      number: 1,
      salvageValue: 289000,
      marketValue: 2890000,
    },
  ],
};

export default function InventoryManagement() {
  const {
    farmSize,
    oddLotsHa,
    naturalPastureHa,
    camps,
    setCamps,
    livestock,
    smallLivestock,
    setLivestock,
    setSmallLivestock,
    enterpriseBudgets,
    currentLivestockType,
  } = useBudgets();

  const [otherInventory, setOtherInventory] = useState(() => {
    // Ensure all categories exist with default empty arrays if missing
    const safeInventory = { ...initialOtherInventory };
    const categories = ["fixedImprovements", "vehicles", "machinery", "farmImplements"];
    categories.forEach(category => {
      if (!safeInventory[category] || !Array.isArray(safeInventory[category])) {
        safeInventory[category] = [];
      }
    });
    return safeInventory;
  });
  
  const [activeTab, setActiveTab] = useState("land");

  // --- LAND ---
  const cropAndFodderLand = useMemo(() => {
    if (!enterpriseBudgets || !Array.isArray(enterpriseBudgets)) return [];
    return enterpriseBudgets
      .filter((b) => b.type === "crop" || b.type === "fodder")
      .map((b) => ({
        id: b.id,
        description: b.name,
        area: b.data?.areaHa || 0,
        category: b.type === "crop" ? "Arable Crop" : "Fodder",
        valuePerUnit: b.type === "crop" ? 20000 : 15000,
        totalValue:
          (b.data?.areaHa || 0) *
          (b.type === "crop" ? 20000 : 15000),
      }));
  }, [enterpriseBudgets]);

  const naturalVeld = useMemo(() => {
    if (!camps || !Array.isArray(camps)) return [];
    return camps.map((camp) => ({
      ...camp,
      valuePerUnit: 6000,
      totalValue: camp.area * 6000,
    }));
  }, [camps]);

  const landUsed = [...cropAndFodderLand, ...naturalVeld, {
    id: "oddLots",
    description: "Odd Lots",
    area: oddLotsHa || 0,
    category: "Miscellaneous",
    valuePerUnit: 10000,
    totalValue: (oddLotsHa || 0) * 10000,
  }];

  // --- LIVESTOCK ---
  const activeLivestock = currentLivestockType === "large" ? (livestock || []) : (smallLivestock || []);
  const setActiveLivestock =
    currentLivestockType === "large" ? setLivestock : setSmallLivestock;

  const totalLivestockValue = activeLivestock.reduce(
    (sum, item) => sum + (item.number || 0) * (item.valuePerUnit || 0),
    0
  );

  // --- FIXED IMPROVEMENTS / EQUIPMENT ---
  const processedData = useMemo(() => {
    // Ensure all categories exist
    const safeInventory = { ...otherInventory };
    const categories = ["fixedImprovements", "vehicles", "machinery", "farmImplements"];
    categories.forEach(category => {
      if (!safeInventory[category] || !Array.isArray(safeInventory[category])) {
        safeInventory[category] = [];
      }
    });

    const processed = { ...safeInventory };
    
    // Process fixed improvements
    processed.fixedImprovements = (processed.fixedImprovements || []).map((item) => {
      let totalValue = item.totalValue || 0;
      if (item.unit === "km" && item.area && item.valuePerUnit) {
        totalValue = item.area * item.valuePerUnit;
      }
      return {
        ...item,
        totalValue,
        annualDepreciation:
          totalValue && item.expectedLifetime
            ? totalValue / item.expectedLifetime
            : 0,
      };
    });
    
    // Process vehicles, machinery, farmImplements
    ["vehicles", "machinery", "farmImplements"].forEach((cat) => {
      processed[cat] = (processed[cat] || []).map((item) => ({
        ...item,
        totalValue: item.marketValue || 0,
        annualDepreciation:
          item.expectedLifetime > 0
            ? (item.marketValue - (item.salvageValue || 0)) /
              item.expectedLifetime
            : 0,
      }));
    });
    
    return processed;
  }, [otherInventory]);

  const totalLandValue = landUsed.reduce(
    (sum, item) => sum + (item.totalValue || 0),
    0
  );
  
  const totalEquipmentValue = ["vehicles", "machinery", "farmImplements"].reduce(
    (catSum, cat) =>
      catSum + (processedData[cat] || []).reduce((sum, item) => sum + (item.totalValue || 0), 0),
    0
  );

  // --- UPDATERS ---
  const updateCamp = (id, field, value) =>
    setCamps && setCamps((prev = []) =>
      prev.map((c) =>
        c.id === id ? { ...c, [field]: parseFloat(value) || 0 } : c
      )
    );

  const updateLivestockValue = (id, value) =>
    setActiveLivestock && setActiveLivestock((prev = []) =>
      prev.map((l) =>
        l.id === id ? { ...l, valuePerUnit: parseFloat(value) || 0 } : l
      )
    );

  const updateOtherItem = (category, id, field, value) => {
    const isNumeric = !["description", "unit"].includes(field);
    const parsedValue = isNumeric ? parseFloat(value) || 0 : value;
    
    setOtherInventory((prev) => {
      // Ensure category exists
      const safePrev = { ...prev };
      if (!safePrev[category] || !Array.isArray(safePrev[category])) {
        safePrev[category] = [];
      }
      
      return {
        ...safePrev,
        [category]: safePrev[category].map((item) =>
          item.id === id ? { ...item, [field]: parsedValue } : item
        ),
      };
    });
  };

  const addItem = (category) => {
    const newId = `${category}_${Math.random().toString(36).substr(2, 9)}`;
    let newItem;
    switch (category) {
      case "fixedImprovements":
        newItem = {
          id: newId,
          description: "New Improvement",
          area: 0,
          unit: "ha",
          totalValue: 0,
          expectedLifetime: 10,
        };
        break;
      case "vehicles":
        newItem = {
          id: newId,
          description: "New Vehicle",
          number: 1,
          marketValue: 0,
          salvageValue: 0,
          expectedLifetime: 5,
        };
        break;
      case "machinery":
        newItem = {
          id: newId,
          description: "New Machine",
          number: 1,
          marketValue: 0,
          salvageValue: 0,
          expectedLifetime: 10,
        };
        break;
      case "farmImplements":
        newItem = {
          id: newId,
          description: "New Implement",
          number: 1,
          marketValue: 0,
          salvageValue: 0,
          expectedLifetime: 10,
        };
        break;
      default:
        return;
    }
    
    setOtherInventory((prev) => {
      // Ensure category exists
      const safePrev = { ...prev };
      if (!safePrev[category] || !Array.isArray(safePrev[category])) {
        safePrev[category] = [];
      }
      
      return {
        ...safePrev,
        [category]: [...safePrev[category], newItem],
      };
    });
  };

  const removeItem = (category, id) => {
    if (confirm("Delete this item?")) {
      setOtherInventory((prev) => {
        // Ensure category exists
        const safePrev = { ...prev };
        if (!safePrev[category] || !Array.isArray(safePrev[category])) {
          safePrev[category] = [];
        }
        
        return {
          ...safePrev,
          [category]: safePrev[category].filter((item) => item.id !== id),
        };
      });
    }
  };

  // --- EXPORT TO PDF ---
  const handleExportPDF = () => {
    const doc = new jsPDF();
    doc.text("Farm Inventory Report", 14, 16);

    autoTable(doc, {
      startY: 24,
      head: [["Category", "Description", "Value"]],
      body: [
        ["Farm Size", `${farmSize || 0} ha`, ""],
        ["Natural Pasture", `${naturalPastureHa || 0} ha`, ""],
        ["Odd Lots", `${oddLotsHa || 0} ha`, ""],
        ["Total Land Value", "", `R${(totalLandValue || 0).toLocaleString()}`],
        ["Equipment Value", "", `R${(totalEquipmentValue || 0).toLocaleString()}`],
        ["Livestock Value", "", `R${(totalLivestockValue || 0).toLocaleString()}`],
      ],
    });

    doc.save("inventory-report.pdf");
  };

  // --- RENDER ---
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
            </Link>
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 bg-primary rounded-lg">
                <Package className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">
                  Farm Inventory
                </h1>
                <p className="text-sm text-muted-foreground">
                  Complete farm asset management
                </p>
              </div>
            </div>
          </div>
          <Button onClick={handleExportPDF}>
            <Download className="w-4 h-4 mr-2" />
            Export Report
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-6 py-6 space-y-6">
        {/* --- SUMMARY CARDS --- */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Farm Size</CardTitle>
              <Home className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {(farmSize || 0).toLocaleString()} ha
              </div>
              <p className="text-xs text-muted-foreground">
                Total size of the farm
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Land Value</CardTitle>
              <Home className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                R{((totalLandValue || 0) / 1_000_000).toFixed(2)}M
              </div>
              <p className="text-xs text-muted-foreground">
                Crop, fodder & grazing land
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Equipment Value</CardTitle>
              <Tractor className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                R{((totalEquipmentValue || 0) / 1_000_000).toFixed(2)}M
              </div>
              <p className="text-xs text-muted-foreground">
                Vehicles, machinery, implements
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Livestock Value</CardTitle>
              <Beef className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                R{((totalLivestockValue || 0) / 1_000_000).toFixed(2)}M
              </div>
              <p className="text-xs text-muted-foreground">
                {currentLivestockType === "large"
                  ? "Cattle herd value"
                  : "Sheep flock value"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* --- INVENTORY TABS --- */}
        <Card>
          <CardHeader>
            <CardTitle>Inventory Categories</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-6">
                <TabsTrigger value="land">Land</TabsTrigger>
                <TabsTrigger value="fixedImprovements">Improvements</TabsTrigger>
                <TabsTrigger value="livestock">Livestock</TabsTrigger>
                <TabsTrigger value="vehicles">Vehicles</TabsTrigger>
                <TabsTrigger value="machinery">Machinery</TabsTrigger>
                <TabsTrigger value="farmImplements">Implements</TabsTrigger>
              </TabsList>

              {/* LAND TAB */}
              <TabsContent value="land">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead>Area (ha)</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Value/ha (R)</TableHead>
                      <TableHead>Total Value (R)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {landUsed.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{item.description || item.name || "Unnamed"}</TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.area || 0}
                            onChange={(e) =>
                              updateCamp(item.id, "area", e.target.value)
                            }
                            disabled={item.category !== "Natural Veld"}
                          />
                        </TableCell>
                        <TableCell>{item.category || "Unknown"}</TableCell>
                        <TableCell>R{(item.valuePerUnit || 0).toLocaleString()}</TableCell>
                        <TableCell>R{(item.totalValue || 0).toLocaleString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TabsContent>

              {/* FIXED IMPROVEMENTS */}
              <TabsContent value="fixedImprovements">
                <div className="flex justify-between items-center my-2">
                  <h3 className="text-lg font-semibold">Fixed Improvements</h3>
                  <Button size="sm" onClick={() => addItem("fixedImprovements")}>
                    <Plus className="w-4 h-4 mr-2" /> Add
                  </Button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead>Size</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead>Total Value (R)</TableHead>
                      <TableHead>Lifetime (yrs)</TableHead>
                      <TableHead>Depreciation</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(processedData.fixedImprovements || []).map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Input
                            value={item.description || ""}
                            onChange={(e) =>
                              updateOtherItem(
                                "fixedImprovements",
                                item.id,
                                "description",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.area || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "fixedImprovements",
                                item.id,
                                "area",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={item.unit || ""}
                            onChange={(e) =>
                              updateOtherItem(
                                "fixedImprovements",
                                item.id,
                                "unit",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.totalValue || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "fixedImprovements",
                                item.id,
                                "totalValue",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.expectedLifetime || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "fixedImprovements",
                                item.id,
                                "expectedLifetime",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          R{(item.annualDepreciation || 0).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              removeItem("fixedImprovements", item.id)
                            }
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TabsContent>

              {/* LIVESTOCK */}
              <TabsContent value="livestock">
                <h3 className="text-lg font-semibold mb-2">
                  {currentLivestockType === "large"
                    ? "Cattle Herd"
                    : "Sheep Flock"}
                </h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead>Number</TableHead>
                      <TableHead>Value per Head (R)</TableHead>
                      <TableHead>Total Value (R)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(activeLivestock || []).map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{item.description || "Unnamed"}</TableCell>
                        <TableCell>{item.number || 0}</TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.valuePerUnit || 0}
                            onChange={(e) =>
                              updateLivestockValue(item.id, e.target.value)
                            }
                          />
                        </TableCell>
                        <TableCell>
                          R{((item.number || 0) * (item.valuePerUnit || 0)).toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TabsContent>

              {/* VEHICLES */}
              <TabsContent value="vehicles">
                <div className="flex justify-between items-center my-2">
                  <h3 className="text-lg font-semibold">Vehicles</h3>
                  <Button size="sm" onClick={() => addItem("vehicles")}>
                    <Plus className="w-4 h-4 mr-2" /> Add
                  </Button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead>Number</TableHead>
                      <TableHead>Market Value (R)</TableHead>
                      <TableHead>Salvage Value (R)</TableHead>
                      <TableHead>Lifetime (yrs)</TableHead>
                      <TableHead>Depreciation</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(processedData.vehicles || []).map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Input
                            value={item.description || ""}
                            onChange={(e) =>
                              updateOtherItem(
                                "vehicles",
                                item.id,
                                "description",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.number || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "vehicles",
                                item.id,
                                "number",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.marketValue || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "vehicles",
                                item.id,
                                "marketValue",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.salvageValue || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "vehicles",
                                item.id,
                                "salvageValue",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.expectedLifetime || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "vehicles",
                                item.id,
                                "expectedLifetime",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          R{(item.annualDepreciation || 0).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => removeItem("vehicles", item.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TabsContent>

              {/* MACHINERY */}
              <TabsContent value="machinery">
                <div className="flex justify-between items-center my-2">
                  <h3 className="text-lg font-semibold">Machinery</h3>
                  <Button size="sm" onClick={() => addItem("machinery")}>
                    <Plus className="w-4 h-4 mr-2" /> Add
                  </Button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead>Number</TableHead>
                      <TableHead>Market Value (R)</TableHead>
                      <TableHead>Salvage Value (R)</TableHead>
                      <TableHead>Lifetime (yrs)</TableHead>
                      <TableHead>Depreciation</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(processedData.machinery || []).map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Input
                            value={item.description || ""}
                            onChange={(e) =>
                              updateOtherItem(
                                "machinery",
                                item.id,
                                "description",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.number || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "machinery",
                                item.id,
                                "number",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.marketValue || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "machinery",
                                item.id,
                                "marketValue",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.salvageValue || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "machinery",
                                item.id,
                                "salvageValue",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.expectedLifetime || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "machinery",
                                item.id,
                                "expectedLifetime",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          R{(item.annualDepreciation || 0).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => removeItem("machinery", item.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TabsContent>

              {/* FARM IMPLEMENTS */}
              <TabsContent value="farmImplements">
                <div className="flex justify-between items-center my-2">
                  <h3 className="text-lg font-semibold">Farm Implements</h3>
                  <Button size="sm" onClick={() => addItem("farmImplements")}>
                    <Plus className="w-4 h-4 mr-2" /> Add
                  </Button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead>Number</TableHead>
                      <TableHead>Market Value (R)</TableHead>
                      <TableHead>Salvage Value (R)</TableHead>
                      <TableHead>Lifetime (yrs)</TableHead>
                      <TableHead>Depreciation</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(processedData.farmImplements || []).map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Input
                            value={item.description || ""}
                            onChange={(e) =>
                              updateOtherItem(
                                "farmImplements",
                                item.id,
                                "description",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.number || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "farmImplements",
                                item.id,
                                "number",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.marketValue || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "farmImplements",
                                item.id,
                                "marketValue",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.salvageValue || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "farmImplements",
                                item.id,
                                "salvageValue",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={item.expectedLifetime || 0}
                            onChange={(e) =>
                              updateOtherItem(
                                "farmImplements",
                                item.id,
                                "expectedLifetime",
                                e.target.value
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>
                          R{(item.annualDepreciation || 0).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              removeItem("farmImplements", item.id)
                            }
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
