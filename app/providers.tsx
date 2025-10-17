"use-client"; // This file is a Client Component

import { BudgetProvider } from "@/contexts/BudgetContext";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <BudgetProvider>
      {children}
    </BudgetProvider>
  );
}
