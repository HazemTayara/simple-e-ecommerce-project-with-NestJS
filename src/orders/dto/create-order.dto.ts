import { Type } from 'class-transformer';
import { ArrayNotEmpty, IsArray, ValidateNested } from 'class-validator';
import { CreateShippingDto } from './create-shipping.dto';
import { OrderedProductsDto } from './ordered-products.dto';

export class CreateOrderDto {
    @Type(() => CreateShippingDto)
    @ValidateNested()
    shippingAddress: CreateShippingDto;

    @IsArray({ message: 'Ordered products must be an array.' })
    @ArrayNotEmpty({ message: 'Ordered products cannot be empty.' })
    @Type(() => OrderedProductsDto)
    @ValidateNested({ each: true })
    orderedProducts: OrderedProductsDto[];
}