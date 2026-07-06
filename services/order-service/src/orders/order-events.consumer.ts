import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { Kafka } from "kafkajs";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Order } from "./orders.entity";
import { ProcessedEvent } from "../processed-events/processed-event.entity";
import { KafkaService } from "../kafka/kafka.service";

interface OrderEventEnvelope {
  type?: string;
  orderId?: string;
  productId?: string;
  quantity?: number;
  status?: "SUCCESS" | "FAILED";
}

interface PaymentEvent {
  orderId: string;
  status?: "SUCCESS" | "FAILED";
}

interface InventoryEvent {
  orderId: string;
  productId?: string;
  quantity?: number;
}

type OrderStatus = "CREATED" | "PAYMENT_COMPLETED" | "COMPLETED" | "FAILED";

@Injectable()
export class OrderEventsConsumer implements OnModuleInit {
  private readonly logger = new Logger(OrderEventsConsumer.name);

  private kafka = new Kafka({
    clientId: "order-service-consumer",
    brokers: [process.env.KAFKA_BROKER || "redpanda:9092"],
  });

  private consumer = this.kafka.consumer({ groupId: "order-group" });

  constructor(
    @InjectRepository(Order)
    private orderRepo: Repository<Order>,

    @InjectRepository(ProcessedEvent)
    private processedRepo: Repository<ProcessedEvent>,

    private kafkaService: KafkaService,
  ) {}

  async onModuleInit() {
    this.logger.log("Starting Order Events Consumer...");

    await this.consumer.connect();

    await this.consumer.subscribe({ topic: "payment" });
    await this.consumer.subscribe({ topic: "inventory" });

    this.logger.log("Listening to payment and inventory events for orders...");

    await this.consumer.run({
      eachMessage: async ({ topic, message }) => {
        try {
          const raw = message.value?.toString() || "{}";
          const event = JSON.parse(raw) as OrderEventEnvelope;
          const eventType = event.type;

          this.logger.log(`Received ${topic}:${eventType}: ${raw}`);

          if (topic === "payment") {
            if (eventType === "success" && event.orderId) {
              await this.updateOrderStatus(event.orderId, "PAYMENT_COMPLETED");
            }

            if (eventType === "failed" && event.orderId) {
              await this.updateOrderStatus(event.orderId, "FAILED");
            }

            if (eventType === "refunded" && event.orderId) {
              await this.handlePaymentRefunded({ orderId: event.orderId });
            }
          }

          if (topic === "inventory") {
            if (eventType === "updated" && event.orderId) {
              await this.handleInventoryUpdated({
                orderId: event.orderId,
                productId: event.productId,
                quantity: event.quantity,
              });
            }

            if (eventType === "failed" && event.orderId) {
              await this.handleInventoryFailed({
                orderId: event.orderId,
                productId: event.productId,
              });
            }
          }
        } catch (error) {
          this.logger.error("Failed to process event", error);
        }
      },
    });
  }

  async updateOrderStatus(orderId: string, status: OrderStatus) {

    const eventId = `${orderId}-${status}`;

    //check for duplicate
    const exists = await this.processedRepo.findOne({ where: { eventId } });

    if (exists) {
      this.logger.warn(`Duplicate event skipped: ${eventId}`);
      return;
    }

    const result = await this.orderRepo.update(orderId, {
      status,
    });

    if (result.affected === 0) {
      this.logger.warn(`Order ${orderId} not found`);
      return;
    }

    //mark processed
    await this.processedRepo.save({ eventId });

    this.logger.log(`Order ${orderId} updated to ${status}`);
  }

  async handleInventoryUpdated(data: InventoryEvent) {
    const eventId = `${data.orderId}-INVENTORY_UPDATED`;

    const exists = await this.processedRepo.findOne({
      where: { eventId },
    });

    if (exists) {
      this.logger.warn(`Duplicate inventory event skipped: ${eventId}`);
      return;
    }

    const order = await this.orderRepo.findOne({
      where: { id: data.orderId },
    });

    if (!order) {
      this.logger.warn(`Order ${data.orderId} not found`);
      return;
    }

    if (order.status !== "PAYMENT_COMPLETED") {
      this.logger.warn(`Order not ready for completion`);
      return;
    }

    await this.orderRepo.update(data.orderId, {
      status: "COMPLETED",
    });

    // mark processed BEFORE emitting (important)
    await this.processedRepo.save({ eventId });

    await this.kafkaService.sendEvent("order", {
      type: "confirmed",
      orderId: data.orderId,
    });

    this.logger.log(`Order confirmed: ${data.orderId}`);
  }

  async handleInventoryFailed(data: InventoryEvent) {
    this.logger.error(`Inventory failed for ${data.orderId}`);
    const eventId = `${data.orderId}-INVENTORY_FAILED`;

    const exists = await this.processedRepo.findOne({
      where: { eventId },
    });

    if (exists) {
      this.logger.warn(`Duplicate inventory event skipped: ${eventId}`);
      return;
    }

    // mark processed BEFORE emitting (important)
    await this.processedRepo.save({ eventId });

    await this.kafkaService.sendEvent("payment", {
      type: "refund",
      orderId: data.orderId,
    });
  }

  async handlePaymentRefunded(data: { orderId: string }) {
    const eventId = `${data.orderId}-PAYMENT_REFUNDED`;

    const exists = await this.processedRepo.findOne({
      where: { eventId },
    });

    if (exists) {
      this.logger.warn(`Duplicate payment refund event skipped ${eventId}`);
      return;
    }

    await this.orderRepo.update(data.orderId, {
      status: "FAILED",
    });

    // mark processed BEFORE emitting (important)
    await this.processedRepo.save({ eventId });

    await this.kafkaService.sendEvent("order", {
      type: "cancelled",
      orderId: data.orderId,
    });

    this.logger.log(`Order cancelled: ${data.orderId}`);
  }
}
