import { IsEmpty, IsNotEmpty, IsNumber, IsString } from "class-validator";
import { Column } from "typeorm";

export class CreateReviewDto {
    @IsNotEmpty({ message: "rating should not be empty" })
    @IsNumber()
    rating: number;

    @IsString()
    comment: string;

    @IsNotEmpty({ message: 'Product should not be empty.' })
    @IsNumber({}, { message: 'Product should be a nummber' })
    productId: number
}
