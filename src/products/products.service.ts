import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike, Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductEntity } from './entities/product.entity';
import { UserEntity } from '../users/entities/user.entity';
import { CategoriesService } from '../categories/categories.service';
import { OrderStatus } from '../orders/enums/order.status.enum';
import { ReviewEntity } from '../reviews/entities/review.entity';
import { OrderEntity } from '../orders/entities/order.entity';
import { OrdersProductsEntity } from '../orders/entities/orders-product.entity';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(ProductEntity)
    private readonly productRepository: Repository<ProductEntity>,
    @InjectRepository(ReviewEntity)
    private readonly reviewRepository: Repository<ReviewEntity>,
    @InjectRepository(OrderEntity)
    private readonly orderRepository: Repository<OrderEntity>,
    private readonly categoryService: CategoriesService,
  ) { }

  async create(createProductDto: CreateProductDto, currentUser: UserEntity): Promise<ProductEntity> {
    const product = this.productRepository.create({
      ...createProductDto,
      category: { id: createProductDto.category },
      addedBy: { id: currentUser.id },
    });
    return await this.productRepository.save(product);
  }

  async findAll(query: any) {
    const limit = Number(query.limit) || 4;
    const page = Number(query.page) || 1;

    const where: any = {};
    if (query.search) where.title = ILike(`%${query.search}%`);
    if (query.category) where.category = { id: Number(query.category) };

    const minPrice = query.minPrice !== undefined ? Number(query.minPrice) : undefined;
    const maxPrice = query.maxPrice !== undefined ? Number(query.maxPrice) : undefined;
    if (minPrice !== undefined && maxPrice !== undefined) {
      where.price = Between(minPrice, maxPrice);
    } else if (minPrice !== undefined) {
      where.price = MoreThanOrEqual(minPrice);
    } else if (maxPrice !== undefined) {
      where.price = LessThanOrEqual(maxPrice);
    }

    const minRating = query.minRating !== undefined ? Number(query.minRating) : undefined;
    const maxRating = query.maxRating !== undefined ? Number(query.maxRating) : undefined;
    const hasRatingFilter = minRating !== undefined || maxRating !== undefined;

    const [data, total] = await this.productRepository.findAndCount({
      where,
      relations: { category: true },
      order: { createdAt: 'DESC' },
      ...(hasRatingFilter ? {} : { skip: (page - 1) * limit, take: limit }),
    });

    const ids = data.map(p => p.id);
    const ratings = ids.length
      ? await this.reviewRepository
        .createQueryBuilder('r')
        .select('r.productId', 'productId')
        .addSelect('ROUND(AVG(r.rating)::numeric, 2)', 'avgRating')
        .addSelect('COUNT(r.id)', 'reviewCount')
        .where('r.productId IN (:...ids)', { ids })
        .groupBy('r.productId')
        .getRawMany()
      : [];

    const map = new Map(ratings.map(r => [r.productId, r]));

    let enriched = data.map(p => ({
      ...p,
      reviewCount: Number(map.get(p.id)?.reviewCount ?? 0),
      avgRating: Number(map.get(p.id)?.avgRating ?? 0),
    }));

    if (hasRatingFilter) {
      enriched = enriched.filter(p => {
        if (minRating !== undefined && p.avgRating < minRating) return false;
        if (maxRating !== undefined && p.avgRating > maxRating) return false;
        return true;
      });
    }

    const filteredTotal = hasRatingFilter ? enriched.length : total;
    const paged = hasRatingFilter
      ? enriched.slice((page - 1) * limit, page * limit)
      : enriched;

    return {
      data: paged,
      total: filteredTotal,
      page,
      limit,
    };
  }

  async findOne(id: number) {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: {
        category: true,
        addedBy: true,
      },
      select: {
        addedBy: {
          id: true,
          name: true,
          email: true,
        },
        category: {
          id: true,
          title: true,
        },
      },
    });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async update(
    id: number,
    updateProductDto: UpdateProductDto,
    currentUser: UserEntity,
  ): Promise<ProductEntity> {
    const product = await this.findOne(id);
    Object.assign(product, updateProductDto);
    if (updateProductDto.category) {
      const category = await this.categoryService.findOne(+updateProductDto.category);
      product.category = category;
    }
    return await this.productRepository.save(product);
  }

  async remove(id: number) {
    const product = await this.findOne(id);

    const inOrders = await this.orderRepository
      .createQueryBuilder('o')
      .innerJoin(OrdersProductsEntity, 'op', 'op.orderId = o.id')
      .where('op.productId = :id', { id: product.id })
      .getExists();

    if (inOrders) throw new BadRequestException('Product is in use in orders');

    const hasReviews = await this.reviewRepository.exists({
      where: { product: { id: product.id } },
    });

    if (hasReviews) throw new BadRequestException('Product is in use in reviews');

    return await this.productRepository.remove(product);
  }

  async updateStock(id: number, stock: number, status: OrderStatus) {
    let product = await this.findOne(id);
    if (status === OrderStatus.DELIVERED) {
      product.stock -= stock;
    } else {
      product.stock += stock;
    }
    product = await this.productRepository.save(product);
    return product;
  }
}