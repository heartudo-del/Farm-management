"use client"

import { useState } from "react";
import { useBudgets } from "@/contexts/BudgetContext"; // Use the shared context
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calculator, Wheat, Beef, Plus } from "lucide-react";
import { useRouter } from 'next/navigation';

export default function EnterpriseBudgetsDashboard() {
  const { enterpriseBudgets, setEnterpriseBudgets } = useBudgets();
  const router = useRouter();

  const addBudget = (type) => {
    const name = window.prompt(`Enter a name for the new ${type} budget:`);
    if (!name) return;

    let templateData = {};
    if(type === 'crop') templateData = { name, type: 'crop', area: 100, grossProduction: {}, directlyAllocatedCosts: { preHarvestCosts: {}, harvestingCosts: {} } };
    if(type === 'fodder') templateData = { name, type: 'fodder', area: 50, grossProduction: {}, directlyAllocatedCosts: { preHarvestCosts: {}, harvestingCosts: {} } };
    if(type === 'livestock') templateData = { name, type: 'livestock', openingStock: {}, grossProduction: { tradeIncome: {} }, directAllocatableCosts: {} };

    const newBudget = {
      id: `${type}_${Date.now()}`,
      name,
      type,
      data: templateData,
    };
    setEnterpriseBudgets(prev => [...prev, newBudget]);
    // Redirect to the newly created budget page
    router.push(`/enterprise-budgets/${type}/${newBudget.id}`);
  };

  const cropBudgets = enterpriseBudgets.filter(b => b.type === 'crop');
  const fodderBudgets = enterpriseBudgets.filter(b => b.type === 'fodder');
  const livestockBudgets = enterpriseBudgets.filter(b => b.type === 'livestock');

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 bg-primary rounded-lg"><Calculator className="w-6 h-6 text-primary-foreground" /></div>
            <div><h1 className="text-xl font-semibold text-foreground">Enterprise Budgets</h1><p className="text-sm text-muted-foreground">Select a budget to view or edit.</p></div>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-6 py-6 space-y-8">
        <section>
          <div className="flex justify-between items-center mb-4"><h2 className="text-2xl font-bold">Crop Budgets</h2><Button onClick={() => addBudget('crop')}><Plus className="w-4 h-4 mr-2" />Add Crop Budget</Button></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {cropBudgets.map(budget => (<Link href={`/enterprise-budgets/crop/${budget.id}`} key={budget.id}><Card className="hover:border-primary transition-colors"><CardHeader><CardTitle className="flex items-center gap-2"><Wheat className="w-5 h-5 text-primary"/>{budget.name}</CardTitle></CardHeader></Card></Link>))}
            {cropBudgets.length === 0 && <p className="text-muted-foreground">No crop budgets created.</p>}
          </div>
        </section>
        <section>
          <div className="flex justify-between items-center mb-4"><h2 className="text-2xl font-bold">Fodder Budgets</h2><Button onClick={() => addBudget('fodder')}><Plus className="w-4 h-4 mr-2" />Add Fodder Budget</Button></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {fodderBudgets.map(budget => (<Link href={`/enterprise-budgets/fodder/${budget.id}`} key={budget.id}><Card className="hover:border-primary transition-colors"><CardHeader><CardTitle className="flex items-center gap-2"><Wheat className="w-5 h-5 text-primary"/>{budget.name}</CardTitle></CardHeader></Card></Link>))}
            {fodderBudgets.length === 0 && <p className="text-muted-foreground">No fodder budgets created.</p>}
          </div>
        </section>
        <section>
          <div className="flex justify-between items-center mb-4"><h2 className="text-2xl font-bold">Livestock Budgets</h2><Button onClick={() => addBudget('livestock')}><Plus className="w-4 h-4 mr-2" />Add Livestock Budget</Button></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {livestockBudgets.map(budget => (<Link href={`/enterprise-budgets/livestock/${budget.id}`} key={budget.id}><Card className="hover:border-primary transition-colors"><CardHeader><CardTitle className="flex items-center gap-2"><Beef className="w-5 h-5 text-primary"/>{budget.name}</CardTitle></CardHeader></Card></Link>))}
            {livestockBudgets.length === 0 && <p className="text-muted-foreground">No livestock budgets created.</p>}
          </div>
        </section>
      </main>
    </div>
  );
}
