import { Module } from "@nestjs/common";
import { OrdersController } from "./orders/orders.controller";
import { OrdersService } from "./orders/orders.service";
import { InventoryController } from "./inventory/inventory.controller";
import { InventoryService } from "./inventory/inventory.service";

@Module({
  controllers: [OrdersController, InventoryController],
  providers: [OrdersService, InventoryService],
})
export class AppModule {}
