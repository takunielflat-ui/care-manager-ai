import { requireFeature } from "@/lib/api-auth";
import { logError } from "@/lib/log";

const MAX_IDS = 200;

function isIdArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= MAX_IDS &&
    value.every((item) => typeof item === "string" && item.trim() !== "")
  );
}

export async function POST(request: Request) {
  const auth = await requireFeature("fifth_sheet");
  if (auth instanceof Response) return auth;
  const { supabase } = auth;

  let body: { ids?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "リクエストの形式が不正です。" }, { status: 400 });
  }

  if (!isIdArray(body.ids)) {
    return Response.json(
      { error: `削除する記録を指定してください（最大${MAX_IDS}件）。` },
      { status: 400 },
    );
  }

  // 削除はその場で完全に消す（論理削除にしない）。元に戻すことはできない。
  // RLS（delete own records）により、他の人の記録のIDが混ざっていても消えない。
  const { data, error } = await supabase
    .from("visit_records")
    .delete()
    .in("id", body.ids)
    .select("id");

  if (error) {
    logError("Failed to bulk-delete visit_records", error);
    return Response.json({ error: "記録の削除に失敗しました。" }, { status: 500 });
  }

  return Response.json({ ok: true, ids: (data ?? []).map((row) => row.id) });
}
