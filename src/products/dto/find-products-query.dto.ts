import { Type } from "class-transformer";
import { IsInt, IsNumber, IsOptional, IsPositive, IsString, Max, Min } from "class-validator";

export class FindProductsQueryDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    page?: number = 1;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    @IsOptional()
    limit?: number = 4;

    @IsString()
    @IsOptional()
    search?: string;

    @Type(() => Number)
    @IsInt()
    @IsPositive()
    @IsOptional()
    category?: number;

    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @IsOptional()
    minPrice?: number;

    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @IsOptional()
    maxPrice?: number;

    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(5)
    @IsOptional()
    minRating?: number;

    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(5)
    @IsOptional()
    maxRating?: number;
}