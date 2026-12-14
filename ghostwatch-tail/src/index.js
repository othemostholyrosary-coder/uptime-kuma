export default {
    async fetch() {
        return new Response("GhostWatch Tail Worker is ready and configured as a Tail Consumer.", {
            headers: { "content-type": "text/plain; charset=utf-8" },
        });
    },
    async tail(events, env, ctx) {
        for (const event of events) {
            ctx.waitUntil(fetch(env.GHOSTWATCH_URL, {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    authorization: `Bearer ${env.GHOSTWATCH_TOKEN}`,
                },
                body: JSON.stringify(event),
            }));
        }
    },
};
