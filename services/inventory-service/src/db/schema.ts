import { pgTable, uuid, varchar, integer, unique } from "drizzle-orm/pg-core";

export const branches = pgTable("branches", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  address: varchar("address", { length: 500 }).notNull(),
});

export const inventory = pgTable(
  "inventory",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lensId: uuid("lens_id").notNull(),
    branchCode: varchar("branch_code", { length: 20 }).notNull(),
    totalQuantity: integer("total_quantity").notNull().default(0),
    availableQuantity: integer("available_quantity").notNull().default(0),
  },
  (table) => [unique("uq_lens_branch").on(table.lensId, table.branchCode)],
);

// Track which orders have reserved/released stock (for idempotency)
export const reservations = pgTable("reservations", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().unique(),
  lensId: uuid("lens_id").notNull(),
  branchCode: varchar("branch_code", { length: 20 }).notNull(),
  quantity: integer("quantity").notNull(),
  released: integer("released").notNull().default(0), // 0 = reserved, 1 = released
});
