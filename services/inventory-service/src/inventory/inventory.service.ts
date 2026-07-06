import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, DataSource } from "typeorm";
import { Inventory } from "./inventory.entity";
import { CreateInventoryDto } from "./dto/inventory.dto";

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    @InjectRepository(Inventory)
    private inventoryRepo: Repository<Inventory>,
    private dataSource: DataSource,
  ) {}

  async decreaseStock(productId: string, quantity: number) {
    return this.dataSource.transaction(async (manager) => {
      //LOCK ROW (CRITICAL)
      const item = await manager.findOne(Inventory, {
        where: { productId },
        lock: { mode: "pessimistic_write" }, //key
      });

      if (!item) {
        throw new Error(`Product ${productId} not found`);
      }

      if (item.stock < quantity) {
        throw new Error(`Insufficient stock for ${productId}`);
      }

      item.stock -= quantity;

      await manager.save(item);

      this.logger.log(`Stock updated: ${productId} → remaining ${item.stock}`);
    });
  }

  async addInventory(inventory: CreateInventoryDto) {
    try {
      // console.log('inventory------->',inventory)
      //create inventory
      const newInventory = this.inventoryRepo.create({
        ...inventory,
      });
      //save inventory
      const savedInventory = await this.inventoryRepo.save(newInventory);
      return savedInventory;
    } catch (error) {
      console.log("inventory error", error);
      throw new Error("Something went wrong when adding new inventory");
    }
  }

  async getInventory() {
    try {
      const inventoryList = await this.inventoryRepo.find();
      return inventoryList;
    } catch (error) {
      console.log("inventory fetch error", error);
      throw new Error("Something went wrong when adding new inventory");
    }
  }
}
