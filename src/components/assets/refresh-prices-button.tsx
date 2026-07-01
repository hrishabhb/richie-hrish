"use client";

import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { refreshPrices } from "@/app/(app)/assets/actions";
import { Button } from "@/components/ui/button";

export function RefreshPricesButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-2">
      {msg ? <span className="text-xs text-muted-foreground">{msg}</span> : null}
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            try {
              const r = await refreshPrices();
              setMsg(`Updated ${r.updated}/${r.total} via OpenBB`);
            } catch {
              setMsg("Price refresh failed (is OpenBB running?)");
            }
          })
        }
      >
        <RefreshCw className={pending ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
        Refresh prices
      </Button>
    </div>
  );
}
