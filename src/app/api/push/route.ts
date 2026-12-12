import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { pushMessage, type PushIn } from "@/lib/pushText";

// The database posts { id } here for each new alert. The id is a one-time ticket: take_push
// returns the message and the player's phones once, within 10 minutes, and nothing otherwise.
type Sub = { endpoint: string; p256dh: string; auth: string; lang: string };

export async function POST(req: Request) {
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "bad_id" }, { status: 400 });

  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!pub || !priv || !url || !key) return Response.json({ error: "not_configured" }, { status: 500 });

  const db = createClient(url, key, { db: { schema: "soaked" }, auth: { persistSession: false } });
  const { data, error } = await db.rpc("take_push", { p_id: id });
  if (error) return Response.json({ error: "lookup_failed" }, { status: 502 });
  if (!data) return Response.json({ sent: 0 }, { status: 404 });

  const job = data as PushIn & { subs: Sub[] };
  webpush.setVapidDetails("https://soaked-three.vercel.app", pub, priv);
  const gone: string[] = [];
  let sent = 0;
  await Promise.all(
    job.subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(pushMessage(job, s.lang)),
          { TTL: 60 * 60, urgency: "high" },
        );
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(s.endpoint);
      }
    }),
  );
  if (gone.length) await db.rpc("push_gone", { p_id: id, p_endpoints: gone });
  return Response.json({ sent, gone: gone.length, total: job.subs.length });
}
