import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrderEntity } from './entities/order.entity';
import { OrdersProductsEntity } from './entities/orders-product.entity';
import { ShippingEntity } from './entities/shipping.entity';
import { ProductEntity } from '../products/entities/product.entity';
import { UserEntity } from '../users/entities/user.entity';
import { OrderStatus } from './enums/order.status.enum';
import { Roles } from '../utility/common/user-roles.enum';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(OrderEntity)
    private readonly orderRepository: Repository<OrderEntity>,
    @InjectRepository(ProductEntity)
    private readonly productRepository: Repository<ProductEntity>,
    @InjectRepository(OrdersProductsEntity)
    private readonly opRepository: Repository<OrdersProductsEntity>,
  ) { }

  async create(
    createOrderDto: CreateOrderDto,
    currentUser: UserEntity,
  ): Promise<OrderEntity> {
    const shipping = Object.assign(
      new ShippingEntity(),
      createOrderDto.shippingAddress,
    );

    const productIds = createOrderDto.orderedProducts.map((p) => p.id);
    const products = await this.productRepository.find({
      where: { id: In(productIds) },
    });
    const byId = new Map(products.map((p) => [p.id, p]));

    const order = new OrderEntity();
    order.user = currentUser;
    order.shippingAddress = shipping;

    order.products = createOrderDto.orderedProducts.map((item) => {
      const product = byId.get(item.id);
      if (!product) {
        throw new NotFoundException(`Product ${item.id} not found`);
      }
      if (item.productQuantity > product.stock) {
        throw new BadRequestException(
          `Not enough stock for product ${item.id}`,
        );
      }

      const op = new OrdersProductsEntity();
      op.product = product;
      op.productQuantity = item.productQuantity;
      op.productUnitPrice = Number(product.price);
      return op;
    });

    const saved = await this.orderRepository.save(order);
    return await this.findOne(saved.id);
  }

  async findAll(): Promise<OrderEntity[]> {
    return await this.orderRepository.find({
      relations: {
        user: true,
        shippingAddress: true,
        updatedBy: true,
        products: { product: true },
      },
      order: { orderAt: 'DESC' },
    });
  }

  async findByUser(currentUser: UserEntity): Promise<OrderEntity[]> {
    return await this.orderRepository.find({
      where: { user: { id: currentUser.id } },
      relations: {
        user: true,
        shippingAddress: true,
        updatedBy: true,
        products: { product: true },
      },
      order: { orderAt: 'DESC' },
    });
  }

  async findOne(id: number): Promise<OrderEntity> {
    const order = await this.orderRepository.findOne({
      where: { id },
      relations: {
        user: true,
        shippingAddress: true,
        updatedBy: true,
        products: { product: true },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async findOneForUser(
    id: number,
    currentUser: UserEntity,
  ): Promise<OrderEntity> {
    const order = await this.findOne(id);
    const isAdmin = currentUser?.roles?.includes(Roles.ADMIN);
    const isOwner = order.user?.id === currentUser?.id;

    if (!isAdmin && !isOwner) {
      throw new ForbiddenException('You are not allowed to view this order');
    }

    return order;
  }

  async findOneByProductId(productId: number) {
    return await this.opRepository.findOne({
      relations: { product: true },
      where: { product: { id: productId } },
    });
  }

  async update(
    id: number,
    updateOrderStatusDto: UpdateOrderStatusDto,
    currentUser: UserEntity,
  ): Promise<OrderEntity> {
    const order = await this.findOne(id);
    const previousStatus = order.status as OrderStatus;
    const nextStatus = updateOrderStatusDto.status;

    if (
      previousStatus === OrderStatus.DELIVERED ||
      previousStatus === OrderStatus.CANCELLED
    ) {
      throw new BadRequestException(`Order already ${previousStatus}`);
    }

    if (
      previousStatus === OrderStatus.PROCESSING &&
      nextStatus === OrderStatus.DELIVERED
    ) {
      throw new BadRequestException('Cannot deliver before shipping');
    }

    if (previousStatus === nextStatus) {
      return order;
    }

    if (nextStatus === OrderStatus.SHIPPED) {
      order.shippedAt = new Date();
    }

    if (nextStatus === OrderStatus.DELIVERED) {
      order.deliveredAt = new Date();
      await this.adjustStock(order, 'decrease');
    }

    if (
      nextStatus === OrderStatus.CANCELLED &&
      previousStatus === OrderStatus.SHIPPED
    ) {
      await this.adjustStock(order, 'increase');
    }

    order.status = nextStatus;
    order.updatedBy = currentUser;

    return await this.orderRepository.save(order);
  }

  private async adjustStock(
    order: OrderEntity,
    direction: 'increase' | 'decrease',
  ): Promise<void> {
    for (const op of order.products) {
      const product = await this.productRepository.findOne({
        where: { id: op.product.id },
      });
      if (!product) continue;

      if (direction === 'decrease') {
        if (product.stock < op.productQuantity) {
          throw new BadRequestException(
            `Insufficient stock for product ${product.id} to complete delivery`,
          );
        }
        product.stock -= op.productQuantity;
      } else {
        product.stock += op.productQuantity;
      }

      await this.productRepository.save(product);
    }
  }
}