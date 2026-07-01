import { Injectable } from "@nestjs/common";
import axios from "axios";

@Injectable()
export class InventoryService {
  async addInventory(data: any) {
    const response = await axios.post(
      "http://inventory-service:3002/inventory",
      data,
    );

    return response.data;
  }
}
