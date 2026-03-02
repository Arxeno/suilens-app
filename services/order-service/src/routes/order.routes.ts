import { Elysia, t } from "elysia";
import { db } from "../db";
import { orders } from "../db/schema";
import { eq } from "drizzle-orm";
import { publishEvent } from "../events";

const CATALOG_SERVICE_URL =
  process.env.CATALOG_SERVICE_URL || "http://localhost:3001";
const INVENTORY_SERVICE_URL =
  process.env.INVENTORY_SERVICE_URL || "http://localhost:3003";

export const orderRoutes = new Elysia({ prefix: "/api" })
  .get("/orders", async () => {
    return db.select().from(orders);
  })
  .get(
    "/orders/:id",
    async ({ params, set }) => {
      const results = await db
        .select()
        .from(orders)
        .where(eq(orders.id, params.id));
      if (!results[0]) {
        set.status = 404;
        return { error: "Order not found" };
      }
      return results[0];
    },
    {
      params: t.Object({ id: t.String() }),
    },
  )
  .post(
    "/orders",
    async ({ body, set }) => {
      try {
        // 1. Fetch lens from Catalog Service (sync)
        const lensRes = await fetch(
          `${CATALOG_SERVICE_URL}/api/lenses/${body.lensId}`,
        );
        if (!lensRes.ok) {
          set.status = 404;
          return { error: "Lens not found in catalog" };
        }
        const lens = (await lensRes.json()) as any;

        // 2. Calculate price
        const start = new Date(body.startDate);
        const end = new Date(body.endDate);
        const days = Math.ceil(
          (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
        );
        if (days <= 0) {
          set.status = 400;
          return { error: "End date must be after start date" };
        }
        const totalPrice = (days * parseFloat(lens.dayPrice)).toFixed(2);

        // 3. Reserve inventory (sync call to Inventory Service)
        // We create the order first to get an orderId, then reserve
        const [order] = await db
          .insert(orders)
          .values({
            customerName: body.customerName,
            customerEmail: body.customerEmail,
            lensId: body.lensId,
            lensSnapshot: {
              modelName: lens.modelName,
              manufacturerName: lens.manufacturerName,
              dayPrice: lens.dayPrice,
              mountType: lens.mountType,
            },
            branchCode: body.branchCode,
            startDate: start,
            endDate: end,
            totalPrice,
            status: "pending",
          })
          .returning();

        // 4. Reserve stock in Inventory Service
        const reserveRes = await fetch(
          `${INVENTORY_SERVICE_URL}/api/inventory/reserve`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: order.id,
              lensId: body.lensId,
              branchCode: body.branchCode,
              quantity: 1,
            }),
          },
        );

        if (!reserveRes.ok) {
          // Rollback: delete the order if reservation fails
          await db.delete(orders).where(eq(orders.id, order.id));
          const errorData = (await reserveRes.json()) as any;
          set.status = 409;
          return {
            error:
              errorData.error || "Failed to reserve inventory — out of stock",
          };
        }

        // 5. Update order to confirmed
        const [confirmedOrder] = await db
          .update(orders)
          .set({ status: "confirmed" })
          .where(eq(orders.id, order.id))
          .returning();

        // 6. Publish order.placed event (async notification)
        await publishEvent("order.placed", {
          orderId: confirmedOrder.id,
          customerName: body.customerName,
          customerEmail: body.customerEmail,
          lensName: lens.modelName,
          branchCode: body.branchCode,
          totalPrice,
        });

        return confirmedOrder;
      } catch (error: any) {
        console.error("Error creating order:", error);
        set.status = 500;
        return { error: error.message || "Internal server error" };
      }
    },
    {
      body: t.Object({
        customerName: t.String(),
        customerEmail: t.String(),
        lensId: t.String(),
        branchCode: t.String(),
        startDate: t.String(),
        endDate: t.String(),
      }),
    },
  )
  .patch(
    "/orders/:id/cancel",
    async ({ params, set }) => {
      try {
        // 1. Find the order
        const results = await db
          .select()
          .from(orders)
          .where(eq(orders.id, params.id));
        if (!results[0]) {
          set.status = 404;
          return { error: "Order not found" };
        }

        const order = results[0];

        if (order.status === "cancelled") {
          set.status = 400;
          return { error: "Order is already cancelled" };
        }

        if (order.status === "returned") {
          set.status = 400;
          return { error: "Cannot cancel a returned order" };
        }

        // 2. Update status to cancelled
        const [cancelledOrder] = await db
          .update(orders)
          .set({ status: "cancelled" })
          .where(eq(orders.id, params.id))
          .returning();

        // 3. Publish order.cancelled event for compensating action
        await publishEvent("order.cancelled", {
          orderId: cancelledOrder.id,
          lensId: cancelledOrder.lensId,
          branchCode: cancelledOrder.branchCode,
          quantity: 1,
          customerName: cancelledOrder.customerName,
          customerEmail: cancelledOrder.customerEmail,
          lensName:
            (cancelledOrder.lensSnapshot as any)?.modelName || "Unknown",
        });

        return cancelledOrder;
      } catch (error: any) {
        console.error("Error cancelling order:", error);
        set.status = 500;
        return { error: error.message || "Internal server error" };
      }
    },
    {
      params: t.Object({ id: t.String() }),
    },
  );
