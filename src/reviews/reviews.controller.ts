import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, ParseIntPipe } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { AuthenticationGuard } from '../utility/guards/authentication.guard';
import { CurrentUser } from '../utility/decorators/current-user.decorator';
import { UserEntity } from '../users/entities/user.entity';
import { ReviewEntity } from './entities/review.entity';
import { AuthorizeGuard } from '../utility/guards/authorization.guard';
import { Roles } from '../utility/common/user-roles.enum';
import { AuthorizeRoles } from '../utility/decorators/authorize-roles.decorator';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) { }

  @UseGuards(AuthenticationGuard)
  @Get('/product/:id')
  async findAllByProduct(@Param('id', ParseIntPipe) id: number): Promise<ReviewEntity[]> {
    return await this.reviewsService.findAllByProduct(id);
  }

  @UseGuards(AuthenticationGuard)
  @Post()
  async create(@Body() createReviewDto: CreateReviewDto, @CurrentUser() currentUser: UserEntity): Promise<ReviewEntity> {
    return await this.reviewsService.create(createReviewDto, currentUser);
  }

  @UseGuards(AuthenticationGuard)
  @Get()
  findAll() {
    return this.reviewsService.findAll();
  }

  @UseGuards(AuthenticationGuard)
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<ReviewEntity> {
    return await this.reviewsService.findOne(id);
  }

  @UseGuards(AuthenticationGuard, AuthorizeGuard)
  @AuthorizeRoles(Roles.ADMIN, Roles.USER)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() currentUser: UserEntity) {
    return this.reviewsService.remove(id, currentUser);
  }
}
