import { Column, Entity, ManyToMany, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { OrderEntity } from "./order.entity";
import { ProductEntity } from "../../products/entities/product.entity";

@Entity({ name: "orders_products" })
export class OrdersProductsEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
    productUnitPrice: number;

    @Column()
    productQuantity: number;

    @ManyToOne(() => OrderEntity, (order) => order.products)
    order: OrderEntity;

    @ManyToOne(() => ProductEntity, (product) => product.products)
    product: ProductEntity;
}
