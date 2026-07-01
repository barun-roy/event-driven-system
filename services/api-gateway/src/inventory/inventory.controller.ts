import { Body, Controller, Post } from "@nestjs/common";
import { InventoryService } from "./inventory.service";

@Controller("inventory")
export class InventoryController {
  constructor(private inventoryService: InventoryService) {}

  @Post()
  async addInventory(@Body() body: any) {
    return await this.inventoryService.addInventory(body);
  }
}
