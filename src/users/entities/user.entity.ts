import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Roles } from "../../utility/common/user-roles.enum";
import { CategoryEntity } from "../../categories/entities/category.entity";
import { ProductEntity } from "../../products/entities/product.entity";
import { ReviewEntity } from "../../reviews/entities/review.entity";
import { OrderEntity } from "../../orders/entities/order.entity";

@Entity('users')
export class UserEntity {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column({ unique: true })
    email: string;

    @Column({ select: false })
    password: string;

    @Column({ type: 'enum', enum: Roles, array: true, default: [Roles.USER] })
    roles: Roles[]

    @Column({ type: 'varchar', nullable: true, select: false })
    resetPasswordToken: string | null;

    @Column({ type: 'timestamp', nullable: true, select: false })
    resetPasswordExpires: Date | null;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;

    @OneToMany(() => CategoryEntity, (cat) => cat.addedBy)
    categories: CategoryEntity[]

    @OneToMany(() => ProductEntity, (prod) => prod.addedBy)
    products: ProductEntity[]

    @OneToMany(() => ReviewEntity, (review) => review.user)
    reviews: ReviewEntity[];

    @OneToMany(() => OrderEntity, (order) => order.updatedBy)
    ordersUpdatedBy: OrderEntity[]

    @OneToMany(() => OrderEntity, (orders) => orders.user)
    orders: OrderEntity[]
}
