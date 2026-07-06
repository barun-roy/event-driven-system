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

  async getInventory() {
    const response = await axios.get("http://inventory-service:3002/inventory");
    return response.data;
  }
}
