// Called daily by the Vercel cron in vercel.json: one tiny query so the free Supabase project
// is never paused for inactivity (a paused project would break gift links opened weeks later).
export async function GET() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return Response.json({ ok: false, error: 'Supabase settings are missing' }, { status: 500 });
  }
  try {
    const res = await fetch(`${url}/rest/v1/rpc/get_gift`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ gift_id: 'keepalive0' }),
    });
    return Response.json({ ok: res.ok, supabaseStatus: res.status }, { status: res.ok ? 200 : 502 });
  } catch {
    return Response.json({ ok: false, error: 'Supabase is unreachable' }, { status: 502 });
  }
}
