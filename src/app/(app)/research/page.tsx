import { ResearchView } from "@/components/research/research-view";

export const dynamic = "force-dynamic";

export default function ResearchPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Investment Research</h1>
        <p className="text-sm text-muted-foreground">
          Price, history, fundamentals, news and an AI-generated summary with
          risks and opportunities for any stock, ETF, fund or crypto.
        </p>
      </div>
      <ResearchView />
    </div>
  );
}
