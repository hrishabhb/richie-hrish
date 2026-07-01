"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Lightbulb,
  Newspaper,
  Search,
  Sparkles,
} from "lucide-react";
import type { ResearchResponse } from "@/app/api/research/route";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { PerformanceLine } from "@/components/charts/performance-line";
import { formatPercent } from "@/lib/utils";

const ASSET_TYPES = [
  { value: "us_stock", label: "US Stock", placeholder: "AAPL" },
  { value: "in_stock", label: "Indian Stock", placeholder: "INFY" },
  { value: "etf", label: "ETF", placeholder: "VOO" },
  { value: "mutual_fund", label: "Mutual Fund", placeholder: "VTSAX" },
  { value: "crypto", label: "Crypto", placeholder: "BTC" },
];

export function ResearchView() {
  const [symbol, setSymbol] = useState("");
  const [assetType, setAssetType] = useState("us_stock");
  const [data, setData] = useState<ResearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const placeholder =
    ASSET_TYPES.find((a) => a.value === assetType)?.placeholder ?? "AAPL";

  async function run(e?: React.FormEvent) {
    e?.preventDefault();
    if (!symbol.trim() || loading) return;
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, assetType }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lookup failed");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLoading(false);
    }
  }

  const q = data?.quote;
  const f = data?.fundamentals;

  return (
    <div className="space-y-6">
      <form onSubmit={run} className="flex flex-wrap items-center gap-2">
        <Select value={assetType} onValueChange={setAssetType}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ASSET_TYPES.map((a) => (
              <SelectItem key={a.value} value={a.value}>
                {a.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          placeholder={`e.g. ${placeholder}`}
          className="w-48"
        />
        <Button type="submit" disabled={loading}>
          <Search className="h-4 w-4" />
          {loading ? "Researching…" : "Research"}
        </Button>
      </form>

      {error ? (
        <p className="text-sm text-destructive">
          {error}. Make sure the OpenBB API is running (see README).
        </p>
      ) : null}

      {data ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <CardTitle className="text-2xl">{data.symbol}</CardTitle>
                  <CardDescription>{q?.name ?? "—"}</CardDescription>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-bold">
                    {q?.price != null
                      ? `${q.currency ?? ""} ${q.price.toLocaleString()}`
                      : "—"}
                  </p>
                  {q?.changePercent != null ? (
                    <p
                      className={
                        q.changePercent >= 0
                          ? "text-emerald-600"
                          : "text-destructive"
                      }
                    >
                      {formatPercent(q.changePercent)} today
                    </p>
                  ) : null}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {data.performance.map((p) => (
                  <div key={p.period} className="rounded-md bg-muted/50 p-3">
                    <p className="text-xs text-muted-foreground">{p.period}</p>
                    <p
                      className={`text-sm font-semibold ${
                        p.changePct == null
                          ? ""
                          : p.changePct >= 0
                            ? "text-emerald-600"
                            : "text-destructive"
                      }`}
                    >
                      {p.changePct != null ? formatPercent(p.changePct) : "—"}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Price history (5Y)</CardTitle>
              </CardHeader>
              <CardContent>
                <PerformanceLine
                  data={data.history.map((p) => ({ date: p.date, value: p.close }))}
                  color="#10b981"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Fundamentals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <Fund label="P/E" value={f?.peRatio} />
                <Fund label="P/B" value={f?.pbRatio} />
                <Fund label="EPS" value={f?.eps} />
                <Fund label="Dividend yield" value={f?.dividendYield} suffix="%" />
                <Fund label="Beta" value={f?.beta} />
                <Fund label="ROE" value={f?.roe} suffix="%" />
                <Fund label="Debt/Equity" value={f?.debtToEquity} />
                {f?.sector ? (
                  <div className="flex justify-between pt-1">
                    <span className="text-muted-foreground">Sector</span>
                    <Badge variant="secondary">{f.sector}</Badge>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          {data.ai ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  AI Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed">{data.ai.summary}</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-destructive">
                      <AlertTriangle className="h-4 w-4" /> Risks
                    </p>
                    <ul className="space-y-1.5 text-sm text-muted-foreground">
                      {data.ai.risks.map((r, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-destructive">•</span>
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-600">
                      <Lightbulb className="h-4 w-4" /> Opportunities
                    </p>
                    <ul className="space-y-1.5 text-sm text-muted-foreground">
                      {data.ai.opportunities.map((o, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-emerald-600">•</span>
                          {o}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  AI-generated, not investment advice.
                </p>
              </CardContent>
            </Card>
          ) : null}

          {data.news.length ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Newspaper className="h-5 w-5" />
                  Recent News
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.news.map((n, i) => (
                  <a
                    key={i}
                    href={n.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-md border p-3 transition-colors hover:bg-accent"
                  >
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {n.source ?? ""} {n.date ? `· ${n.date}` : ""}
                    </p>
                  </a>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Fund({
  label,
  value,
  suffix = "",
}: {
  label: string;
  value?: number;
  suffix?: string;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">
        {value != null ? `${value.toFixed(2)}${suffix}` : "—"}
      </span>
    </div>
  );
}
