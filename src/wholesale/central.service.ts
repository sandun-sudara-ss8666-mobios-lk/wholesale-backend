import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import { isEmail } from 'class-validator';
import { Vendor } from '../vendor/entities/vendor.entity';
import { DataSource, EntityManager } from 'typeorm';
import { Product } from '../product/entities/product.entity';
import { ProductAttributeCombination } from '../product-attribute-combination/entities/product-attribute-combination.entity';
import { ProductImage } from '../product-image/entities/product-image.entity';
import { centralInput, checkPrices } from './central-input';
import { WholesaleOperator } from './entities/wholesale.entity';
import { ProductSpecification } from '../product_specification/entities/product_specification.entity';
import { AttributeValue } from '../attribute-value/entities/attribute-value.entity';


export interface CentralActor {
  id: number;
  role: string;
  roleType: string;
  tokenType?: string;
}

@Injectable()
export class CentralService {
  constructor(private readonly db: DataSource) {}

  async authorize(tx: EntityManager, actor: CentralActor, adminOnly = false) {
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

  async createMainVendor(actor: CentralActor, body: unknown) {
    try {
      return await this.db.transaction(async (tx) => {
        await this.authorize(tx, actor, true);
        const input = body as Record<string, unknown>;
        const fields = ['f_name', 'l_name', 'email', 'phone', 'password'];
        if (
          !input ||
          typeof input !== 'object' ||
          Object.keys(input).length !== fields.length ||
          fields.some(
            (key) =>
              typeof input[key] !== 'string' || !(input[key] as string).trim(),
          )
        )
          throw new BadRequestException(
            'Provide first name, last name, email, phone and password',
          );
        const { f_name, l_name, email, phone, password } = input as Record<
          string,
          string
        >;
        if (
          !isEmail(email.trim()) ||
          email.trim().length > 255 ||
          phone.trim().length > 20 ||
          f_name.trim().length > 255 ||
          l_name.trim().length > 255 ||
          password.length < 8 ||
          Buffer.byteLength(password) > 72
        )
          throw new BadRequestException('Invalid MainVendor account details');
        const operator = await tx.existsBy(WholesaleOperator, { slot: 'main' });
        if (operator) throw new ConflictException('MainVendor already exists');
        const vendor = await tx.insert(Vendor, {
          f_name: f_name.trim(),
          l_name: l_name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password: await bcrypt.hash(password, 10),
          status: 'ACTIVE',
          is_subscription_expired: 'N',
        });
        const vendorId = vendor.identifiers[0].id;
        await tx.insert(WholesaleOperator, {
          slot: 'main',
          vendor_id: vendorId,
        });
        return { vendorId };
      });
    } catch (error) {
      if (error.driverError?.code === 'ER_DUP_ENTRY')
        throw new ConflictException(
          'MainVendor already exists or email or phone is in use',
        );
      throw error;
    }
  }

  async write(actor: CentralActor, body: unknown, existingId?: string) {
    return this.db.transaction(async (tx) => {
      await this.authorize(tx, actor);
      const input = centralInput(body, existingId === undefined);
      const relations = Object.fromEntries(Object.entries(input.relations ?? {})
        .map(([key, value]) => [key, value === null ? null : { id: value }]));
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
          ...input.productFields,
          ...relations,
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
          ...input.productFields,
          ...relations,
        });
        await tx.query(
          'INSERT INTO wholesale_catalog(product_id,wholesale,retail) VALUES (?,?,?)',
          [id, wholesale, retail],
        );
      }
      if (input.specifications) {
        await tx.delete(ProductSpecification, { product: { id } });
        if (input.specifications.length)
          await tx.insert(ProductSpecification, input.specifications.map(spec => ({ ...spec, product: { id } })));
      }
      if (input.attributeValues) {
        await tx.delete(AttributeValue, { product: { id } });
        const values = input.attributeValues.flatMap(attribute => attribute.values.map(value => ({
          product: { id }, attribute: { id: attribute.attributeId }, value,
        })));
        if (values.length) await tx.insert(AttributeValue, values);
      }
      if (existingId && input.replaceVariants) {
        const retained = input.variants.flatMap(variant => variant.id === undefined ? [] : [variant.id]);
        await tx.query(
          "UPDATE product_attribute_combination SET is_deleted='Y' WHERE productId=?" +
            (retained.length ? ' AND id NOT IN (?)' : ''),
          retained.length ? [id, retained] : [id],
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

  async detail(actor: CentralActor, id: string) {
    return this.db.transaction(async tx => {
      await this.authorize(tx, actor);
      const [entry] = await tx.query('SELECT wholesale,retail FROM wholesale_catalog WHERE product_id=?', [id]);
      if (!entry) throw new NotFoundException('Central product missing');
      const product = await tx.findOneOrFail(Product, {
        where: { id },
        relations: ['image', 'category', 'brand', 'product_type', 'sub_category', 'sub_sub_category',
          'sub_sub_sub_category', 'specifications', 'attributeValue', 'attributeValue.attribute', 'combination', 'combination.attributeValues'],
      });
      const variants = await tx.query('SELECT variant_id,wholesale,retail FROM wholesale_variant WHERE product_id=?', [id]);
      return { ...product, combination: product.combination.filter(variant => variant.is_deleted === 'N'),
        wholesale: entry.wholesale, unit_price: entry.retail, wholesaleVariants: variants };
    });
  }
}
