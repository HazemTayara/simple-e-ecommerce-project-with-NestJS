import { IsArray, IsNotEmpty, IsNumber, IsPositive, IsString, Min } from "class-validator";

export class CreateProductDto {

    @IsNotEmpty({ message: 'Title cannot be blank.' })
    @IsString()
    title: string;

    @IsNotEmpty({ message: 'Description cannot be empty.' })
    @IsString()
    description: string;

    @IsNotEmpty({ message: 'Price should not be empty.' })
    @IsNumber({ maxDecimalPlaces: 2 }, { message: 'price should be number and max decimal precission 2.' })
    @IsPositive({ message: 'Price should be a positive number' })
    price: number;

    @IsNotEmpty({ message: 'Stock should not be empty.' })
    @IsNumber({}, { message: 'Stock should be number' })
    @Min(0, { message: 'Stock cannot be negative' })
    stock: number;

    @IsNotEmpty({ message: 'Images should to be empty.' })
    @IsArray({ message: 'Images should be in array format' })
    images: string[];

    @IsNotEmpty({ message: 'category should to be empty.' })
    @IsNumber({}, { message: 'category id should be number' })
    category: number;
}
