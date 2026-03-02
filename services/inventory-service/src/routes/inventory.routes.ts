import { Elysia, t } from "elysia";
import { db } from "../db";
import { inventory, branches, reservations } from "../db/schema";
import { eq, and, sql } from "drizzle-orm";

export const inventoryRoutes = new Elysia({ prefix: "/api" })
  // Get all branches
  .get("/branches", async () => {
    return db.select().from(branches);
  })
  // Get inventory for a specific lens across all branches
  .get(
    "/inventory/lenses/:lensId",
    async ({ params }) => {
      const results = await db
        .select({
          id: inventory.id,
          lensId: inventory.lensId,
          branchCode: inventory.branchCode,
          totalQuantity: inventory.totalQuantity,
          availableQuantity: inventory.availableQuantity,
        })
        .from(inventory)
        .where(eq(inventory.lensId, params.lensId));

      // Enrich with branch info
      const branchList = await db.select().from(branches);
      const branchMap = Object.fromEntries(branchList.map((b) => [b.code, b]));

      return results.map((item) => ({
        ...item,
        branch: branchMap[item.branchCode] || null,
      }));
    },
    {
      params: t.Object({ lensId: t.String() }),
    },
  )
  // Reserve stock (called synchronously by Order Service)
  .post(
    "/inventory/reserve",
    async ({ body, set }) => {
      const { orderId, lensId, branchCode, quantity } = body;

      // Check if already reserved for this order (idempotent)
      const existingReservation = await db
        .select()
        .from(reservations)
        .where(eq(reservations.orderId, orderId));

      if (
        existingReservation.length > 0 &&
        existingReservation[0].released === 0
      ) {
        return { success: true, message: "Already reserved for this order" };
      }

      // Find inventory record
      const inv = await db
        .select()
        .from(inventory)
        .where(
          and(
            eq(inventory.lensId, lensId),
            eq(inventory.branchCode, branchCode),
          ),
        );

      if (!inv[0]) {
        set.status = 409;
        return { error: `Lens not available at branch ${branchCode}` };
      }

      if (inv[0].availableQuantity < quantity) {
        set.status = 409;
        return {
          error: `Insufficient stock at branch ${branchCode}. Available: ${inv[0].availableQuantity}`,
        };
      }

      // Decrease available quantity
      await db
        .update(inventory)
        .set({
          availableQuantity: sql`${inventory.availableQuantity} - ${quantity}`,
        })
        .where(
          and(
            eq(inventory.lensId, lensId),
            eq(inventory.branchCode, branchCode),
          ),
        );

      // Record reservation for idempotency tracking
      await db.insert(reservations).values({
        orderId,
        lensId,
        branchCode,
        quantity,
        released: 0,
      });

      console.log(
        `Reserved ${quantity} unit(s) of lens ${lensId} at branch ${branchCode} for order ${orderId}`,
      );
      return { success: true, message: "Stock reserved successfully" };
    },
    {
      body: t.Object({
        orderId: t.String(),
        lensId: t.String(),
        branchCode: t.String(),
        quantity: t.Number(),
      }),
    },
  )
  // Release stock (can be called via API or event)
  .post(
    "/inventory/release",
    async ({ body, set }) => {
      const { orderId, lensId, branchCode, quantity } = body;

      // Check reservation exists and hasn't been released (idempotent)
      const reservation = await db
        .select()
        .from(reservations)
        .where(eq(reservations.orderId, orderId));

      if (!reservation[0]) {
        // No reservation found — nothing to release
        return {
          success: true,
          message:
            "No reservation found for this order (already released or never reserved)",
        };
      }

      if (reservation[0].released === 1) {
        // Already released — idempotent
        return {
          success: true,
          message: "Stock already released for this order",
        };
      }

      // Increase available quantity
      await db
        .update(inventory)
        .set({
          availableQuantity: sql`${inventory.availableQuantity} + ${reservation[0].quantity}`,
        })
        .where(
          and(
            eq(inventory.lensId, reservation[0].lensId),
            eq(inventory.branchCode, reservation[0].branchCode),
          ),
        );

      // Mark reservation as released
      await db
        .update(reservations)
        .set({ released: 1 })
        .where(eq(reservations.orderId, orderId));

      console.log(
        `Released ${reservation[0].quantity} unit(s) for order ${orderId}`,
      );
      return { success: true, message: "Stock released successfully" };
    },
    {
      body: t.Object({
        orderId: t.String(),
        lensId: t.String(),
        branchCode: t.String(),
        quantity: t.Number(),
      }),
    },
  );
