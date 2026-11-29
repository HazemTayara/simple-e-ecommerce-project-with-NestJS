import { Column, CreateDateColumn, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { UpdateCategoryDto } from "../dto/update-category.dto";
import { Timestamp } from "typeorm/driver/mongodb/bson.typings.js";
import { UserEntity } from "../../users/entities/user.entity";
import { ProductEntity } from "../../products/entities/product.entity";

@Entity({ name: 'categories' })
export class CategoryEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column()
    title: string

    @Column()
    description: string

    @CreateDateColumn()
    createdAt: Timestamp;

    @UpdateDateColumn()
    updatedAt: Timestamp;

    @ManyToOne(() => UserEntity, (user) => user.categories)
    addedBy: UserEntity;

    @OneToMany(() => ProductEntity, (prod) => prod.category)
    products: ProductEntity[];

}
