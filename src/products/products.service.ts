import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  ILike,
  Between,
  LessThanOrEqual,
  MoreThanOrEqual,
  FindOptionsWhere,
} from 'typeorm';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { FindProductsQueryDto } from './dto/find-products-query.dto';
import { ProductEntity } from './entities/product.entity';
import { UserEntity } from '../users/entities/user.entity';
import { CategoriesService } from '../categories/categories.service';
import { OrderStatus } from '../orders/enums/order.status.enum';
import { ReviewEntity } from '../reviews/entities/review.entity';
import { OrderEntity } from '../orders/entities/order.entity';
import { OrdersProductsEntity } from '../orders/entities/orders-product.entity';

interface RatingSummary {
  reviewCount: number;
  avgRating: number;
}

export type ProductWithRating = ProductEntity & RatingSummary;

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
  ) {}

  async create(
    createProductDto: CreateProductDto,
    currentUser: UserEntity,
  ): Promise<ProductEntity> {
    await this.categoryService.findOne(createProductDto.category);

    const product = this.productRepository.create({
      ...createProductDto,
      category: { id: createProductDto.category },
      addedBy: { id: currentUser.id },
    });

    return await this.productRepository.save(product);
  }

  async addImages(id: number, newImages: string[]): Promise<ProductEntity> {
  const product = await this.findOne(id);
  const currentImages = Array.isArray(product.images) ? product.images : [];
  product.images = [...currentImages, ...newImages];
  return await this.productRepository.save(product);
}

  async findAll(query: FindProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 4;

    const where = this.buildWhereClause(query);
    const products = await this.productRepository.find({
      where,
      relations: { category: true },
      order: { createdAt: 'DESC' },
    });

    let items = await this.attachRatings(products);
    items = this.filterByRating(items, query.minRating, query.maxRating);

    const total = items.length;
    const data = this.paginate(items, page, limit);

    return {
      data,
      total,
      page,
      limit,
    };
  }

  private buildWhereClause(query: FindProductsQueryDto): FindOptionsWhere<ProductEntity> {
    const where: FindOptionsWhere<ProductEntity> = {};

    if (query.search) {
      where.title = ILike(`%${query.search}%`);
    }

    if (query.category) {
      where.category = { id: query.category };
    }

    const { minPrice, maxPrice } = query;
    if (minPrice !== undefined && maxPrice !== undefined) {
      where.price = Between(minPrice, maxPrice);
    } else if (minPrice !== undefined) {
      where.price = MoreThanOrEqual(minPrice);
    } else if (maxPrice !== undefined) {
      where.price = LessThanOrEqual(maxPrice);
    }

    return where;
  }

  private async attachRatings(products: ProductEntity[]): Promise<ProductWithRating[]> {
    if (products.length === 0) {
      return [];
    }

    const ids = products.map((p) => p.id);
    const rawRatings = await this.reviewRepository
      .createQueryBuilder('r')
      .select('r.productId', 'productId')
      .addSelect('ROUND(AVG(r.rating)::numeric, 2)', 'avgRating')
      .addSelect('COUNT(r.id)', 'reviewCount')
      .where('r.productId IN (:...ids)', { ids })
      .groupBy('r.productId')
      .getRawMany<{ productId: number | string; avgRating: string; reviewCount: string }>();

    const ratingsMap = new Map<number, RatingSummary>();
    for (const row of rawRatings) {
      ratingsMap.set(Number(row.productId), {
        avgRating: Number(row.avgRating ?? 0),
        reviewCount: Number(row.reviewCount ?? 0),
      });
    }

    return products.map((product) => {
      const summary = ratingsMap.get(product.id) ?? { avgRating: 0, reviewCount: 0 };
      return {
        ...product,
        ...summary,
      };
    });
  }

  private filterByRating(
    products: ProductWithRating[],
    minRating?: number,
    maxRating?: number,
  ): ProductWithRating[] {
    if (minRating === undefined && maxRating === undefined) {
      return products;
    }

    return products.filter((product) => {
      if (minRating !== undefined && product.avgRating < minRating) return false;
      if (maxRating !== undefined && product.avgRating > maxRating) return false;
      return true;
    });
  }

  private paginate<T>(items: T[], page: number, limit: number): T[] {
    const startIndex = (page - 1) * limit;
    return items.slice(startIndex, startIndex + limit);
  }

  async findOne(id: number): Promise<ProductEntity> {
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

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async update(
    id: number,
    updateProductDto: UpdateProductDto,
  ): Promise<ProductEntity> {
    const product = await this.findOne(id);

    if (updateProductDto.category !== undefined) {
      product.category = await this.categoryService.findOne(updateProductDto.category);
    }

    const { category: _category, ...rest } = updateProductDto;
    Object.assign(product, rest);

    return await this.productRepository.save(product);
  }

  async remove(id: number) {
    const product = await this.findOne(id);

    const inOrders = await this.orderRepository
      .createQueryBuilder('o')
      .innerJoin(OrdersProductsEntity, 'op', 'op.orderId = o.id')
      .where('op.productId = :id', { id: product.id })
      .getExists();

    if (inOrders) {
      throw new BadRequestException('Product is in use in orders');
    }

    const hasReviews = await this.reviewRepository.exists({
      where: { product: { id: product.id } },
    });

    if (hasReviews) {
      throw new BadRequestException('Product is in use in reviews');
    }

    return await this.productRepository.remove(product);
  }

  async updateStock(id: number, stock: number, status: OrderStatus) {
    const product = await this.findOne(id);

    if (status === OrderStatus.DELIVERED) {
      product.stock -= stock;
    } else {
      product.stock += stock;
    }

    return await this.productRepository.save(product);
  }
}