const { MonitorType } = require("./monitor-type");
const { UP } = require("../../src/util");

const ANALYTICS_URL = "https://api.cloudflare.com/client/v4/graphql";

class CloudflareWorkerMonitorType extends MonitorType {
    name = "Cloudflare Worker";

    /**
     * Check the Worker endpoint and compare its HTTP response with Cloudflare's
     * five-minute invocation error counter.
     * @param {import("../model/monitor")} monitor Monitor configuration
     * @param {import("../model/heartbeat")} heartbeat Heartbeat to update
     * @returns {Promise<void>} Resolves when the check succeeds
     */
    async check(monitor, heartbeat) {
        const { cloudflareApiToken, cloudflareAccountId, workerName } = monitor.config || {};
        if (!monitor.url || !cloudflareApiToken || !cloudflareAccountId || !workerName) {
            throw new Error("Cloudflare Worker monitor requires URL, API token, account ID, and Worker name");
        }

        const timeoutMs = Math.max(1000, Number(monitor.timeout || 10) * 1000);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);
        const start = Date.now();
        let response;
        let responseTime;
        try {
            response = await fetch(monitor.url, { method: "GET", signal: controller.signal });
            responseTime = Date.now() - start;
        } catch (error) {
            throw new Error(`Worker endpoint request failed: ${error.message}`);
        } finally {
            clearTimeout(timeout);
        }

        heartbeat.ping = responseTime;
        let workerErrors;
        try {
            workerErrors = await this.getWorkerErrors(cloudflareApiToken, cloudflareAccountId, workerName);
        } catch (error) {
            throw new Error(`Could not read Cloudflare Workers Analytics: ${error.message}`);
        }

        if (response.status >= 500 && workerErrors === 0) {
            throw new Error("GHOST FAILURE - HTTP 500s but dashboard says 0. You are catching errors and returning custom 500.");
        }
        if (response.status >= 500 && workerErrors > 0) {
            throw new Error("WORKER ERROR - HTTP 500 and Worker Errors match. Check logs.");
        }
        if (!response.ok) {
            throw new Error(`Worker endpoint returned HTTP ${response.status}; Cloudflare reports ${workerErrors} error(s) in the last 5 minutes`);
        }

        heartbeat.msg = responseTime > 500
            ? "SLOW - HTTP response latency is over 500 ms. Check D1/KV awaits."
            : `Worker OK - No ghost. HTTP ${response.status}, Errors match (${workerErrors} in last 5 min).`;
        heartbeat.status = UP;
    }

    /**
     * Read the five-minute Worker error aggregate from Cloudflare Analytics.
     * @param {string} token Cloudflare API token
     * @param {string} accountId Cloudflare account tag
     * @param {string} workerName Exact Worker script name
     * @returns {Promise<number>} Invocation error count
     */
    async getWorkerErrors(token, accountId, workerName) {
        const end = new Date();
        const start = new Date(end.getTime() - 5 * 60 * 1000);
        const query = `query GhostWatchWorkerErrors($accountTag: string!, $datetimeStart: string!, $datetimeEnd: string!, $scriptName: string!) {
          viewer { accounts(filter: { accountTag: $accountTag }) {
            workersInvocationsAdaptive(limit: 10000, filter: { datetime_geq: $datetimeStart, datetime_leq: $datetimeEnd, scriptName: $scriptName }) {
              sum { errors }
            }
          } }
        }`;
        const res = await fetch(ANALYTICS_URL, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ query, variables: {
                accountTag: accountId,
                datetimeStart: start.toISOString(),
                datetimeEnd: end.toISOString(),
                scriptName: workerName,
            } }),
            signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) {
            throw new Error(`Cloudflare API returned HTTP ${res.status}`);
        }
        const data = await res.json();
        if (data.errors?.length) {
            throw new Error(data.errors.map((item) => item.message).join("; "));
        }
        const rows = data.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive;
        if (!Array.isArray(rows)) {
            throw new Error("Analytics response did not contain invocation data; verify account, Worker name, and token permissions");
        }
        return rows.reduce((total, row) => {
            const errors = Number(row.sum?.errors ?? 0);
            if (!Number.isFinite(errors)) {
                throw new Error("Analytics response contained an invalid error count");
            }
            return total + errors;
        }, 0);
    }
}

module.exports = { CloudflareWorkerMonitorType };
