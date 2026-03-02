import amqplib from "amqplib";
import { db } from "./db";
import { reservations, inventory } from "./db/schema";
import { eq, and, sql } from "drizzle-orm";

const RABBITMQ_URL =
  process.env.RABBITMQ_URL || "amqp://guest:guest@localhost:5672";
const EXCHANGE_NAME = "suilens.events";
const QUEUE_NAME = "inventory-service.order-events";

export async function startConsumer() {
  let retries = 0;
  const maxRetries = 10;

  while (retries < maxRetries) {
    try {
      const connection = await amqplib.connect(RABBITMQ_URL);
      const channel = await connection.createChannel();
      await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: true });
      await channel.assertQueue(QUEUE_NAME, { durable: true });
      await channel.bindQueue(QUEUE_NAME, EXCHANGE_NAME, "order.cancelled");

      console.log(
        "Inventory consumer started, waiting for cancellation events...",
      );

      channel.consume(QUEUE_NAME, async (msg) => {
        if (!msg) return;
        try {
          const event = JSON.parse(msg.content.toString());
          console.log(`Received event: ${event.event}`, event.data);

          if (event.event === "order.cancelled") {
            const { orderId, lensId, branchCode, quantity } = event.data;

            // Idempotent release: check if reservation exists and hasn't been released
            const reservation = await db
              .select()
              .from(reservations)
              .where(eq(reservations.orderId, orderId));

            if (!reservation[0]) {
              console.log(
                `No reservation found for order ${orderId}, skipping release.`,
              );
              channel.ack(msg);
              return;
            }

            if (reservation[0].released === 1) {
              console.log(
                `Stock already released for order ${orderId}, skipping (idempotent).`,
              );
              channel.ack(msg);
              return;
            }

            // Release stock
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
              `Released ${reservation[0].quantity} unit(s) for cancelled order ${orderId}`,
            );
          }

          channel.ack(msg);
        } catch (error) {
          console.error("Error processing message:", error);
          channel.nack(msg, false, true);
        }
      });

      return;
    } catch (error) {
      retries++;
      console.log(
        `Failed to connect to RabbitMQ (attempt ${retries}/${maxRetries}), retrying in 3s...`,
      );
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }

  throw new Error("Failed to connect to RabbitMQ after max retries");
}
