import { CopilotChat } from "@/components/copilot/chat";

export const dynamic = "force-dynamic";

export default function CopilotPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">AI Copilot</h1>
        <p className="text-sm text-muted-foreground">
          A financial analyst that answers using your real database — spending,
          allocation, savings, goals and projections.
        </p>
      </div>
      <CopilotChat />
    </div>
  );
}
