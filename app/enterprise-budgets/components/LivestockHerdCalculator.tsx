"use client"

import { useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const HERD_CAPACITY_PERCENTAGE = 0.80;
const REPLACEMENT_PERCENTAGE = 0.20;
const WEANING_RATE = 0.95;

const livestockRules = {
  large: { name: 'Large Stock (Cattle)', lsuToAnimalUnitMultiplier: 1, bullRatio: 0.04, conceptionRate: 0.90, animalLabels: { plural: 'Cows', replacement: 'Heifers', male: 'Bulls', offspring: 'Calves' } },
  small: { name: 'Small Stock (Sheep)', lsuToAnimalUnitMultiplier: 6, bullRatio: 0.04, conceptionRate: 1.30, animalLabels: { plural: 'Ewes', replacement: 'Ewes', male: 'Rams', offspring: 'Lambs' } }
};

const defaultHerdState = {
    totalLSU: 0, recommendedHerd: 0, replacements: 0, bulls: 0, cows: 0, calvesBorn: 0, weanedCalves: 0, calvesForSale: 0, oldCowsForSale: 0,
    labels: livestockRules.large.animalLabels
};

export default function LivestockHerdCalculator({ 
    naturalPastureArea, 
    stockingRate, 
    livestockType, 
    onStockingRateChange, 
    onLivestockTypeChange,
    onCalculate 
}) {

  const calculatedHerd = useMemo(() => {
    if (!naturalPastureArea || !stockingRate || stockingRate <= 0) {
      return defaultHerdState;
    }
    
    const rules = livestockRules[livestockType];
    if (!rules) return defaultHerdState;
    
    const labels = rules.animalLabels;
    const totalLSU = naturalPastureArea / stockingRate;
    const totalAnimalUnits = totalLSU * rules.lsuToAnimalUnitMultiplier;
    const recommendedHerd = totalAnimalUnits * HERD_CAPACITY_PERCENTAGE;
    const replacements = Math.round(recommendedHerd * REPLACEMENT_PERCENTAGE);
    const bulls = Math.round(recommendedHerd * rules.bullRatio);
    const cows = Math.round(recommendedHerd - replacements - bulls);
    const calvesBorn = Math.round(cows * rules.conceptionRate);
    const weanedCalves = Math.round(calvesBorn * WEANING_RATE);
    const oldCowsForSale = replacements;
    const calvesForSale = weanedCalves - replacements;

    return { totalLSU: totalLSU.toFixed(1), recommendedHerd: recommendedHerd.toFixed(0), replacements, bulls, cows, calvesBorn, weanedCalves, calvesForSale, oldCowsForSale, labels };
  }, [naturalPastureArea, stockingRate, livestockType]);
  
  useEffect(() => { onCalculate(calculatedHerd); }, [calculatedHerd, onCalculate]);

  const labels = calculatedHerd.labels;

  return (
    <Card className="mb-6">
      <CardHeader><CardTitle>Herd Size & Composition Calculator</CardTitle><CardDescription>Animal numbers are calculated based on your farm's natural pasture and stocking rate.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label>Livestock Type</Label>
            {/* THIS IS THE FIX: The onValueChange prop is now correctly wired up */}
            <Select value={livestockType} onValueChange={onLivestockTypeChange}>
              <SelectTrigger><SelectValue/></SelectTrigger>
              <SelectContent>
                <SelectItem value="large">{livestockRules.large.name}</SelectItem>
                <SelectItem value="small">{livestockRules.small.name}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label>Natural Pasture Area (ha)</Label><Input value={naturalPastureArea.toLocaleString()} readOnly disabled /></div>
          <div className="space-y-2">
            <Label htmlFor="stockingRate">Stocking Rate (ha per LSU)</Label>
            <Input id="stockingRate" type="number" value={stockingRate} onChange={(e) => onStockingRateChange(parseFloat(e.target.value) || 0)}/>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t">
          <div className="space-y-1"><Label className="text-sm font-normal text-muted-foreground">Total LSU Capacity</Label><p className="text-lg font-bold">{calculatedHerd.totalLSU}</p></div>
          <div className="space-y-1"><Label className="text-sm font-normal text-muted-foreground">Recommended Herd (at 80%)</Label><p className="text-lg font-bold">{calculatedHerd.recommendedHerd} units</p></div>
          <div className="space-y-1"><Label className="text-sm font-normal text-muted-foreground">Weaned {labels.offspring}</Label><p className="text-lg font-bold">{calculatedHerd.weanedCalves}</p></div>
          <div className="space-y-1"><Label className="text-sm font-normal text-muted-foreground">{labels.offspring} for Sale</Label><p className="text-lg font-bold text-green-600">{calculatedHerd.calvesForSale > 0 ? calculatedHerd.calvesForSale : 0}</p></div>
        </div>
        <div className="text-center pt-2 text-sm text-muted-foreground">The herd composition of <strong className="text-primary">{calculatedHerd.cows} {labels.plural}</strong>, <strong className="text-primary">{calculatedHerd.bulls} {labels.male}</strong>, and <strong className="text-primary">{calculatedHerd.replacements} Replacement {labels.replacement}</strong> will update the budget tables.</div>
      </CardContent>
    </Card>
  );
}
