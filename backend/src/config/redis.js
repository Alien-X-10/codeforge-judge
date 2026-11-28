const { createClient } = require("redis");

/**
 * Stop reconnecting immediately on authentication failures; otherwise back off up to 3s.
 */
function redisReconnectStrategy(retries, cause) {
    if (cause?.message?.includes("WRONGPASS") || cause?.message?.includes("NOAUTH")) {
        return false;
    }
    return Math.min(retries * 100, 3000);
}

const redisClient = createClient({
    username: process.env.REDIS_USERNAME || undefined,
    password: process.env.REDIS_PASSWORD || undefined,
    socket: {
        host: process.env.REDIS_HOST,
        port: Number(process.env.REDIS_PORT),
        reconnectStrategy: redisReconnectStrategy,
    },
});

redisClient.on("ready", () => {
    console.log("✅ Redis Connected");
});

redisClient.on("error", (err) => {
    console.error("Redis Error:", err.message || err);
});

redisClient.reconnectStrategy = redisReconnectStrategy;

module.exports = redisClient;
