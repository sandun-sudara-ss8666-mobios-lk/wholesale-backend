import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

function positive(value: unknown, label: string) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw new BadRequestException('Invalid ' + label);
  return n;
}

function money(value: unknown, floor: string) {
  if (value === null) return null;
  if (!['number','string'].includes(typeof value) || !/^\d{1,12}(\.\d{1,2})?$/.test(String(value)) || Number(value) < Number(floor))
    throw new BadRequestException('Selling price must meet the wholesale floor in LKR');
  return String(value);
}

@Injectable()
export class WholesaleCatalogService {
  constructor(private readonly db: DataSource) {}

  async shop(slug: string) {
    const [shop] = await this.db.query('SELECT id,slug FROM shops WHERE slug=? AND is_deleted=0', [slug]);
    if (!shop) throw new NotFoundException('Shop unavailable');
    return shop;
  }

  /**
   * Resolves a shop for authenticated catalog access.
   * - Super Admin: any shop by ID
   * - MainVendor (operator slot='main'): any shop by ID
   * - Vendor: only their own shop
   */
  async owned(shopId: number, actor: any) {
    // Super Admin
    if (!actor.tokenType && actor.role === 'admin' && actor.roleType === 'admin') {
      const [admins] = await this.db.query(
        `SELECT a.id FROM admins a JOIN admin_roles r ON r.id=a.adminRoleIdId
        WHERE a.id=? AND a.status=1 AND a.is_deleted=0 AND r.status=1 AND r.name='Super Admin'`,
        [actor.id],
      );
      if (!admins) throw new ForbiddenException();
      const [shop] = await this.db.query('SELECT id,slug FROM shops WHERE id=? AND is_deleted=0', [shopId]);
      if (!shop) throw new NotFoundException('Shop not found');
      return shop;
    }
    // MainVendor
    if (!actor.tokenType && actor.role === 'vendor' && actor.roleType === 'vendor') {
      const [op] = await this.db.query(
        `SELECT o.vendor_id FROM wholesale_operator o JOIN vendors v ON v.id=o.vendor_id
        WHERE o.slot='main' AND v.id=? AND v.status='ACTIVE' AND v.is_deleted=0`,
        [actor.id],
      );
      if (op) {
        const [shop] = await this.db.query('SELECT id,slug FROM shops WHERE id=? AND is_deleted=0', [shopId]);
        if (!shop) throw new NotFoundException('Shop not found');
        return shop;
      }
      // Regular vendor — own shop only
      const [shop] = await this.db.query('SELECT id,slug FROM shops WHERE id=? AND vendorId=? AND is_deleted=0', [shopId, actor.id]);
      if (!shop) throw new ForbiddenException();
      return shop;
    }
    throw new ForbiddenException();
  }

  async read(shopId: number, query: any, publicView: boolean, cutoff?: string, productId?: string) {
    const page = positive(query.page ?? 1, 'page');
    const limit = positive(query.limit ?? 24, 'limit');
    if (limit > 100 || !Number.isSafeInteger(page * limit)) throw new BadRequestException('Invalid page size or offset');
    if (query.sort && !['newFirst','newest'].includes(query.sort)) throw new BadRequestException('Invalid sort');
    const predicates = ['p.is_deleted=0','p.status=1',"p.is_approved='APPROVED'"];
    const args: any[] = [shopId];
    if (publicView) predicates.push('l.published=1');
    if (productId) { predicates.push('p.id=?'); args.push(productId); }
    if (query.q) { predicates.push('COALESCE(l.title,p.name) LIKE ?'); args.push('%'+String(query.q)+'%'); }
    if (query.categoryId) { predicates.push('p.categoryId=?'); args.push(positive(query.categoryId,'category')); }
    const boundary = cutoff ? cutoff.replace('T',' ').replace(/Z$/,'') : null;
    if (query.newOnly === 'true' || query.newOnly === true) {
      predicates.push('c.created_at > ?'); args.push(boundary);
    }
    const source = ` FROM wholesale_catalog c JOIN products p ON p.id=c.product_id
      LEFT JOIN wholesale_listing l ON l.product_id=p.id AND l.shop_id=?
      WHERE ${predicates.join(' AND ')}`;
    const [{total}] = await this.db.query('SELECT COUNT(*) AS total'+source,args);
    const rows = await this.db.query(`SELECT p.id,p.categoryId,COALESCE(l.title,p.name) AS title,
      COALESCE(l.description,p.description) AS description,p.thumbnail,l.images,p.current_stock AS stock,
      COALESCE(l.selling_price,c.retail) AS sellingPrice,c.wholesale,c.retail AS suggestedRetail,
      COALESCE(l.published,0) AS published,COALESCE(c.created_at>?,0) AS isNew,c.created_at AS createdAt
      ${source} ORDER BY c.created_at DESC,p.id DESC LIMIT ? OFFSET ?`,[boundary,...args,limit,(page-1)*limit]);
    if (productId && !rows.length) throw new NotFoundException('Product unavailable');
    if (rows.length) {
      const ids = rows.map(row => row.id);
      const media = await this.db.query('SELECT productId,name FROM product_image WHERE productId IN (?) ORDER BY id',[ids]);
      const variants = await this.db.query(`SELECT v.id,v.productId,v.variation,v.sku,v.image,v.stock,w.wholesale,w.retail AS suggestedRetail,
        COALESCE(o.selling_price,w.retail) AS sellingPrice FROM wholesale_variant w
        JOIN product_attribute_combination v ON v.id=w.variant_id AND v.productId=w.product_id
        LEFT JOIN wholesale_variant_price o ON o.shop_id=? AND o.product_id=w.product_id AND o.variant_id=v.id
        WHERE v.productId IN (?) AND v.is_deleted='N' ORDER BY v.id`,[shopId,ids]);
      for (const row of rows) {
        row.images = typeof row.images === 'string' ? JSON.parse(row.images) : row.images;
        row.images ??= [...new Set([row.thumbnail,...media.filter(m => m.productId===row.id).map(m => m.name)].filter(Boolean))];
        delete row.thumbnail;
        row.currency='LKR';
        row.published=Number(row.published) === 1;
        row.isNew=Number(row.isNew) === 1;
        row.variants=variants.filter(v => v.productId===row.id);
        if (publicView) {
          delete row.wholesale; delete row.suggestedRetail; delete row.published; delete row.isNew;
          for (const v of row.variants) { delete v.wholesale; delete v.suggestedRetail; }
        }
      }
    }
    return productId ? rows[0] : {items:rows,total:Number(total),page,limit};
  }

  async edit(shopId: number, productId: string, actor: any, body: any) {
    const shop = await this.owned(shopId,actor);
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k=>!['title','description','images','sellingPrice','variants','published'].includes(k)))
      throw new BadRequestException('Invalid listing fields');
    await this.db.transaction(async manager => {
      const [master] = await manager.query(`SELECT c.wholesale,c.retail,p.slug FROM wholesale_catalog c JOIN products p ON p.id=c.product_id
        WHERE c.product_id=? AND p.status=1 AND p.is_deleted=0 AND p.is_approved='APPROVED' FOR UPDATE`,[productId]);
      if (!master) throw new NotFoundException('Product unavailable');
      await manager.query('INSERT INTO wholesale_listing(shop_id,product_id) VALUES (?,?) ON DUPLICATE KEY UPDATE shop_id=shop_id',[shopId,productId]);
      const [listing] = await manager.query('SELECT published,selling_price FROM wholesale_listing WHERE shop_id=? AND product_id=? FOR UPDATE',[shopId,productId]);
      const fields: Record<string,any>={};
      for (const key of ['title','description']) {
        if (key in body) {
          if (body[key] !== null && (typeof body[key] !== 'string' || body[key].length > (key==='title'?200:16000))) throw new BadRequestException('Invalid '+key);
          fields[key]=body[key];
        }
      }
      if ('images' in body) {
        if (body.images!==null && (!Array.isArray(body.images) || body.images.length>100 || body.images.some(x=>typeof x!=='string' || !x || x.length>2048))) throw new BadRequestException('Invalid images');
        fields.images=body.images===null?null:JSON.stringify(body.images);
      }
      if ('published' in body) {
        if (typeof body.published!=='boolean') throw new BadRequestException('published must be boolean');
        fields.published=body.published;
      }
      if ('sellingPrice' in body) fields.selling_price=money(body.sellingPrice,master.wholesale);
      if (Object.keys(fields).length) await manager.query('UPDATE wholesale_listing SET ? WHERE shop_id=? AND product_id=?',[fields,shopId,productId]);
      if ('variants' in body) await this.editVariants(manager,shopId,productId,body.variants);
      if ('published' in body && body.published!==Boolean(listing.published)) {
        const kind=body.published?'published':'unpublished';
        const price=('selling_price' in fields?fields.selling_price:listing.selling_price) ?? master.retail;
        const origin = new URL(process.env.STOREFRONT_ORIGIN || 'https://shopbuddy.lk');
        if (!/^[a-z0-9-]+$/i.test(shop.slug)) throw new BadRequestException('Invalid storefront slug');
        origin.hostname = shop.slug + '.' + origin.hostname;
        origin.pathname = '/products/' + encodeURIComponent(master.slug) + '/' + encodeURIComponent(productId);
        const link = origin.href;
        const event=await manager.query('INSERT INTO wholesale_event(kind,product_id,shop_id,effective_price,storefront_link) VALUES (?,?,?,?,?)',[kind,productId,shopId,price,link]);
        if (body.published) {
          // Notify Super Admins only (not all admins)
          await manager.query(`INSERT INTO wholesale_notification(event_id,recipient_type,recipient_id)
            SELECT ?,'admin',a.id FROM admins a
            JOIN admin_roles r ON r.id=a.adminRoleIdId
            WHERE a.status=1 AND a.is_deleted=0 AND r.status=1 AND r.name='Super Admin'`,[event.insertId]);
          // Notify MainVendor operator
          await manager.query("INSERT INTO wholesale_notification(event_id,recipient_type,recipient_id) SELECT ?,'vendor',vendor_id FROM wholesale_operator",[event.insertId]);
        }
      }
    });
    return this.read(shopId,{},false,actor.previousLoginAt,productId);
  }

  private async editVariants(db: EntityManager,shopId: number,id: string,variants: any[]) {
    if (!Array.isArray(variants) || variants.length>200) throw new BadRequestException('Invalid variants');
    for (const entry of variants) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
          !Object.prototype.hasOwnProperty.call(entry, 'sellingPrice') ||
          Object.keys(entry).some(key => !['id', 'sellingPrice'].includes(key)))
        throw new BadRequestException('Variant listing accepts only id and sellingPrice');
      const variant=positive(entry?.id,'variant');
      const [row]=await db.query('SELECT wholesale FROM wholesale_variant WHERE product_id=? AND variant_id=?',[id,variant]);
      if (!row) throw new BadRequestException('Variant does not belong to product');
      const price=money(entry.sellingPrice,row.wholesale);
      if (price===null) await db.query('DELETE FROM wholesale_variant_price WHERE shop_id=? AND product_id=? AND variant_id=?',[shopId,id,variant]);
      else await db.query('INSERT INTO wholesale_variant_price(shop_id,product_id,variant_id,selling_price) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE selling_price=?',[shopId,id,variant,price,price]);
    }
  }
}
