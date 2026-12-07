
import { getAdminClient } from "../../lib/supabase.js";
import { sendJson, sendUnexpected, requireMethod } from "../../lib/http.js";

export default async function handler(req, res) {
  if (!requireMethod(req, res, "GET")) return;

  try {
    const supabase = getAdminClient();

    const { error } = await supabase
      .from("pu_plans")
      .select("code")
      .limit(1);

    if (error) throw error;

    return sendJson(res, 200, {
      status: "ok",
      message: "Supabase connected successfully"
    });
  } catch (error) {
    return sendUnexpected(res, error);
  }
}
