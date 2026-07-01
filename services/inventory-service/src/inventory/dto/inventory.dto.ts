import { IsNumber, IsString } from "class-validator";

export class CreateInventoryDto {
  @IsString()
  productId!: string;

  @IsNumber()
  stock!: number;
}
