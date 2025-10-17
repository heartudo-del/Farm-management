"use client"

import { ReactNode } from "react"
import { BudgetProvider } from "@/contexts/BudgetContext"  // ✅ Correct import
import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function EnterpriseBudgetsLayout({ children }: { children: ReactNode }) {
  return (
    <BudgetProvider>
      <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-12 max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
          <Button variant="ghost" asChild>
            <Link href="/">Home</Link>
          </Button>
        </div>
      </header>
      {children}
    </BudgetProvider>
  )
}
