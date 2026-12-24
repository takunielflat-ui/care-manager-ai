import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { dateInJapan, todayInJapan } from "@/lib/date";
import type { Notes, Selections } from "@/lib/assessment/templates";
import { createClient } from "@/lib/supabase/server";
import AppHeader from "../../_components/app-header";
import AssessmentForm from "../_components/assessment-form";
import { logError } from "@/lib/log";

export const metadata: Metadata = {
  title: "アセスメント | Care Manager AI",
};

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 保存したアセスメントを開いて、続きを編集・上書き保存・削除する画面 */
export default async function AssessmentEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  // RLS により自分のものしか返らない
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("assessments")
    .select("id, display_name, assessed_on, family, selections, notes, include_unconfirmed, generated_text, template_version, created_at, updated_at")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    logError("Failed to fetch assessments", error);
  }
  if (!data) notFound();

  return (
    <div className="flex flex-1 flex-col bg-zinc-50 dark:bg-black">
      <AppHeader title="アセスメント" description="選び直して「💾 保存」を押すと上書きされます。" />

      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6">
        <AssessmentForm
          defaultDate={todayInJapan()}
          saved={{
            id: data.id,
            displayName: data.display_name,
            assessedOn: data.assessed_on,
            family: data.family as string[],
            selections: data.selections as Selections,
            notes: (data.notes ?? {}) as Notes,
            includeUnconfirmed: data.include_unconfirmed,
            generatedText: data.generated_text,
            templateVersion: data.template_version,
            createdOn: dateInJapan(new Date(data.created_at)),
            updatedOn: dateInJapan(new Date(data.updated_at)),
          }}
        />
      </main>
    </div>
  );
}
