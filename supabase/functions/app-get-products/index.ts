import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 204, headers: corsHeaders });
  }

  if (req.method !== "GET") {
    return json({ success: false, error: "Method not allowed." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
      Deno.env.get("SUPABASE_SECRET_KEY");

    if (!supabaseUrl || !serviceKey) {
      console.error("Missing SUPABASE_URL or server-side service key.");
      return json({ success: false, error: "Server configuration error." }, 500);
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const url = new URL(req.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 500), 1), 1000);
    const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);
    const productType = url.searchParams.get("product_type");
    const itemGroupId = url.searchParams.get("item_group_id");
    const search = url.searchParams.get("q")?.trim();

    let query = supabase
      .from("app_products")
      .select("*", { count: "exact" })
      .order("id", { ascending: true });

    if (productType) query = query.eq("product_type", productType);
    if (itemGroupId) query = query.eq("item_group_id", itemGroupId);
    if (search) query = query.ilike("title", `%${search}%`);

    const { data, error, count } = await query.range(offset, offset + limit - 1);

    if (error) {
      console.error("app_products query error:", error.message);
      return json({ success: false, error: "Unable to retrieve products." }, 500);
    }

    const total = count ?? 0;
    return json({
      success: true,
      data: data ?? [],
      pagination: {
        total,
        limit,
        offset,
        has_more: offset + (data?.length ?? 0) < total,
      },
    });
  } catch (error) {
    console.error("app-get-products unexpected error:", error);
    return json({ success: false, error: "Internal server error." }, 500);
  }
});
