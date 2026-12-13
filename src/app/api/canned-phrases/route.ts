import { requireFeature } from "@/lib/api-auth";
import { logError } from "@/lib/log";

const MAX_CANNED_PHRASES = 20;
const MAX_BODY_LENGTH = 500;

function isValidSortOrder(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

export async function GET() {
  const auth = await requireFeature("fifth_sheet");
  if (auth instanceof Response) return auth;
  const { supabase } = auth;

  const { data, error } = await supabase
    .from("canned_phrases")
    .select("id, body, sort_order, created_at")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    logError("Failed to fetch canned_phrases", error);
    return Response.json({ error: "定型文の取得に失敗しました。" }, { status: 500 });
  }

  return Response.json({ cannedPhrases: data });
}

export async function POST(request: Request) {
  const auth = await requireFeature("fifth_sheet");
  if (auth instanceof Response) return auth;
  const { supabase, user } = auth;

  let body: { body?: unknown; sortOrder?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "リクエストの形式が不正です。" }, { status: 400 });
  }

  const phraseBody = typeof body.body === "string" ? body.body.trim() : "";
  const sortOrder = isValidSortOrder(body.sortOrder) ? body.sortOrder : 0;

  if (!phraseBody) {
    return Response.json({ error: "本文を入力してください。" }, { status: 400 });
  }
  if (phraseBody.length > MAX_BODY_LENGTH) {
    return Response.json(
      { error: `本文は${MAX_BODY_LENGTH}文字以内で入力してください。` },
      { status: 400 },
    );
  }

  const { count, error: countError } = await supabase
    .from("canned_phrases")
    .select("id", { count: "exact", head: true });

  if (countError) {
    logError("Failed to count canned_phrases", countError);
    return Response.json({ error: "定型文の登録に失敗しました。" }, { status: 500 });
  }
  if ((count ?? 0) >= MAX_CANNED_PHRASES) {
    return Response.json(
      { error: `定型文は${MAX_CANNED_PHRASES}件まで登録できます。` },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from("canned_phrases")
    .insert({ user_id: user.id, body: phraseBody, sort_order: sortOrder })
    .select("id, body, sort_order, created_at")
    .single();

  if (error) {
    logError("Failed to insert canned_phrases", error);
    return Response.json({ error: "定型文の登録に失敗しました。" }, { status: 500 });
  }

  return Response.json({ cannedPhrase: data }, { status: 201 });
}
