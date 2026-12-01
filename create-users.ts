// Supabase Edge Function：create-users
// 用途：讓「管理員」建立老師／學生帳號、讓「老師」建立學生帳號，並可重設密碼。
// 管理金鑰（SUPABASE_SERVICE_ROLE_KEY）由 Supabase 自動提供給函式，不會出現在網頁裡。
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // 1. 確認呼叫者是誰、身分是什麼
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth?.user) return json({ error: "請先登入" }, 401);
  const { data: me } = await admin.from("profiles").select("role").eq("id", auth.user.id).single();
  if (!me || !["teacher", "admin"].includes(me.role)) return json({ error: "沒有權限" }, 403);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "資料格式錯誤" }, 400); }

  // 2. 重設密碼
  if (body.action === "reset") {
    if (!body.user_id || String(body.password ?? "").length < 6) return json({ error: "密碼至少 6 碼" }, 400);
    const { data: target } = await admin.from("profiles").select("role").eq("id", body.user_id).single();
    if (!target) return json({ error: "找不到使用者" }, 404);
    if (me.role === "teacher" && target.role !== "student") return json({ error: "老師只能重設學生的密碼" }, 403);
    const { error } = await admin.auth.admin.updateUserById(body.user_id, { password: body.password });
    if (!error) {
      const { data: ud } = await admin.auth.admin.getUserById(body.user_id);
      const email = ud?.user?.email ?? "";
      const username = email.endsWith("@xiaoxuetang.app") ? email.split("@")[0] : email;
      await admin.from("credentials").upsert({ user_id: body.user_id, username, password: body.password });
    }
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }

  // 2a. 一次重設多位（整班同一組密碼），並記錄密碼
  if (body.action === "reset_many") {
    const ids: string[] = Array.isArray(body.user_ids) ? body.user_ids.slice(0, 200) : [];
    const pw = String(body.password ?? "");
    if (!ids.length) return json({ error: "沒有選到學生" }, 400);
    if (pw.length < 6) return json({ error: "密碼至少 6 碼" }, 400);
    const results: any[] = [];
    for (const id of ids) {
      const { data: target } = await admin.from("profiles").select("role,name").eq("id", id).single();
      if (!target) { results.push({ username: id, ok: false, error: "找不到使用者" }); continue; }
      if (me.role === "teacher" && target.role !== "student") { results.push({ username: target.name, ok: false, error: "老師只能重設學生" }); continue; }
      const { data: ud, error } = await admin.auth.admin.updateUserById(id, { password: pw });
      if (error || !ud?.user) { results.push({ username: target.name, ok: false, error: error?.message ?? "失敗" }); continue; }
      const email = ud.user.email ?? "";
      const username = email.endsWith("@xiaoxuetang.app") ? email.split("@")[0] : email;
      await admin.from("credentials").upsert({ user_id: id, username, password: pw });
      results.push({ username, ok: true });
    }
    return json({ results });
  }

  // 2b. 刪除帳號（連同作答紀錄一起刪除）
  if (body.action === "delete") {
    if (!body.user_id) return json({ error: "缺少使用者" }, 400);
    if (body.user_id === auth.user.id) return json({ error: "不能刪除自己的帳號" }, 400);
    const { data: target } = await admin.from("profiles").select("role").eq("id", body.user_id).single();
    if (!target) return json({ error: "找不到使用者" }, 404);
    if (me.role === "teacher" && target.role !== "student") return json({ error: "老師只能刪除學生帳號" }, 403);
    const { error } = await admin.auth.admin.deleteUser(body.user_id);
    return error ? json({ error: error.message }, 400) : json({ ok: true });
  }

  // 3. 建立帳號（可一次多位）
  const users = Array.isArray(body.users) ? body.users.slice(0, 100) : [];
  if (!users.length) return json({ error: "沒有要建立的帳號" }, 400);
  const results: any[] = [];
  for (const u of users) {
    const username = String(u.username ?? "").trim().toLowerCase();
    const role = ["student", "teacher", "admin"].includes(u.role) ? u.role : "student";
    const fail = (error: string) => results.push({ username: username || "(空白)", ok: false, error });
    if (!username) { fail("帳號不可空白"); continue; }
    if (!/^[a-z0-9._@+-]+$/.test(username)) { fail("帳號只能用英文、數字與 . _ - @"); continue; }
    if (String(u.password ?? "").length < 6) { fail("密碼至少 6 碼"); continue; }
    if (me.role === "teacher" && role !== "student") { fail("老師只能建立學生帳號"); continue; }
    const email = username.includes("@") ? username : `${username}@xiaoxuetang.app`;
    const { data, error } = await admin.auth.admin.createUser({
      email, password: String(u.password), email_confirm: true,
      user_metadata: { name: String(u.name ?? username), class_name: String(u.class_name ?? "") },
    });
    if (error || !data?.user) { fail(error?.message.includes("already") ? "這個帳號已經存在" : (error?.message ?? "建立失敗")); continue; }
    // 資料庫觸發器會先建立「學生」的個人資料；需要時再升級身分
    if (role !== "student") await admin.from("profiles").update({ role }).eq("id", data.user.id);
    // 記錄帳號與密碼，讓老師／管理員可在列表查看（只有老師與管理員讀得到）
    await admin.from("credentials").upsert({ user_id: data.user.id, username, password: String(u.password) });
    results.push({ username, ok: true });
  }
  return json({ results });
});
