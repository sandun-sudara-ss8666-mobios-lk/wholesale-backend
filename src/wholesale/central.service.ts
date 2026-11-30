import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import { Product } from '../product/entities/product.entity';
import { ProductAttributeCombination } from '../product-attribute-combination/entities/product-attribute-combination.entity';
import { ProductImage } from '../product-image/entities/product-image.entity';
import { centralInput, checkPrices } from './central-input';

export interface CentralActor {
  id: number;
  role: string;
  roleType: string;
  tokenType?: string;
}

@Injectable()
export class CentralService {
  constructor(private readonly db: DataSource) {}

  private async authorize(
    tx: EntityManager,
    actor: CentralActor,
    adminOnly = false,
  ) {
    let allowed = [];
    if (
      !actor.tokenType &&
      actor.role === 'admin' &&
      actor.roleType === 'admin'
    ) {
      allowed = await tx.query(
        `SELECT a.id FROM admins a JOIN admin_roles r ON r.id=a.adminRoleIdId
        WHERE a.id=? AND a.status=1 AND a.is_deleted=0 AND r.status=1 AND r.name='Super Admin' FOR SHARE`,
        [actor.id],
      );
    } else if (
      !adminOnly &&
      !actor.tokenType &&
      actor.role === 'vendor' &&
      actor.roleType === 'vendor'
    ) {
      allowed = await tx.query(
        `SELECT v.id FROM wholesale_operator o JOIN vendors v ON v.id=o.vendor_id
        WHERE o.slot='main' AND v.id=? AND v.status='ACTIVE' AND v.is_deleted=0 FOR SHARE`,
        [actor.id],
      );
    }
    if (!allowed.length) throw new ForbiddenException();
  }

  async assign(actor: CentralActor, vendorId: number) {
    return this.db.transaction(async (tx) => {
      await this.authorize(tx, actor, true);
      if (!Number.isSafeInteger(vendorId) || vendorId < 1)
        throw new BadRequestException('Invalid vendorId');
      const vendor = await tx.query(
        "SELECT id FROM vendors WHERE id=? AND status='ACTIVE' AND is_deleted=0 FOR SHARE",
        [vendorId],
      );
      if (!vendor.length) throw new NotFoundException('Active vendor missing');
      await tx.query(
        "INSERT INTO wholesale_operator(slot,vendor_id) VALUES ('main',?) ON DUPLICATE KEY UPDATE vendor_id=?",
        [vendorId, vendorId],
      );
      return { vendorId };
    });
  }

  async write(actor: CentralActor, body: unknown, existingId?: string) {
    return this.db.transaction(async (tx) => {
      await this.authorize(tx, actor);
      const input = centralInput(body, existingId === undefined);
      const id = existingId ?? randomUUID();
      let wholesale = input.wholesale;
      let retail = input.retail;
      if (existingId) {
        const [before] = await tx.query(
          'SELECT wholesale,retail FROM wholesale_catalog WHERE product_id=? FOR UPDATE',
          [id],
        );
        if (!before) throw new NotFoundException('Central product missing');
        wholesale ??= Number(before.wholesale);
        retail ??= Number(before.retail);
        checkPrices(wholesale, retail);
        await tx.update(Product, id, {
          name: input.title,
          category:
            input.categoryId === undefined
              ? undefined
              : { id: input.categoryId },
          description: input.description,
          short_description: input.description,
          current_stock: input.stock,
          thumbnail: input.images?.[0] ?? (input.images ? '' : undefined),
          unit_price: retail,
          purchase_price: wholesale,
          modified_by: actor.id,
          modified_by_role_type: actor.role,
        });
        await tx.query(
          'UPDATE wholesale_catalog SET wholesale=?,retail=? WHERE product_id=?',
          [wholesale, retail, id],
        );
        if (wholesale > Number(before.wholesale)) {
          await tx.query(
            'UPDATE wholesale_listing SET selling_price=? WHERE product_id=? AND selling_price<?',
            [wholesale, id, wholesale],
          );
        }
      } else {
        await tx.insert(Product, {
          id,
          name: input.title,
          category:
            input.categoryId === undefined
              ? undefined
              : { id: input.categoryId },
          description: input.description ?? '',
          short_description: input.description ?? '',
          slug: id,
          thumbnail: input.images?.[0] ?? '',
          video_provider: '',
          video_url: '',
          is_approved: 'APPROVED',
          unit_price: retail,
          purchase_price: wholesale,
          price_currency: 'LKR',
          order_count: 0,
          tax: 0,
          tax_type: '',
          tax_model: 'INCLUDE',
          discount: 0,
          discount_type: 'NONE',
          current_stock: input.stock,
          view_count: 0,
          minimum_order_qty: 1,
          status: 1,
          meta_title: '',
          display_message: '',
          meta_description: '',
          meta_image: '',
          denied_note: '',
          shipping_cost: 0,
          shipping_days: 0,
          created_by: actor.id,
          created_by_role_type: actor.role,
        });
        await tx.query(
          'INSERT INTO wholesale_catalog(product_id,wholesale,retail) VALUES (?,?,?)',
          [id, wholesale, retail],
        );
      }
      if (input.images) {
        await tx.query('DELETE FROM product_image WHERE productId=?', [id]);
        if (input.images.length)
          await tx.insert(
            ProductImage,
            input.images.map((name) => ({ name, product: { id } })),
          );
      }
      for (const variant of input.variants ?? []) {
        if (variant.id === undefined) {
          const result = await tx.insert(ProductAttributeCombination, {
            product: { id },
            variation: variant.variation,
            sku: variant.sku ?? '',
            image: variant.image ?? '',
            stock: variant.stock,
            price: variant.retail,
            is_deleted: 'N',
          });
          await tx.query(
            'INSERT INTO wholesale_variant(variant_id,product_id,wholesale,retail) VALUES (?,?,?,?)',
            [result.identifiers[0].id, id, variant.wholesale, variant.retail],
          );
        } else {
          const [before] = await tx.query(
            'SELECT wholesale,retail FROM wholesale_variant WHERE product_id=? AND variant_id=? FOR UPDATE',
            [id, variant.id],
          );
          if (!before) throw new NotFoundException('Central variant missing');
          const floor = variant.wholesale ?? Number(before.wholesale);
          const suggested = variant.retail ?? Number(before.retail);
          checkPrices(floor, suggested);
          await tx.update(ProductAttributeCombination, variant.id, {
            variation: variant.variation,
            image: variant.image,
            sku: variant.sku,
            stock: variant.stock,
            price: suggested,
          });
          await tx.query(
            'UPDATE wholesale_variant SET wholesale=?,retail=? WHERE product_id=? AND variant_id=?',
            [floor, suggested, id, variant.id],
          );
          if (floor > Number(before.wholesale)) {
            await tx.query(
              'UPDATE wholesale_variant_price SET selling_price=? WHERE product_id=? AND variant_id=? AND selling_price<?',
              [floor, id, variant.id, floor],
            );
          }
        }
      }
      if (!existingId) {
        const event = await tx.query(
          "INSERT INTO wholesale_event(kind,product_id) VALUES ('new_product',?)",
          [id],
        );
        await tx.query(
          `INSERT INTO wholesale_notification(event_id,recipient_type,recipient_id)
          SELECT ?, 'vendor', id FROM vendors WHERE is_deleted=0 AND status='ACTIVE'`,
          [event.insertId],
        );
      }
      return { product_id: id, currency: 'LKR' };
    });
  }
}
