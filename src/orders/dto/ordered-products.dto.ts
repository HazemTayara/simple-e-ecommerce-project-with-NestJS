import { IsNotEmpty, IsNumber, IsPositive } from "class-validator";
import { ProductEntity } from "../../products/entities/product.entity";
import { OrderEntity } from "../entities/order.entity";

export class OrderedProductsDto {
    @IsNumber()
    id: number

    @IsNumber({}, { message: 'Quntity should be number' })
    @IsPositive({ message: 'Quantity can not be negative' })
    productQuantity: number;
}