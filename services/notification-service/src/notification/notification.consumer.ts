import { Injectable, OnModuleInit, Logger } from "@nestjs/common";
import { Kafka } from "kafkajs";
import { EmailService } from "./email.service";

type NotificationEvent = {
  orderId: string;
};

export function getNotificationEventKey(topic: string, event: any): string {
  const orderId = event?.orderId ?? event?.order?.id ?? "unknown";
  const eventType = event?.type ?? "unknown";
  return `${topic}:${eventType}:${orderId}`;
}

@Injectable()
export class NotificationConsumer implements OnModuleInit {
  private readonly logger = new Logger(NotificationConsumer.name);
  private readonly processedNotifications = new Set<string>();

  private kafka = new Kafka({
    clientId: "notification-service",
    brokers: [process.env.KAFKA_BROKER || "redpanda:9092"],
  });

  private consumer = this.kafka.consumer({
    groupId: "notification-group",
  });

  constructor(private emailService: EmailService) {}

  async onModuleInit() {
    await this.consumer.connect();

    await this.consumer.subscribe({ topic: "payment" });
    await this.consumer.subscribe({ topic: "order" });

    this.logger.log("Listening to payment and order topics from notification service");

    await this.consumer.run({
      eachMessage: async ({ topic, message }) => {
        const raw = message.value?.toString() || "{}";
        const event: any = JSON.parse(raw);
        const eventKey = getNotificationEventKey(topic, event);

        if (this.processedNotifications.has(eventKey)) {
          this.logger.warn(`Skipping duplicate notification event: ${eventKey}`);
          return;
        }

        this.processedNotifications.add(eventKey);

        try {
          if (topic === "payment") {
            if (event.type === "success") {
              await this.emailService.sendEmail(
                "boron.roy@gmail.com",
                "Payment Received",
                `Payment for order ${event.orderId} has been processed. We will notify you when the order is confirmed or cancelled.`,
              );
            }

            if (event.type === "failed") {
              await this.emailService.sendEmail(
                "boron.roy@gmail.com",
                "Payment Failed",
                `Payment for order ${event.orderId} failed`,
              );
            }
          }

          if (topic === "order") {
            if (event.type === "confirmed") {
              await this.emailService.sendEmail(
                "boron.roy@gmail.com",
                "Order Confirmed",
                `Your order ${event.orderId} is confirmed!`,
              );
            }

            if (event.type === "cancelled") {
              await this.emailService.sendEmail(
                "boron.roy@gmail.com",
                "Order Cancelled",
                `Order ${event.orderId} was cancelled and refunded`,
              );
            }
          }
        } catch (error) {
          this.processedNotifications.delete(eventKey);
          throw error;
        }
      },
    });
  }
}
