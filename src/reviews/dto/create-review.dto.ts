import { IsInt, IsNotEmpty, IsNumber, IsString, Max, Min } from "class-validator";

export class CreateReviewDto {
    @IsNotEmpty({ message: "rating should not be empty" })
    @IsInt()
    @Min(1, { message: "rating should be at least 1" })
    @Max(5, { message: "rating should not be more than 5" })
    rating: number;

    @IsString()
    comment: string;

    @IsNotEmpty({ message: 'Product should not be empty.' })
    @IsInt({ message: 'Product should be an integer' })
    productId: number
}
