import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { startConsumer } from "./consumer";

const app = new Elysia()
  .use(cors())
  .get("/health", () => ({ status: "ok", service: "notification-service" }))
  .listen(3004);

console.log(
  `Notification Service running at http://localhost:${app.server?.port}`,
);

// Start consuming events
startConsumer().catch((err) => {
  console.error("Failed to start consumer:", err);
  process.exit(1);
});
