import { Body, Controller, Post } from "@nestjs/common";
import { InventoryService } from "./inventory.service";
import { CreateInventoryDto } from "./dto/inventory.dto";

@Controller("inventory")
export class InventoryController {
  constructor(private inventoryService: InventoryService) {}

  @Post()
  async createInventory(@Body() body: CreateInventoryDto) {
    console.log("POST /inventory received: ", body);
    const result = await this.inventoryService.addInventory(body);
    console.log("inventory created: ", result);
    return result;
  }
}
