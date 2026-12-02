import { UserEntity } from './../users/entities/user.entity';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateReviewDto } from './dto/create-review.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { ReviewEntity } from './entities/review.entity';
import { Repository } from 'typeorm';
import { ProductsService } from '../products/products.service';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(ReviewEntity) private readonly reviewRepository: Repository<ReviewEntity>,
    private readonly productService: ProductsService) { }

  async create(createReviewDto: CreateReviewDto, currentUser: UserEntity): Promise<ReviewEntity> {
    const product = await this.productService.findOne(createReviewDto.productId);
    let review = await this.findOneByUserAndProduct(currentUser.id, createReviewDto.productId);
    if (!review) {
      review = this.reviewRepository.create(createReviewDto);
      review.user = currentUser;
      review.product = product;
    } else {
      review.comment = createReviewDto.comment;
      review.rating = createReviewDto.rating;
    }
    return await this.reviewRepository.save(review);
  }

  findAll() {
    return this.reviewRepository.find({
      relations: {
        product: true,
      }
    });
  }

  async findAllByProduct(id: number): Promise<ReviewEntity[]> {
    const product = await this.productService.findOne(id);
    return await this.reviewRepository.find({
      where: { product: { id } },
      relations: {
        product: true
      }
    })
  }

  async findOne(id: number): Promise<ReviewEntity> {
    const review = await this.reviewRepository.findOne({
      where: { id: id },
      relations: {
        user: true,
        product: {
          category: true
        }
      }
    });
    if (!review) throw new NotFoundException('Review not found')
    return review;
  }

  async remove(id: number, currentUser: UserEntity) {
    const review = await this.findOne(id);
    if (review.user.id === currentUser.id) {
      return this.reviewRepository.remove(review);
    }
    throw new BadRequestException('You are not authorized to delete this review');
  }

  async findOneByUserAndProduct(userId: number, productId: number) {
    return await this.reviewRepository.findOne(
      {
        where: {
          user: {
            id: userId
          },
          product: {
            id: productId
          }
        },
        relations: {
          user: true,
          product: {
            category: true
          }
        }
      })
  }
}
