import amqplib from "amqplib";
import { db } from "./db";
import { notifications } from "./db/schema";

const RABBITMQ_URL =
  process.env.RABBITMQ_URL || "amqp://guest:guest@localhost:5672";
const EXCHANGE_NAME = "suilens.events";
const QUEUE_NAME = "notification-service.order-events";

export async function startConsumer() {
  let retries = 0;
  const maxRetries = 10;

  while (retries < maxRetries) {
    try {
      const connection = await amqplib.connect(RABBITMQ_URL);
      const channel = await connection.createChannel();
      await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: true });
      await channel.assertQueue(QUEUE_NAME, { durable: true });
      await channel.bindQueue(QUEUE_NAME, EXCHANGE_NAME, "order.*");

      console.log("Notification consumer started, waiting for messages...");

      channel.consume(QUEUE_NAME, async (msg) => {
        if (!msg) return;
        try {
          const event = JSON.parse(msg.content.toString());
          console.log(`Received event: ${event.event}`, event.data);

          if (event.event === "order.placed") {
            const {
              orderId,
              customerName,
              customerEmail,
              lensName,
              branchCode,
            } = event.data;
            await db.insert(notifications).values({
              orderId,
              type: "order_placed",
              recipient: customerEmail,
              message: `Hi ${customerName}, pesanan Anda untuk ${lensName} di cabang ${branchCode} telah berhasil dibuat.`,
            });
            console.log(`Notification saved for order ${orderId}`);
          }

          if (event.event === "order.cancelled") {
            const { orderId, customerName, customerEmail, lensName } =
              event.data;
            await db.insert(notifications).values({
              orderId,
              type: "order_cancelled",
              recipient: customerEmail,
              message: `Hi ${customerName}, pesanan Anda untuk ${lensName} telah dibatalkan.`,
            });
            console.log(`Cancellation notification saved for order ${orderId}`);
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
