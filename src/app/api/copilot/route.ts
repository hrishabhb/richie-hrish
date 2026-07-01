import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildFinancialContext, COPILOT_SYSTEM_PROMPT } from "@/lib/ai-context";
import { chat, isGeminiConfigured, type ChatTurn } from "@/lib/gemini";

export const runtime = "nodejs";

export async function POST(req: Request) {
  // Auth guard: only the signed-in owner can use the copilot.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not configured on the server." },
      { status: 503 },
    );
  }

  let body: { message?: string; history?: ChatTurn[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const message = (body.message ?? "").trim();
  if (!message) {
    return NextResponse.json({ error: "Empty message" }, { status: 400 });
  }

  // Ground the model with the latest data snapshot from the database.
  const context = await buildFinancialContext();
  const system = `${COPILOT_SYSTEM_PROMPT}

=== USER FINANCIAL DATA (JSON) ===
${JSON.stringify(context, null, 2)}
=== END DATA ===`;

  try {
    const reply = await chat(body.history ?? [], message, system);
    return NextResponse.json({ reply });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI request failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
