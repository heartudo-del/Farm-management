"use client";

import { useState } from "react";
import { useBudgets } from "@/contexts/BudgetContext";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2, DollarSign } from "lucide-react";

interface Loan {
  id: string;
  name: string;
  amount: number;
  interestRate: number;
  termYears: number;
  type: "short" | "medium" | "long";
}

const formatCurrency = (value: number) =>
  `R ${value.toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Calculate annual payment using amortization formula
const calculateAnnualPayment = (principal: number, rate: number, years: number): number => {
  if (rate === 0) return principal / years;
  const monthlyRate = rate / 100 / 12;
  const numPayments = years * 12;
  const monthlyPayment = (principal * monthlyRate * Math.pow(1 + monthlyRate, numPayments)) /
    (Math.pow(1 + monthlyRate, numPayments) - 1);
  return monthlyPayment * 12;
};

// Calculate annual interest portion
const calculateAnnualInterest = (principal: number, rate: number): number => {
  return principal * (rate / 100);
};

export default function LoanAmortization() {
  const { loans, setLoans } = useBudgets();
  
  const [newLoan, setNewLoan] = useState<Loan>({
    id: "",
    name: "",
    amount: 0,
    interestRate: 0,
    termYears: 0,
    type: "medium",
  });

  const addLoan = () => {
    if (!newLoan.name || newLoan.amount <= 0 || newLoan.termYears <= 0) {
      alert("Please fill in all loan fields with valid values");
      return;
    }

    const loan: Loan = {
      ...newLoan,
      id: `loan-${Date.now()}`,
    };

    setLoans([...loans, loan]);
    
    // Reset form
    setNewLoan({
      id: "",
      name: "",
      amount: 0,
      interestRate: 0,
      termYears: 0,
      type: "medium",
    });
  };

  const deleteLoan = (id: string) => {
    if (confirm("Are you sure you want to delete this loan?")) {
      setLoans(loans.filter((l: Loan) => l.id !== id));
    }
  };

  const updateLoan = (id: string, field: keyof Loan, value: any) => {
    setLoans(loans.map((l: Loan) => 
      l.id === id ? { ...l, [field]: value } : l
    ));
  };

  // Calculate totals
  const totalAnnualPayment = loans.reduce((sum: number, loan: Loan) => 
    sum + calculateAnnualPayment(loan.amount, loan.interestRate, loan.termYears), 0
  );
  
  const totalAnnualInterest = loans.reduce((sum: number, loan: Loan) => 
    sum + calculateAnnualInterest(loan.amount, loan.interestRate), 0
  );

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-primary" />
          <CardTitle>Loan Amortization Schedule</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add New Loan Form */}
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 bg-gray-50 rounded-lg">
          <div>
            <Label htmlFor="loanName">Loan Name</Label>
            <Input
              id="loanName"
              placeholder="e.g., Tractor Loan"
              value={newLoan.name}
              onChange={(e) => setNewLoan({ ...newLoan, name: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="loanAmount">Amount (R)</Label>
            <Input
              id="loanAmount"
              type="number"
              placeholder="0"
              value={newLoan.amount || ""}
              onChange={(e) => setNewLoan({ ...newLoan, amount: Number(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label htmlFor="interestRate">Interest Rate (%)</Label>
            <Input
              id="interestRate"
              type="number"
              step="0.1"
              placeholder="0"
              value={newLoan.interestRate || ""}
              onChange={(e) => setNewLoan({ ...newLoan, interestRate: Number(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label htmlFor="termYears">Term (Years)</Label>
            <Input
              id="termYears"
              type="number"
              placeholder="0"
              value={newLoan.termYears || ""}
              onChange={(e) => setNewLoan({ ...newLoan, termYears: Number(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label htmlFor="loanType">Type</Label>
            <Select value={newLoan.type} onValueChange={(value: "short" | "medium" | "long") => setNewLoan({ ...newLoan, type: value })}>
              <SelectTrigger id="loanType">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="short">Short-term</SelectItem>
                <SelectItem value="medium">Medium-term</SelectItem>
                <SelectItem value="long">Long-term</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button onClick={addLoan} className="w-full">
              <Plus className="w-4 h-4 mr-2" /> Add Loan
            </Button>
          </div>
        </div>

        {/* Loans Table */}
        {loans.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Loan Name</TableHead>
                  <TableHead className="text-right">Principal</TableHead>
                  <TableHead className="text-right">Interest Rate</TableHead>
                  <TableHead className="text-right">Term (Years)</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Annual Payment</TableHead>
                  <TableHead className="text-right">Annual Interest</TableHead>
                  <TableHead className="text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loans.map((loan: Loan) => {
                  const annualPayment = calculateAnnualPayment(loan.amount, loan.interestRate, loan.termYears);
                  const annualInterest = calculateAnnualInterest(loan.amount, loan.interestRate);
                  
                  return (
                    <TableRow key={loan.id}>
                      <TableCell>
                        <Input
                          value={loan.name}
                          onChange={(e) => updateLoan(loan.id, "name", e.target.value)}
                          className="w-40"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          value={loan.amount}
                          onChange={(e) => updateLoan(loan.id, "amount", Number(e.target.value) || 0)}
                          className="w-32 text-right"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          step="0.1"
                          value={loan.interestRate}
                          onChange={(e) => updateLoan(loan.id, "interestRate", Number(e.target.value) || 0)}
                          className="w-20 text-right"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          value={loan.termYears}
                          onChange={(e) => updateLoan(loan.id, "termYears", Number(e.target.value) || 0)}
                          className="w-20 text-right"
                        />
                      </TableCell>
                      <TableCell>
                        <Select value={loan.type} onValueChange={(value: "short" | "medium" | "long") => updateLoan(loan.id, "type", value)}>
                          <SelectTrigger className="w-28">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="short">Short-term</SelectItem>
                            <SelectItem value="medium">Medium-term</SelectItem>
                            <SelectItem value="long">Long-term</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCurrency(annualPayment)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-red-600">
                        {formatCurrency(annualInterest)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => deleteLoan(loan.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                <TableRow className="bg-green-50 font-bold">
                  <TableCell colSpan={5}>TOTAL</TableCell>
                  <TableCell className="text-right">{formatCurrency(totalAnnualPayment)}</TableCell>
                  <TableCell className="text-right text-red-600">{formatCurrency(totalAnnualInterest)}</TableCell>
                  <TableCell></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <p>No loans added yet. Use the form above to add a loan.</p>
          </div>
        )}

        {/* Summary Information */}
        {loans.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-blue-50 rounded-lg">
            <div>
              <p className="text-sm text-muted-foreground">Total Annual Payment</p>
              <p className="text-2xl font-bold">{formatCurrency(totalAnnualPayment)}</p>
              <p className="text-xs text-muted-foreground">Monthly: {formatCurrency(totalAnnualPayment / 12)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Annual Interest</p>
              <p className="text-2xl font-bold text-red-600">{formatCurrency(totalAnnualInterest)}</p>
              <p className="text-xs text-muted-foreground">This feeds into Financial Statements</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Principal</p>
              <p className="text-2xl font-bold">{formatCurrency(loans.reduce((sum: number, l: Loan) => sum + l.amount, 0))}</p>
              <p className="text-xs text-muted-foreground">Shown on Balance Sheet</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
