import { UserEntity } from './../users/entities/user.entity';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateOrderDto } from './dto/create-order.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { OrderEntity } from './entities/order.entity';
import { In, Repository } from 'typeorm';
import { OrdersProductsEntity } from './entities/orders-product.entity';
import { ShippingEntity } from './entities/shipping.entity';
import { ProductEntity } from '../products/entities/product.entity';
import { UpdateOrderStatusDto } from './dto/update-order-status.entities';
import { OrderStatus } from './enums/order.status.enum';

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

  async create(createOrderDto: CreateOrderDto, currentUser: UserEntity): Promise<OrderEntity> {
    const shipping = Object.assign(new ShippingEntity(), createOrderDto.shippingAddress);

    const order = new OrderEntity();
    order.shippingAddress = shipping;
    order.updatedBy = currentUser;

    const productIds = createOrderDto.orderedProducts.map(p => p.id);
    const products = await this.productRepository.find({
      where: { id: In(productIds) },
    });
    const byId = new Map(products.map(p => [p.id, p]));

    order.products = createOrderDto.orderedProducts.map(item => {
      const product = byId.get(item.id);
      if (!product) throw new NotFoundException(`Product ${item.id} not found`);
      if (item.productQuantity > product.stock)
        throw new BadRequestException(`Not enough stock for product ${item.id}`);

      const op = new OrdersProductsEntity();
      op.product = product;
      op.productQuantity = item.productQuantity;
      op.productUnitPrice = Number(product.price);
      return op;
    });

    const saved = await this.orderRepository.save(order);
    return this.findOne(saved.id);
  }

  async findAll(): Promise<OrderEntity[]> {
    return await this.orderRepository.find({
      relations: {
        shippingAddress: true,
        updatedBy: true,
        products: { product: true },
      },
    });
  }

  async findOne(id: number): Promise<OrderEntity> {
    const order = await this.orderRepository.findOne({
      where: { id },
      relations: {
        shippingAddress: true,
        updatedBy: true,
        products: { product: true },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async findOneByProductId(id: number) {
    return await this.opRepository.findOne({
      relations: { product: true },
      where: { product: { id } },
    });
  }

  async update(
    id: number,
    updateOrderStatusDto: UpdateOrderStatusDto,
    currentUser: UserEntity,
  ) {
    const order = await this.findOne(id);

    const next = updateOrderStatusDto.status;

    if (order.status === OrderStatus.DELIVERED || order.status === OrderStatus.CANCELLED)
      throw new BadRequestException(`Order already ${order.status}`);

    if (order.status === OrderStatus.PROCESSING && next === OrderStatus.DELIVERED)
      throw new BadRequestException('Cannot deliver before shipping');

    if (order.status === next) return order;

    if (next === OrderStatus.SHIPPED) order.shippedAt = new Date();
    if (next === OrderStatus.DELIVERED) order.deliveredAt = new Date();

    order.status = next;
    order.updatedBy = currentUser;

    await this.orderRepository.save(order);

    if (next === OrderStatus.DELIVERED) {
      await this.stockUpdate(order, OrderStatus.DELIVERED);
    }
    return order;
  }

  remove(id: number) {
    return `This action removes a #${id} order`;
  }

  async stockUpdate(order: OrderEntity, status: OrderStatus) {
    for (const op of order.products) {
      const product = await this.productRepository.findOne({
        where: { id: op.product.id },
      });
      if (!product) continue;
      if (status === OrderStatus.DELIVERED) product.stock -= op.productQuantity;
      else product.stock += op.productQuantity;
      await this.productRepository.save(product);
    }
  }
}