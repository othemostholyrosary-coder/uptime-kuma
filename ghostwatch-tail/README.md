# GhostWatch Tail Worker

This Tail Worker forwards Cloudflare Worker invocation log events to a GhostWatch URL configured as the `GHOSTWATCH_URL` secret/variable.

Deploy it with Wrangler, then attach it to each producer Worker in that producer's `wrangler.toml`:

```toml
tail_consumers = [{ service = "ghostwatch-tail" }]
```

Set `GHOSTWATCH_URL` on `ghostwatch-tail` to the receiving endpoint and set the `GHOSTWATCH_TOKEN` secret to the same value as the Render service’s `GHOSTWATCH_TAIL_TOKEN`. The receiver path is `/api/events`. Protect that endpoint and the Tail Worker's configuration; emitted events can contain application log data. Tail delivery is best-effort and is not a durable queue. The monitor's 500 ms warning measures observed HTTP response latency, not Cloudflare isolate wall time.
