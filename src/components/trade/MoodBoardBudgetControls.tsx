import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { budgetCategories, moodCurrencies, formatMoodMoney, type MoodCurrency, type MoodBudgetSettings, type MoodRoomType, type moodBudgetLedger } from "@/lib/moodBoardBudget";

export function MoodBoardBudgetControls({ settings, onChange, onCurrencyChange }: { settings: MoodBudgetSettings; onChange: (next: MoodBudgetSettings) => void; onCurrencyChange: (next: MoodCurrency) => void }) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const cur = settings.currency ?? "EUR";
  return <div className="flex flex-wrap items-end gap-3 border-y border-border py-3">
    <label className="space-y-1 text-[11px] text-muted-foreground"><FrenchText text={"Room type"} /><Select value={settings.roomType} onValueChange={v => onChange({ ...settings, roomType: v as MoodRoomType })}>
        <SelectTrigger aria-label={frenchCopy("Room type")} className="h-8 w-32 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>{(["living", "dining", "bedroom", "office"] as const).map(v => <SelectItem key={v} value={v}>{v[0].toUpperCase() + v.slice(1)}</SelectItem>)}</SelectContent>
      </Select>
    </label>
    <div className="space-y-1 text-[11px] text-muted-foreground"><span><FrenchText text={"Total budget"} /></span>
      <div className="flex">
      <Select value={cur} onValueChange={v => onCurrencyChange(v as MoodCurrency)}>
        <SelectTrigger aria-label={frenchCopy("Budget currency")} className="h-8 w-[76px] rounded-r-none border-r-0 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>{moodCurrencies.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
      </Select>
      <Input aria-label={frenchTemplate("Total budget (__MA_VALUE_0__)", [cur])} type="number" min="0" step="100" value={settings.totalEur ?? ""} placeholder={frenchCopy("No ceiling")} className="h-8 w-36 rounded-l-none text-xs" onChange={e => onChange({ ...settings, totalEur: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })} />
      </div>
    </div>
    <Popover><PopoverTrigger asChild><Button variant="outline" size="sm" className="h-8 gap-2 text-xs"><SlidersHorizontal className="h-3.5 w-3.5" /><FrenchText text={"Category Budget Allocation"} /></Button></PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-3">
        <p className="font-display text-sm"><FrenchText text={"Category caps · "} />{cur}</p>
        {budgetCategories.map(category => <label key={category} className="flex items-center justify-between gap-3 text-xs text-muted-foreground">{category}
          <Input aria-label={frenchTemplate("__MA_VALUE_0__ budget cap (__MA_VALUE_1__)", [category, cur])} type="number" min="0" step="100" value={settings.caps[category] ?? ""} placeholder={frenchCopy("No cap")} className="h-8 w-28 text-xs" onChange={e => {
            const caps = { ...settings.caps }; if (e.target.value === "") delete caps[category]; else caps[category] = Math.max(0, Number(e.target.value)); onChange({ ...settings, caps });
          }} />
        </label>)}
      </PopoverContent>
    </Popover>
  </div>;
}

export function MoodBoardBudgetBar({ ledger, pending, currency }: { ledger: ReturnType<typeof moodBudgetLedger>; pending: boolean; currency: MoodCurrency }) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const fmt = (n: number) => formatMoodMoney(n, currency);
  return <div aria-label={frenchCopy("Mood board budget")} className="space-y-2 border-b border-border pb-4">
    <div className="flex flex-wrap justify-between gap-2 text-xs">
      <span className="text-foreground"><FrenchText text={"Allocated · "} />{pending ? frenchCopy("Loading prices…") : fmt(ledger.allocated)} <span className="text-muted-foreground"><FrenchText text={"RRP"} /></span></span>
      <span className={ledger.remaining != null && ledger.remaining < 0 ? "text-destructive" : "text-muted-foreground"}>{pending ? frenchCopy("Confirming budget…") : ledger.unpriced ? frenchCopy("Remaining unconfirmed") : ledger.remaining == null ? frenchCopy("No total ceiling") : `${ledger.remaining < 0 ? frenchCopy("Over budget") : frenchCopy("Remaining")} · ${fmt(Math.abs(ledger.remaining))}`}</span>
    </div>
    {ledger.total != null && <p className="text-[11px] text-muted-foreground"><FrenchText text={"Target · "} />{fmt(ledger.total)}{!pending && ledger.total > 0 ? frenchTemplate(" · __MA_VALUE_0__% allocated", [Math.round(ledger.allocated / ledger.total * 100)]) : ""}</p>}
    <Progress aria-label={frenchCopy("Allocated versus total budget")} aria-valuenow={ledger.total ? Math.min(100, ledger.allocated / ledger.total * 100) : 0} value={ledger.total ? Math.min(100, ledger.allocated / ledger.total * 100) : 0} className="h-1.5" />
    {!pending && ledger.unpriced > 0 && <p className="text-[11px] text-muted-foreground">{ledger.unpriced} <FrenchText text={" piece"} />{ledger.unpriced === 1 ? "" : "s"} <FrenchText text={" awaiting pricing · budget incomplete"} /></p>}
  </div>;
}