import { Elysia, t } from "elysia";
import { db } from "../db";
import { lenses } from "../db/schema";
import { eq } from "drizzle-orm";

export const catalogRoutes = new Elysia({ prefix: "/api" })
  .get("/lenses", async () => {
    return db.select().from(lenses);
  })
  .get(
    "/lenses/:id",
    async ({ params, set }) => {
      const results = await db
        .select()
        .from(lenses)
        .where(eq(lenses.id, params.id));
      if (!results[0]) {
        set.status = 404;
        return { error: "Lens not found" };
      }
      return results[0];
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    },
  );
