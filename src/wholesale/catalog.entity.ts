import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export interface CatalogVariant {
  name: string;
  stock: number;
}

@Entity('wholesale_catalog')
export class CatalogProduct {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ length: 200 }) title: string;
  @Column({ type: 'json', nullable: true }) details: Record<string, any> | null;
  @Column({ type: 'text', nullable: true }) shortDescription: string | null;
  @Column('text') description: string;
  @Column('double') wholesale: number;
  @Column('double') retail: number;
  @Column('int') stock: number;
  @Column('json') images: string[];
  @Column('json') variants: CatalogVariant[];
  @Column({ nullable: true }) categoryId: number;
  @CreateDateColumn({ precision: 6 }) createdAt: Date;
  @UpdateDateColumn({ precision: 6 }) updatedAt: Date;
}

@Entity('wholesale_notification')
export class CatalogNotification {
  @PrimaryGeneratedColumn() id: number;
  @Column() vendorId: number;
  @Column({ length: 36 }) productId: string;
  @Column({ length: 200 }) productTitle: string;
  @Column({ default: false }) seen: boolean;
  @CreateDateColumn() createdAt: Date;
}
