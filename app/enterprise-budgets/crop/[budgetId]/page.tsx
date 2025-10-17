"use client";

import { useParams } from "next/navigation";
import { useBudgets } from "@/contexts/BudgetContext";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import CropBudget from "@/app/enterprise-budgets/components/CropBudget"; // Adjust path as needed

export default function CropBudgetPage() {
  const { budgetId } = useParams<{ budgetId: string }>();
  const { enterpriseBudgets } = useBudgets();

  const budget = enterpriseBudgets.find((b: any) => b.id === budgetId);

  if (!budget) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <h1 className="text-2xl font-bold mb-4">Budget Not Found</h1>
        <Link href="/enterprise-budgets">
          <Button>Go Back to Budgets</Button>
        </Link>
      </div>
    );
  }

  // Update the enterprise name
  const updateName = (newName: string) => {
    const { setEnterpriseBudgets } = useBudgets();
    const updated = enterpriseBudgets.map((b) =>
      b.id === budget.id ? { ...b, name: newName } : b
    );
    setEnterpriseBudgets(updated);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4 flex justify-between">
          <Link href="/enterprise-budgets">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
          </Link>
          <input
            type="text"
            value={budget.name}
            onChange={(e) => updateName(e.target.value)}
            className="border rounded px-2 py-1 font-bold"
          />
        </div>
      </header>

      <main className="container mx-auto px-6 py-6">
        {/* Render the actual CropBudget component */}
        <CropBudget budgetId={budgetId} />
      </main>
    </div>
  );
}
