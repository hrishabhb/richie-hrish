"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function ownerEmail(): string | null {
  return process.env.OWNER_EMAIL?.trim().toLowerCase() || null;
}

export interface AuthResult {
  error?: string;
}

/** Sign in the single owner. */
export async function signIn(
  _prev: AuthResult,
  formData: FormData,
): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const owner = ownerEmail();

  if (owner && email !== owner) {
    return { error: "This is a single-owner app. Use the owner account." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };

  redirect("/");
}

/**
 * One-time owner bootstrap. Creates the single account if none exists and the
 * email matches OWNER_EMAIL. Uses the service-role key, so it only runs server
 * side. After the first owner exists, this is a no-op.
 */
export async function createOwner(
  _prev: AuthResult,
  formData: FormData,
): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const owner = ownerEmail();

  if (!owner) {
    return { error: "OWNER_EMAIL is not configured on the server." };
  }
  if (email !== owner) {
    return { error: "Only the configured OWNER_EMAIL can be registered." };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const admin = createAdminClient();

  const { data: existing } = await admin.auth.admin.listUsers();
  if (existing && existing.users.length > 0) {
    return { error: "An owner account already exists. Please sign in." };
  }

  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) return { error: error.message };

  // Sign the new owner straight in.
  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError) return { error: signInError.message };

  redirect("/");
}
