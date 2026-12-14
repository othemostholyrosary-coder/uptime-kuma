# GhostWatch Tail Worker

This Tail Worker forwards Cloudflare Worker invocation log events to GhostWatch. Deploy it with Wrangler or the Cloudflare API.

Set `GHOSTWATCH_URL` to the GhostWatch receiver (for example, `https://<your-render-host>/api/events`) and set the `GHOSTWATCH_TOKEN` secret to the same value as Render's `GHOSTWATCH_TAIL_TOKEN`. The receiver returns HTTP 202 and logs event summaries without echoing application log payloads.

Attach this service to each producer Worker in that producer's `wrangler.toml`:

```toml
tail_consumers = [{ service = "ghostwatch-tail" }]
```

Tail delivery is best-effort and is not a durable queue. The monitor's 500 ms warning measures observed HTTP response latency, not Cloudflare isolate wall time. Render's free service filesystem is ephemeral, so do not treat its local database as durable.
