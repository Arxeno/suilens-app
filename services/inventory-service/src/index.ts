import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { inventoryRoutes } from "./routes/inventory.routes";
import { startConsumer } from "./consumer";

const app = new Elysia()
  .use(cors())
  .use(inventoryRoutes)
  .get("/health", () => ({ status: "ok", service: "inventory-service" }))
  .listen(3003);

console.log(
  `Inventory Service running at http://localhost:${app.server?.port}`,
);

// Start consuming order.cancelled events
startConsumer().catch((err) => {
  console.error("Failed to start inventory consumer:", err);
  process.exit(1);
});
