"use client"

import { useParams } from 'next/navigation'
import { useBudgets } from '@/contexts/BudgetContext'
import FodderBudget from '../../components/FodderBudget' // This line should now work
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ArrowLeft, Calculator, Download } from 'lucide-react'

export default function FodderBudgetPage() {
  const params = useParams();
  const { enterpriseBudgets, setEnterpriseBudgets } = useBudgets();
  
  const budget = enterpriseBudgets.find(b => b.id === params.budgetId);

  if (!budget) {
    return (
        <div className="flex flex-col items-center justify-center min-h-screen">
            <h1 className="text-2xl font-bold mb-4">Loading or Budget Not Found...</h1>
            <Link href="/enterprise-budgets">
                <Button>Go Back to Budgets</Button>
            </Link>
        </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
           <div className="flex items-center gap-3">
              <Link href="/enterprise-budgets"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-2" />Back to Budgets</Button></Link>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 bg-primary rounded-lg"><Calculator className="w-6 h-6 text-primary-foreground" /></div>
                <div>
                  <h1 className="text-xl font-semibold text-foreground">{budget.name}</h1>
                  <p className="text-sm text-muted-foreground">Fodder enterprise budget</p>
                </div>
              </div>
            </div>
            <Button><Download className="w-4 h-4 mr-2" />Export Report</Button>
        </div>
      </header>
      <main className="container mx-auto px-6 py-6">
        <FodderBudget budget={budget} setBudgets={setEnterpriseBudgets} />
      </main>
    </div>
  );
}
