import { Body, Controller, Get, Post } from "@nestjs/common";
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

  @Get()
  async getInventory() {
    console.log('GET /inventory')
    const result = await this.inventoryService.getInventory()
    console.log('inventory list', result)
    return result
  }
}
