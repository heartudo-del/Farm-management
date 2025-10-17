"use client"

import { useState, useRef } from "react"
import { useBudgets } from "@/contexts/BudgetContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Download, FileText } from "lucide-react"
import Link from "next/link"
import html2canvas from "html2canvas"
import jsPDF from "jspdf"

export default function FinancialStatements() {
  const { enterpriseBudgets } = useBudgets()
  const [activeTab, setActiveTab] = useState("income")
  const pdfRef = useRef<HTMLDivElement>(null)

  const exportToPDF = async () => {
    if (!pdfRef.current) return
    const canvas = await html2canvas(pdfRef.current)
    const imgData = canvas.toDataURL("image/png")
    const pdf = new jsPDF("p", "mm", "a4")
    const imgProps = pdf.getImageProperties(imgData)
    const pdfWidth = pdf.internal.pageSize.getWidth()
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width
    pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight)
    pdf.save("financial-statements.pdf")
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-10 h-10 bg-primary rounded-lg">
                <FileText className="w-6 h-6 text-primary-foreground" />
              </div>
              <h1 className="text-xl font-semibold">Financial Statements</h1>
            </div>
          </div>
          <Button onClick={exportToPDF}>
            <Download className="w-4 h-4 mr-2" />
            Export Report
          </Button>
        </div>
      </header>

      {/* Report Content */}
      <main ref={pdfRef} className="container mx-auto px-6 py-6">
        <Card>
          <CardHeader>
            <CardTitle>Income Statement</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Here you will show computed values from enterpriseBudgets.</p>
            <pre>{JSON.stringify(enterpriseBudgets, null, 2)}</pre>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Balance Sheet</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Assets, liabilities, equity linked to your inventory and budgets.</p>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Financial Ratios</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Profitability, leverage, liquidity ratios here.</p>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
