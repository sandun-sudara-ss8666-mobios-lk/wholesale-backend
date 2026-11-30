import { Entity, PrimaryGeneratedColumn, ManyToOne } from 'typeorm';
import { District } from 'src/district/entities/district.entity';
import { Shop } from 'src/shop/entities/shop.entity';

@Entity('shop_delivery_districts')
export class ShopDeliveryDistrict {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Shop, (shop) => shop.delivery_districts)
  shop: Shop;

  @ManyToOne(() => District)
  district: District;
}
