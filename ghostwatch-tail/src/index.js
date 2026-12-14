export default {
    async tail(events, env, ctx) {
        for (const event of events) {
            ctx.waitUntil(fetch(env.GHOSTWATCH_URL, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(event),
            }));
        }
    },
};
