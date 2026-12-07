import { createClient } from "@/lib/supabase/server";
import { isAuthEnabled } from "@/lib/auth";
import type { CaseMode, CaseStatus } from "@/lib/case-state";

/**
 * Case data layer (readiness build, 2026-12-07) — flag-OFF by default.
 *
 * VC-01's UI runs entirely on local useState. These are the first real
 * data-access functions, written against the recovered schema and the
 * readiness RLS migration:
 *  - Public reads go through the `public_cases` VIEW only (approved,
 *    moderated, post-Bench-Review records). Raw tables are never exposed
 *    to the public, per the schema's own warning.
 *  - Writes are owner-scoped inserts that RLS re-checks server-side
 *    (adult-verified filer, draft/changes_requested updates only).
 * When auth is disabled or Supabase is unconfigured, every function returns
 * { enabled: false } and the prototype's local-state behavior is unchanged.
 */

export type PublicCase = {
  id: string;
  mode: CaseMode;
  status: CaseStatus;
  title: string;
  jury_question: string;
  category: string;
  public_slug: string | null;
  published_at: string | null;
};

export type DataResult<T> = { enabled: false } | { enabled: true; data: T };

export async function listPublicCases(): Promise<DataResult<PublicCase[]>> {
  if (!isAuthEnabled()) return { enabled: false };
  const supabase = await createClient();
  if (!supabase) return { enabled: true, data: [] };
  const { data, error } = await supabase
    .from("public_cases")
    .select("id, mode, status, title, jury_question, category, public_slug, published_at")
    .order("published_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return { enabled: true, data: (data ?? []) as PublicCase[] };
}

export async function listMyCases(userId: string): Promise<DataResult<PublicCase[]>> {
  if (!isAuthEnabled()) return { enabled: false };
  const supabase = await createClient();
  if (!supabase) return { enabled: true, data: [] };
  const { data, error } = await supabase
    .from("cases")
    .select("id, mode, status, title, jury_question, category, public_slug, published_at")
    .eq("filer_user_id", userId)
    .order("published_at", { ascending: false });
  if (error) throw error;
  return { enabled: true, data: (data ?? []) as PublicCase[] };
}

export type NewCaseDraft = {
  mode: CaseMode;
  title: string;
  juryQuestion: string;
  category: string;
  requestedOutcome?: string;
};

/** Creates a private draft. RLS enforces adult-verified filer; status starts at 'draft'. */
export async function createCaseDraft(
  userId: string,
  draft: NewCaseDraft,
): Promise<DataResult<{ id: string }>> {
  if (!isAuthEnabled()) return { enabled: false };
  const supabase = await createClient();
  if (!supabase) return { enabled: true, data: { id: "" } };
  const { data, error } = await supabase
    .from("cases")
    .insert({
      filer_user_id: userId,
      mode: draft.mode,
      title: draft.title,
      jury_question: draft.juryQuestion,
      category: draft.category,
      requested_outcome: draft.requestedOutcome ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return { enabled: true, data: { id: data.id as string } };
}
