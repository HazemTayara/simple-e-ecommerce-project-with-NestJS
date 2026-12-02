import { IsInt, IsPositive } from 'class-validator';

export class OrderedProductsDto {
    @IsInt({ message: 'Product id must be an integer.' })
    @IsPositive({ message: 'Product id must be a positive number.' })
    id: number;

    @IsInt({ message: 'Quantity must be an integer.' })
    @IsPositive({ message: 'Quantity must be greater than zero.' })
    productQuantity: number;
}