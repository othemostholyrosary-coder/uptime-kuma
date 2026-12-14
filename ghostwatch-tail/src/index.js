export default {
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
