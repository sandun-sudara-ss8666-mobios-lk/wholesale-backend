import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Product } from '../product/entities/product.entity';
import { CatalogController } from './catalog.controller';
import { CatalogNotification, CatalogProduct } from './catalog.entity';
import { CatalogService } from './catalog.service';

describe('central catalog product delete', () => {
  const productId = '6c13b96f-ae0e-4e6b-b253-c6a10c37d025';

  describe('CatalogService.remove', () => {
    it('removes the catalog product, unpublishes adopted listings, and clears notifications', async () => {
      const tx = {
        findOne: jest.fn().mockResolvedValue({ id: productId }),
        update: jest.fn().mockResolvedValue({ affected: 2 }),
        delete: jest.fn().mockResolvedValue({ affected: 1 }),
      };
      const db = {
        transaction: jest.fn(async (cb) => cb(tx)),
      } as any;

      const service = new CatalogService(db);
      const result = await service.remove(productId);

      expect(result).toEqual({ id: productId });
      expect(tx.findOne).toHaveBeenCalledWith(CatalogProduct, {
        where: { id: productId },
        lock: { mode: 'pessimistic_write' },
      });
      expect(tx.update).toHaveBeenCalledWith(
        Product,
        { catalog_product_id: productId },
        { is_deleted: true, status: 0, catalog_product_id: null },
      );
      expect(tx.delete).toHaveBeenNthCalledWith(1, CatalogNotification, {
        productId,
      });
      expect(tx.delete).toHaveBeenNthCalledWith(2, CatalogProduct, {
        id: productId,
      });
    });

    it('throws NotFoundException when the catalog product does not exist', async () => {
      const tx = {
        findOne: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
        delete: jest.fn(),
      };
      const db = {
        transaction: jest.fn(async (cb) => cb(tx)),
      } as any;

      const service = new CatalogService(db);

      await expect(service.remove(productId)).rejects.toThrow(
        NotFoundException,
      );
      expect(tx.update).not.toHaveBeenCalled();
      expect(tx.delete).not.toHaveBeenCalled();
    });
  });

  describe('CatalogController.remove', () => {
    it('allows super admin and delegates to CatalogService.remove', async () => {
      const catalog = {
        remove: jest.fn().mockResolvedValue({ id: productId }),
      } as any;
      const controller = new CatalogController(catalog, {} as any);

      const res = await controller.remove(
        { user: { roleType: 'admin' } },
        productId,
      );

      expect(res).toEqual({ id: productId });
      expect(catalog.remove).toHaveBeenCalledWith(productId);
    });

    it('rejects non-admin role types with ForbiddenException', () => {
      const catalog = { remove: jest.fn() } as any;
      const controller = new CatalogController(catalog, {} as any);

      expect(() =>
        controller.remove({ user: { roleType: 'sub-admin' } }, productId),
      ).toThrow(ForbiddenException);
      expect(catalog.remove).not.toHaveBeenCalled();
    });
  });
});
