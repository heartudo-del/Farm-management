"use client"

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Leaf, Edit, Trash2, PlusCircle, Download } from 'lucide-react';

// --- DATA SIMULATION & CONFIGURATION ---
const fodderProducedTons = 770; 
const licksAvailableKg = 6000;
const concentrateAvailableKg = 5600;
const totalNaturalPastureHa = 4806;

const initialCampsData = [
  { id: 'camp1', name: 'River Camp', sizeHa: 340, rating: 5 },
  { id: 'camp2', name: 'Hillside A', sizeHa: 540, rating: 4 },
  { id: 'camp3', name: 'Hillside B', sizeHa: 540, rating: 3 },
  { id: 'camp4', name: 'South Paddock', sizeHa: 810, rating: 4 },
  { id: 'camp5', name: 'North Paddock', sizeHa: 810, rating: 3 },
  { id: 'camp6', name: 'Fallow Field', sizeHa: 270, rating: 1 },
  { id: 'camp7', name: 'Calving Camp', sizeHa: 200, rating: 5 },
  { id: 'camp8', name: 'Weaning Pen', sizeHa: 170, rating: 2 },
  { id: 'camp9', name: 'East Ridge', sizeHa: 606, rating: 3 },
  { id: 'camp10', name: 'West Valley', sizeHa: 520, rating: 4 },
];

const initialLivestockGroups = [
  { id: 'herd1', name: 'Main Cow Herd' },
  { id: 'herd2', name: 'Replacement Heifers' },
  { id: 'herd3', name: 'Bulls' },
];

const baseStockingRatePerHa = 0.2; 
const ratingMultipliers = { 1: 0.4, 2: 0.7, 3: 1.0, 4: 1.2, 5: 1.5 };

const calculateCapacity = (camp) => Math.floor(camp.sizeHa * baseStockingRatePerHa * (ratingMultipliers[camp.rating] || 1.0));

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const winterMonths = ['Jun', 'Jul', 'Aug', 'Sep'];

export default function FodderFlowPlanPage() {
  const [camps, setCamps] = useState(initialCampsData);
  const [livestockGroups] = useState(initialLivestockGroups);
  const [plan, setPlan] = useState({});
  // NEW STATE to hold the user's manual allocations
  const [manualAllocations, setManualAllocations] = useState({});

  const currentTotalCampSize = useMemo(() => camps.reduce((sum, camp) => sum + camp.sizeHa, 0), [camps]);

  const handleCampUpdate = (campId, field, value) => setCamps(p => p.map(c => c.id === campId ? { ...c, [field]: value } : c));
  
  const addCamp = () => {
      const name = prompt("Enter new camp's name:"); if (!name) return;
      const size = parseInt(prompt(`Enter size for ${name} (ha):`), 10);
      if (isNaN(size) || size <= 0) return alert("Invalid size.");
      setCamps(p => [...p, { id: `camp_${Date.now()}`, name, sizeHa: size, rating: 3 }]);
  };

  const deleteCamp = (campId) => { if (confirm("Delete this camp?")) setCamps(p => p.filter(c => c.id !== campId)); };

  const handleAssignmentChange = (campId, month, value) => {
    const key = `${campId}-${month}`;
    if (value === 'reserved') {
      const reason = prompt("Reason for reservation:");
      if (reason) setPlan(p => ({ ...p, [key]: { groupId: 'reserved', reason } }));
    } else {
      setPlan(p => ({ ...p, [key]: { ...p[key], groupId: value } }));
    }
  };

  const handleAnimalCountChange = (campId, month, countStr) => {
      const key = `${campId}-${month}`;
      const count = parseInt(countStr, 10);
      setPlan(p => ({ ...p, [key]: { ...p[key], animalCount: isNaN(count) ? 0 : count } }));
  };

  // NEW FUNCTION to handle changes in the manual allocation inputs
  const handleAllocationChange = (month, type, valueStr) => {
    const value = parseInt(valueStr, 10);
    setManualAllocations(prev => ({
        ...prev,
        [month]: {
            ...prev[month],
            [type]: isNaN(value) ? undefined : value, // Store as number or undefined if empty
        }
    }));
  };

  // This now calculates the *suggested* demand based on animal numbers
  const calculatedMonthlyDemand = useMemo(() => {
    const demand = {};
    months.forEach(month => {
        demand[month] = { lickKg: 0, concentrateKg: 0, teffKg: 0 };
        if (winterMonths.includes(month)) {
            Object.values(plan).forEach(assignment => {
                if (assignment && assignment.animalCount > 0) {
                    demand[month].lickKg += assignment.animalCount * 0.1 * 30;
                    demand[month].concentrateKg += assignment.animalCount * 0.5 * 30;
                    demand[month].teffKg += assignment.animalCount * 1.5 * 30;
                }
            });
        }
    });
    return demand;
  }, [plan]);

  // This calculates the *final* usage, preferring manual allocations over calculated ones
  const finalWinterUsage = useMemo(() => {
    return winterMonths.reduce((acc, month) => {
        const manualLick = manualAllocations[month]?.lickKg;
        const manualConcentrate = manualAllocations[month]?.concentrateKg;
        
        acc.lickKg += (manualLick !== undefined) ? manualLick : calculatedMonthlyDemand[month].lickKg;
        acc.concentrateKg += (manualConcentrate !== undefined) ? manualConcentrate : calculatedMonthlyDemand[month].concentrateKg;
        acc.teffKg += calculatedMonthlyDemand[month].teffKg; // Teff is still calculated automatically
        return acc;
    }, { lickKg: 0, concentrateKg: 0, teffKg: 0 });
  }, [manualAllocations, calculatedMonthlyDemand]);

  const handleExportPDF = () => alert("Exporting to PDF... (Placeholder)");

  return (
    <div className="min-h-screen bg-background" id="pdf-export-area">
      <header className="border-b bg-card">
         {/* Header JSX remains the same */}
         <div className="container mx-auto px-6 py-4 flex items-center justify-between">
           <div className="flex items-center gap-3">
              <Link href="/"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-2" />Back</Button></Link>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 bg-primary rounded-lg"><Leaf className="w-6 h-6 text-primary-foreground" /></div>
                <div>
                  <h1 className="text-xl font-semibold text-foreground">Fodder Flow Plan</h1>
                  <p className="text-sm text-muted-foreground">Plan your seasonal camp rotation and feed allocation.</p>
                </div>
              </div>
            </div>
            <Button onClick={handleExportPDF}><Download className="w-4 h-4 mr-2" />Export to PDF</Button>
        </div>
      </header>
      <main className="container mx-auto px-6 py-6 space-y-8">
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card>
                <CardHeader><CardTitle>Winter Plan Summary (Jun-Sep)</CardTitle></CardHeader>
                <CardContent className="text-sm space-y-2">
                    <div className="flex justify-between"><span>Planned Lick Use:</span> <span className="font-semibold">{finalWinterUsage.lickKg.toLocaleString()} kg</span></div>
                    <div className="flex justify-between"><span>Available Lick:</span> <span className="font-semibold">{licksAvailableKg.toLocaleString()} kg</span></div>
                    <div className={`flex justify-between font-bold ${licksAvailableKg < finalWinterUsage.lickKg ? 'text-red-500' : 'text-green-500'}`}><span>Balance:</span> <span>{(licksAvailableKg - finalWinterUsage.lickKg).toLocaleString()} kg</span></div>
                </CardContent>
            </Card>
            <Card>
                 <CardHeader><CardTitle>&nbsp;</CardTitle></CardHeader>
                 <CardContent className="text-sm space-y-2">
                    <div className="flex justify-between"><span>Planned Concentrate Use:</span> <span className="font-semibold">{finalWinterUsage.concentrateKg.toLocaleString()} kg</span></div>
                    <div className="flex justify-between"><span>Available Concentrate:</span> <span className="font-semibold">{concentrateAvailableKg.toLocaleString()} kg</span></div>
                    <div className={`flex justify-between font-bold ${concentrateAvailableKg < finalWinterUsage.concentrateKg ? 'text-red-500' : 'text-green-500'}`}><span>Balance:</span> <span>{(concentrateAvailableKg - finalWinterUsage.concentrateKg).toLocaleString()} kg</span></div>
                </CardContent>
            </Card>
            <Card>
                 <CardHeader><CardTitle>&nbsp;</CardTitle></CardHeader>
                 <CardContent className="text-sm space-y-2">
                    <div className="flex justify-between"><span>Planned Fodder Use:</span> <span className="font-semibold">{(finalWinterUsage.teffKg / 1000).toFixed(2)} tons</span></div>
                    <div className="flex justify-between"><span>Available Fodder:</span> <span className="font-semibold">{fodderProducedTons.toLocaleString()} tons</span></div>
                    <div className={`flex justify-between font-bold ${fodderProducedTons * 1000 < finalWinterUsage.teffKg ? 'text-red-500' : 'text-green-500'}`}><span>Balance:</span> <span>{(fodderProducedTons - (finalWinterUsage.teffKg/1000)).toFixed(2)} tons</span></div>
                </CardContent>
            </Card>
        </section>

        <section>
          <Card>
            <CardHeader><CardTitle>Fodder Flow Timeline</CardTitle><CardDescription>Assign groups, enter animal numbers, and manually allocate supplements for winter months.</CardDescription></CardHeader>
            <CardContent className="overflow-x-auto">
              <div className="grid gap-px bg-border" style={{ gridTemplateColumns: `180px repeat(12, minmax(160px, 1fr))` }}>
                <div className="font-bold p-2 bg-card">Camp</div>
                {months.map(month => <div key={month} className="font-bold p-2 text-center bg-card">{month}</div>)}
                {camps.map(camp => (
                  <div key={camp.id} className="contents">
                    {/* Camp Name Cell (remains the same) */}
                    <div className="font-semibold p-2 bg-card flex flex-col justify-center">
                       <div className="flex items-center gap-2 group">
                         <span>{camp.name}</span>
                         <Edit className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 cursor-pointer" onClick={() => { const newName = prompt("Enter new camp name:", camp.name); if(newName) handleCampUpdate(camp.id, 'name', newName);}} />
                       </div>
                       <span className="text-xs text-muted-foreground">Rating: {camp.rating}/5 | Capacity: {calculateCapacity(camp)} head</span>
                    </div>
                    {/* Monthly Assignment Cells (remain the same) */}
                    {months.map(month => {
                      const planKey = `${camp.id}-${month}`;
                      const assignment = plan[planKey] || {};
                      const isHerdAssigned = livestockGroups.some(g => g.id === assignment.groupId);
                      const isOverstocked = isHerdAssigned && assignment.animalCount > calculateCapacity(camp);
                      let cellContent;
                      if (!assignment.groupId || assignment.groupId === 'none') cellContent = "Resting"; else if (assignment.groupId === 'fallow') cellContent = "Fallow"; else if (assignment.groupId === 'reserved') cellContent = `Reserved: ${assignment.reason}`;
                      return (
                        <div key={planKey} className={`p-1.5 space-y-1.5 bg-card ${isOverstocked ? 'border-2 border-red-500' : ''}`}>
                          <Select value={assignment.groupId || 'none'} onValueChange={(value) => handleAssignmentChange(camp.id, month, value)}>
                            <SelectTrigger><SelectValue placeholder="Assign..." /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">None / Resting</SelectItem><SelectItem value="fallow">Mark as Fallow</SelectItem><SelectItem value="reserved">Mark as Reserved...</SelectItem><hr className="my-1"/>
                              {livestockGroups.map(group => <SelectItem key={group.id} value={group.id}>{group.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          {isHerdAssigned ? (<Input type="number" placeholder="No. of animals" value={assignment.animalCount || ''} onChange={(e) => handleAnimalCountChange(camp.id, month, e.target.value)} className="h-8"/>) : (<div className="text-sm text-muted-foreground p-2">{cellContent}</div>)}
                        </div>
                      )
                    })}
                  </div>
                ))}
                
                {/* --- ENHANCED SUMMARY ROWS WITH MANUAL INPUT --- */}
                <div className="contents">
                  <div className="font-bold p-2 bg-muted/50 border-t-2 border-border flex items-center">Allocated Lick (kg)</div>
                  {months.map(month => (
                      <div key={month} className={`p-2 text-center bg-muted/50 border-t-2 border-border flex items-center justify-center`}>
                        {winterMonths.includes(month) ? (
                            <Input 
                                type="number"
                                placeholder={calculatedMonthlyDemand[month].lickKg.toString()}
                                value={manualAllocations[month]?.lickKg ?? ''}
                                onChange={(e) => handleAllocationChange(month, 'lickKg', e.target.value)}
                                className="h-8 text-center font-semibold"
                            />
                        ) : <span className="text-muted-foreground">-</span>}
                      </div>
                  ))}
                </div>
                <div className="contents">
                  <div className="font-bold p-2 bg-muted/50 flex items-center">Allocated Concentrate (kg)</div>
                  {months.map(month => (
                       <div key={month} className={`p-2 text-center bg-muted/50 flex items-center justify-center`}>
                        {winterMonths.includes(month) ? (
                             <Input 
                                type="number"
                                placeholder={calculatedMonthlyDemand[month].concentrateKg.toString()}
                                value={manualAllocations[month]?.concentrateKg ?? ''}
                                onChange={(e) => handleAllocationChange(month, 'concentrateKg', e.target.value)}
                                className="h-8 text-center font-semibold"
                            />
                        ) : <span className="text-muted-foreground">-</span>}
                      </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
        
        {/* Camps Overview & Management (Notes) */}
        <section>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Camps Overview & Management</CardTitle>
                    <Button onClick={addCamp}><PlusCircle className="w-4 h-4 mr-2" />Add New Camp</Button>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Size (ha)</TableHead><TableHead>Rating (1-5)</TableHead><TableHead className="text-right">Calculated Capacity (Head)</TableHead><TableHead className="w-10"></TableHead></TableRow></TableHeader>
                        <TableBody>
                            {camps.map(camp => (
                                <TableRow key={camp.id}>
                                    <TableCell className="font-medium">{camp.name}</TableCell>
                                    <TableCell><Input type="number" value={camp.sizeHa} onChange={e => handleCampUpdate(camp.id, 'sizeHa', parseInt(e.target.value) || 0)} className="w-24 h-8"/></TableCell>
                                    <TableCell><Input type="number" value={camp.rating} min={1} max={5} onChange={e => handleCampUpdate(camp.id, 'rating', parseInt(e.target.value) || 1)} className="w-20 h-8"/></TableCell>
                                    <TableCell className="text-right font-semibold">{calculateCapacity(camp)}</TableCell>
                                    <TableCell><Button variant="ghost" size="sm" onClick={() => deleteCamp(camp.id)}><Trash2 className="w-4 h-4 text-red-500"/></Button></TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </section>
      </main>
    </div>
  );
}
