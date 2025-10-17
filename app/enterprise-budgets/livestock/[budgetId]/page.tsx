"use client";

import { useParams } from "next/navigation";
import { useBudgets } from "@/contexts/BudgetContext";
import LivestockBudget from "@/app/enterprise-budgets/components/LivestockBudget";

/**
 * Page that displays a single livestock enterprise budget.
 * URL example:   /enterprise-budgets/livestock/beef-cattle
 *                └───┬───────┘           └─── budgetId (dynamic)
 */
export default function LivestockBudgetPage() {
  // ─────────────────────────────────────────────────────────────
  // Grab the dynamic part of the URL (e.g. "beef-cattle")
  // ─────────────────────────────────────────────────────────────
  const { budgetId } = useParams<{ budgetId: string }>();

  // Access the whole budgets array from the context
  const { enterpriseBudgets } = useBudgets();

  // Find the budget that matches the ID **and** is a livestock budget
  const budget = enterpriseBudgets.find(
    (b) => b.id === budgetId && b.type === "livestock"
  );

  // -----------------------------------------------------------------
  // If the ID is wrong (or the budget was deleted) we show a clear error
  // -----------------------------------------------------------------
  if (!budget) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="p-8 bg-white rounded shadow">
          <h1 className="text-xl font-bold text-red-600 mb-4">
            ⚠️ Livestock Budget Not Found
          </h1>
          <p className="text-gray-600">
            No livestock budget with the id <code className="bg-gray-100 p-1">{budgetId}</code>{" "}
            exists in the current context.
          </p>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------
  // Render the UI component, passing only the **budgetId**.
  // The component itself will read the budget from the context again,
  // which keeps the component isolated and easy to test.
  // ---------------------------------------------------------------
  return (
    <div className="min-h-screen bg-background">
      {/* ───── Header (you can replace with your own navigation) ───── */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold">{budget.name} – Livestock Budget</h1>
          {/* You could add a back‑link or breadcrumbs here */}
        </div>
      </header>

      {/* ───── Main content ───── */}
      <main className="container mx-auto px-6 py-6">
        {/* Pass only the id – LivestockBudget will look it up internally */}
        <LivestockBudget budgetId={budgetId} />
      </main>
    </div>
  );
}
