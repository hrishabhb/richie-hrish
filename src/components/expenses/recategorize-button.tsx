"use client";

import { useState, useTransition } from "react";
import { Wand2 } from "lucide-react";
import { recategorizeExpenses } from "@/app/(app)/expenses/actions";
import { Button } from "@/components/ui/button";

export function RecategorizeButton() {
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
            const r = await recategorizeExpenses();
            setMsg(`Categorized ${r.updated} transactions`);
          })
        }
      >
        <Wand2 className="h-4 w-4" />
        Auto-categorize
      </Button>
    </div>
  );
}
