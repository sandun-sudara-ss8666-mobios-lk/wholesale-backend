import { Shop } from '../shop/entities/shop.entity';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { CreateVendorReportDto } from './dto/create-vendor-report.dto';
import { UpdateVendorReportDto } from './dto/update-vendor-report.dto';
import { ExcelExportHelper, paginate, DataMergeRange } from 'src/common/helpers/common.helper';
import * as moment from 'moment';
import { InjectRepository } from '@nestjs/typeorm';
import { Orders } from 'src/orders/entities/order.entity';

import { Product } from 'src/product/entities/product.entity';
import { ProductHistory } from 'src/product-history/entities/product-history.entity';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { GenerateVendorReportDto } from './dto/vendor-report.dto';
import { ORDER_STATUS, VENDOR_REPORT_TYPE } from 'src/utils/types';
import { validateParams } from 'src/common/helpers/validator.helper';

@Injectable()
export class VendorReportService {
  constructor(
    @InjectRepository(Orders)
    private readonly ordersRepository: Repository<Orders>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  private async reportCurrency(dto: GenerateVendorReportDto, user?: any): Promise<string> {
    if (!dto.vendor_id) throw new BadRequestException('Select a shop for a currency-specific report.');
    if (user?.role === 'vendor' && Number(dto.vendor_id) !== Number(user.main_vendor || user.id)) throw new ForbiddenException('Select your own shop.');
    const shop = await this.productRepository.manager.getRepository(Shop).findOne({ where: { vendor: { id: dto.vendor_id } } });
    if (!shop) throw new BadRequestException('Report shop not found.');
    return shop.display_currency || 'LKR';
  }

  async generateSummary(dto: GenerateVendorReportDto, user?: any) {
    const currency = await this.reportCurrency(dto, user);
    return { ...(await this.generateSummaryData(dto, user)), currency };
  }

  async generatePreview(dto: GenerateVendorReportDto, user?: any) {
    const currency = await this.reportCurrency(dto, user);
    return { ...(await this.generatePreviewData(dto, user)), currency };
  }

  private async exportOrderDetailsReportToExcel(
    dto: GenerateVendorReportDto,
    is_preview: string,
    res?: any,
  ) {
    const { vendor_id, date_from, date_to, order_status, customer_name, page, limit } = dto;

    const baseQuery = this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'ph')
      .leftJoin('ph.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin('order.user', 'buyer');

    if (vendor_id) {
      baseQuery.andWhere('vendor.id = :vendor_id', { vendor_id });
    }

    if (order_status) {
      baseQuery.andWhere('order.status = :status', { status: order_status });
    }

    if (customer_name) {
      baseQuery.andWhere(
        '(buyer.f_name LIKE :name OR buyer.l_name LIKE :name)',
        { name: `%${customer_name}%` },
      );
    }

    if (date_from && date_to) {
      const start = new Date(date_from);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      baseQuery.andWhere('order.created_datetime BETWEEN :start AND :end', {
        start,
        end,
      });
    } else if (date_from) {
      const start = new Date(date_from);
      start.setHours(0, 0, 0, 0);
      baseQuery.andWhere('order.created_datetime >= :start', { start });
    } else if (date_to) {
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      baseQuery.andWhere('order.created_datetime <= :end', { end });
    }

    if (is_preview === 'Y') {
      validateParams(dto, ['page', 'limit']);

      const totalResult = await baseQuery
        .clone()
        .select('COUNT(DISTINCT order.id)', 'count')
        .getRawOne();
      const total = Number(totalResult?.count || 0);

      const offset = (page - 1) * limit;

      const paginatedIdsRaw = await baseQuery
        .clone()
        .select('order.id', 'id')
        .addSelect('MAX(order.created_datetime)', 'max_created')
        .groupBy('order.id')
        .orderBy('max_created', 'DESC')
        .addOrderBy('order.id', 'DESC')
        .offset(offset)
        .limit(limit)
        .getRawMany();

      const orderIds = paginatedIdsRaw.map((r: any) => r.id);

      if (orderIds.length === 0) {
        return {
          data: [],
          total,
          currentPage: page,
          totalPages: Math.ceil(total / limit),
        };
      }

      const orders = await this.ordersRepository
        .createQueryBuilder('order')
        .leftJoinAndSelect('order.orderProducts', 'op')
        .leftJoinAndSelect('op.product', 'ph')
        .leftJoinAndSelect('op.productAttributeCombination', 'comb')
        .leftJoinAndSelect('order.shippingAddress', 'shipping')
        .leftJoinAndSelect('order.billingAddress', 'billing')
        .leftJoinAndSelect('order.user', 'buyer')
        .where('order.id IN (:...orderIds)', { orderIds })
        .orderBy('order.created_datetime', 'DESC')
        .addOrderBy('order.id', 'DESC')
        .getMany();

      const formattedData = orders.map((order, index) => {
        let totalQty = 0;
        let maxShippingDays = 0;

        const products = (order.orderProducts || []).map((op) => {
          const qty = Number(op.qty || 0);
          totalQty += qty;
          const sDays = Number(op.product?.shipping_days || 0);
          if (sDays > maxShippingDays) {
            maxShippingDays = sDays;
          }

          const productDeliveryDate = op.product?.shipping_days != null
            ? this.dateTimeFomatter(moment(order.created_datetime).add(sDays, 'days').toDate())
            : 'N/A';

          return {
            product_name: op.product?.name || 'N/A',
            variant: op.productAttributeCombination?.variation || 'Default',
            quantity: qty,
            delivery_date: productDeliveryDate,
          };
        });

        const orderDeliveryDate = (order.orderProducts && order.orderProducts.length > 0)
          ? this.dateTimeFomatter(moment(order.created_datetime).add(maxShippingDays, 'days').toDate())
          : 'N/A';

        const buyerName = [order.user?.f_name, order.user?.l_name].filter(Boolean).join(' ') || 'N/A';

        return {
          index: offset + index + 1,
          order_code: order.order_id,
          status: order.status,
          created_date: this.dateTimeFomatter(order.created_datetime),
          delivery_date: orderDeliveryDate,
          buyer_name: buyerName,
          buyer_phone: order.user?.phone || 'N/A',
          buyer_email: order.user?.email || 'N/A',
          shipping_address: order.shippingAddress?.address || 'N/A',
          billing_address: order.billingAddress?.address || 'N/A',
          total_quantity: totalQty,
          products,
        };
      });

      return {
        data: formattedData,
        total,
        currentPage: page,
        totalPages: Math.ceil(total / limit),
      };
    }

    // Excel Export (is_preview === 'N')
    const allOrderIdsRaw = await baseQuery
      .clone()
      .select('order.id', 'id')
      .addSelect('MAX(order.created_datetime)', 'max_created')
      .groupBy('order.id')
      .orderBy('max_created', 'DESC')
      .addOrderBy('order.id', 'DESC')
      .getRawMany();

    const orderIds = allOrderIdsRaw.map((r: any) => r.id);

    const headers = [
      { header: 'SL', key: 'index', width: 8 },
      { header: 'Order ID', key: 'order_code', width: 20 },
      { header: 'Product Name', key: 'product_name', width: 30 },
      { header: 'Variant', key: 'variant', width: 20 },
      { header: 'Quantity', key: 'quantity', width: 12 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Created Date', key: 'created_date', width: 22 },
      { header: 'Expected Delivery', key: 'delivery_date', width: 22 },
      { header: 'Buyer Name', key: 'buyer_name', width: 25 },
      { header: 'Buyer Phone', key: 'buyer_phone', width: 20 },
      { header: 'Buyer Email', key: 'buyer_email', width: 25 },
      { header: 'Shipping Address', key: 'shipping_address', width: 35 },
      { header: 'Billing Address', key: 'billing_address', width: 35 },
    ];

    const introRows = [
      ['Report Name: Order Details Report (Vendor View)'],
      [`Vendor ID: ${vendor_id || 'All'}`],
      [`From: ${this.dateTimeFomatter(date_from) || 'N/A'}`],
      [`To: ${this.dateTimeFomatter(date_to) || 'N/A'}`],
    ];

    if (orderIds.length === 0) {
      await ExcelExportHelper.exportToExcel(
        [],
        headers,
        `vendor_order_details_${new Date().toISOString().replace(/[:.]/g, '-')}`,
        res,
        introRows,
      );
      return;
    }

    const orders = await this.ordersRepository
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.orderProducts', 'op')
      .leftJoinAndSelect('op.product', 'ph')
      .leftJoinAndSelect('op.productAttributeCombination', 'comb')
      .leftJoinAndSelect('order.shippingAddress', 'shipping')
      .leftJoinAndSelect('order.billingAddress', 'billing')
      .leftJoinAndSelect('order.user', 'buyer')
      .where('order.id IN (:...orderIds)', { orderIds })
      .orderBy('order.created_datetime', 'DESC')
      .addOrderBy('order.id', 'DESC')
      .getMany();

    const data: any[] = [];
    const mergeRanges: DataMergeRange[] = [];

    orders.forEach((order, orderIdx) => {
      const orderNumber = orderIdx + 1;
      const orderProducts = order.orderProducts || [];
      const startDataIndex = data.length;

      let maxShippingDays = 0;
      orderProducts.forEach((op) => {
        const sDays = Number(op.product?.shipping_days || 0);
        if (sDays > maxShippingDays) maxShippingDays = sDays;
      });

      const orderDeliveryDate = orderProducts.length > 0
        ? this.dateTimeFomatter(moment(order.created_datetime).add(maxShippingDays, 'days').toDate())
        : 'N/A';
      const buyerName = [order.user?.f_name, order.user?.l_name].filter(Boolean).join(' ') || 'N/A';

      if (orderProducts.length === 0) {
        data.push({
          index: orderNumber,
          order_code: order.order_id,
          product_name: 'N/A',
          variant: 'Default',
          quantity: 0,
          status: order.status,
          created_date: this.dateTimeFomatter(order.created_datetime),
          delivery_date: orderDeliveryDate,
          buyer_name: buyerName,
          buyer_phone: order.user?.phone || 'N/A',
          buyer_email: order.user?.email || 'N/A',
          shipping_address: order.shippingAddress?.address || 'N/A',
          billing_address: order.billingAddress?.address || 'N/A',
        });
      } else {
        orderProducts.forEach((op) => {
          const sDays = Number(op.product?.shipping_days || 0);
          const prodDeliveryDate = op.product?.shipping_days != null
            ? this.dateTimeFomatter(moment(order.created_datetime).add(sDays, 'days').toDate())
            : 'N/A';

          data.push({
            index: orderNumber,
            order_code: order.order_id,
            product_name: op.product?.name || 'N/A',
            variant: op.productAttributeCombination?.variation || 'Default',
            quantity: Number(op.qty || 0),
            status: order.status,
            created_date: this.dateTimeFomatter(order.created_datetime),
            delivery_date: prodDeliveryDate,
            buyer_name: buyerName,
            buyer_phone: order.user?.phone || 'N/A',
            buyer_email: order.user?.email || 'N/A',
            shipping_address: order.shippingAddress?.address || 'N/A',
            billing_address: order.billingAddress?.address || 'N/A',
          });
        });

        const endDataIndex = data.length - 1;

        if (endDataIndex > startDataIndex) {
          // Columns to merge:
          // 1: S.No, 2: Order ID, 6: Status, 7: Created Date, 9: Buyer Name, 10: Buyer Phone, 11: Buyer Email, 12: Shipping Address, 13: Billing Address
          const colsToMerge = [
            { col: 1, align: 'center' as const },
            { col: 2, align: 'left' as const },
            { col: 6, align: 'center' as const },
            { col: 7, align: 'left' as const },
            { col: 9, align: 'left' as const },
            { col: 10, align: 'left' as const },
            { col: 11, align: 'left' as const },
            { col: 12, align: 'left' as const },
            { col: 13, align: 'left' as const },
          ];

          for (const m of colsToMerge) {
            mergeRanges.push({
              startDataIndex,
              endDataIndex,
              col: m.col,
              align: m.align,
            });
          }
        }
      }
    });

    await ExcelExportHelper.exportToExcel(
      data,
      headers,
      `vendor_order_details_${new Date().toISOString().replace(/[:.]/g, '-')}`,
      res,
      introRows,
      mergeRanges,
    );
  }

  private async exportProductSalesReportToExcel(
    dto: GenerateVendorReportDto,
    is_preview: string,
    res?: any,
  ) {

    const { vendor_id, date_from, date_to, order_status, product_name, page, limit } = dto;

    const query = this.ordersRepository
      .createQueryBuilder('order')
      .leftJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'product')
      .leftJoin('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .select([
        'product.id AS productId',
        'product.name AS productName',
        'SUM(op.qty) AS unitsSold',
        'SUM(CASE WHEN op.status = "RETURNED" THEN op.qty ELSE 0 END) AS unitsReturned',
        'product.current_stock AS currentStock',
      ])
      .where('order.status != :cancelled', {
        cancelled: ORDER_STATUS.CANCELED,
      })
      .groupBy('product.id');

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }

    if (date_from && date_to) {
      query.andWhere('order.created_datetime BETWEEN :start AND :end', {
        start: new Date(date_from),
        end: new Date(date_to),
      });
    }

    if (product_name) {
      query.andWhere('product.name LIKE :productName', {
        productName: `%${product_name}%`,
      });
    }

    if (is_preview === 'Y') {
      validateParams(dto, ['page', 'limit']);
      const paginated = await paginate(query, page, limit, true);

      return {
        ...paginated,
        data: paginated.data.map((r: any, index: number) => ({
          index: (page - 1) * limit + index + 1,
          product_name: r.productName,
          units_sold: Number(r.unitsSold || 0),
          units_returned: Number(r.unitsReturned || 0),
          current_stock: Number(r.currentStock || 0),
        })),
      };
    }

    if (order_status) {
      query.andWhere('order.status = :status', { status: order_status });
    }

    const results = await query.getRawMany();

    const data = results.map((r, index) => {
      const stockSold = Number(r.unitsSold || 0);
      const stockRemaining = Number(r.currentStock || 0);

      return {
        index: index + 1,
        product_name: r.productName,
        total_stock: stockRemaining + stockSold,
        stock_sold: stockSold,
        units_returned: Number(r.unitsReturned || 0),
        stock_remaining: stockRemaining,
      };
    });

    const headers = [
      { header: 'SL', key: 'index', width: 8 },
      { header: 'Product Name', key: 'product_name', width: 30 },
      { header: 'Total Stock', key: 'total_stock', width: 15 },
      { header: 'Stock Sold', key: 'stock_sold', width: 15 },
      { header: 'Units Returned', key: 'units_returned', width: 18 },
      { header: 'Stock Remaining', key: 'stock_remaining', width: 18 },
    ];

    const introRows = [
      ['Report Name: Product Sales Report (Vendor View)'],
      [`Vendor ID: ${vendor_id || 'All'}`],
      [`From: ${this.dateTimeFomatter(date_from) || 'N/A'}`],
      [`To: ${this.dateTimeFomatter(date_to) || 'N/A'}`],
    ];

    await ExcelExportHelper.exportToExcel(
      data,
      headers,
      `vendor_product_sales_${new Date().toISOString().replace(/[:.]/g, '-')}`,
      res,
      introRows,
    );
  }

  private async exportStockInventoryReportToExcel(
    dto: GenerateVendorReportDto,
    is_preview: string,
    res?: any
  ) {

    const { vendor_id, product_name, page, limit } = dto;

    const query = this.productRepository
      .createQueryBuilder('product')
      .leftJoin('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin(
        ProductHistory,
        'ph',
        'ph.original_product_id = product.id',
      )
      .leftJoin('ph.orderProducts', 'op')
      .leftJoin('op.orders', 'order')
      .select([
        'product.id AS productId',
        'product.name AS productName',
        'product.current_stock AS currentStock',
        'product.created_datetime AS createdDate',
        'COALESCE(SUM(CASE WHEN order.status != :canceled AND order.id IS NOT NULL THEN op.qty ELSE 0 END), 0) AS stockSold',
      ])
      .where('product.is_deleted = :isDeleted', { isDeleted: false })
      .setParameter('canceled', ORDER_STATUS.CANCELED)
      .groupBy('product.id');

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }

    if (product_name) {
      query.andWhere('product.name LIKE :productName', {
        productName: `%${product_name}%`,
      });
    }

      if (is_preview === 'Y') {
        validateParams(dto, ['page', 'limit']);
        const paginated = await paginate(query, page, limit, true);

        return {
          ...paginated,
          data: paginated.data.map((r: any, index: number) => {
            const currentStock = Number(r.currentStock || 0);
            const stockSold = Number(r.stockSold || 0);
            const totalStock = currentStock + stockSold;
            const stockStatus = currentStock > 0 ? 'IN_STOCK' : 'OUT_STOCK';
            const productAgeDays = moment().diff(moment(r.createdDate), 'days');

            return {
              index: (page - 1) * limit + index + 1,
              product_name: r.productName,
              total_stock: totalStock,
              current_stock: currentStock,
              stock_sold: stockSold,
              stock_status: stockStatus,
              product_age: `${productAgeDays} days`,
            };
          }),
        };
      }

    const results = await query.getRawMany();

    const data = results.map((r, index) => {
      const currentStock = Number(r.currentStock || 0);
      const stockSold = Number(r.stockSold || 0);
      const totalStock = currentStock + stockSold;
      const stockStatus = currentStock > 0 ? 'IN_STOCK' : 'OUT_STOCK';
      const productAgeDays = moment().diff(moment(r.createdDate), 'days');

      return {
        index: index + 1,
        product_name: r.productName,
        total_stock: totalStock,
        current_stock: currentStock,
        stock_sold: stockSold,
        stock_status: stockStatus,
        product_age: `${productAgeDays} days`,
      };
    });

    const headers = [
      { header: 'SL', key: 'index', width: 8 },
      { header: 'Product Name', key: 'product_name', width: 30 },
      { header: 'Stock Remaining', key: 'current_stock', width: 18 },
      { header: 'Stock Sold', key: 'stock_sold', width: 15 },
      { header: 'Total Stock', key: 'total_stock', width: 15 },
      { header: 'Stock Status', key: 'stock_status', width: 15 },
      { header: 'Product Age', key: 'product_age', width: 15 },
    ];

    const introRows = [
      ['Report Name: Stock & Inventory Report (Vendor View)'],
      [`Vendor ID: ${vendor_id || 'All'}`],
      [`Generated On: ${this.dateTimeFomatter(new Date())}`],
    ];

    await ExcelExportHelper.exportToExcel(
      data,
      headers,
      `vendor_inventory_stock_${new Date().toISOString().replace(/[:.]/g, '-')}`,
      res,
      introRows,
    );
  }

  private async exportSalesReportToExcel(
    dto: GenerateVendorReportDto,
    is_preview: string,
    res?: any,
  ) {
    const reportCurrency = await this.reportCurrency(dto);
    const { vendor_id, date_from, date_to, order_status, product_id, product_name, page, limit } = dto;

    const query = this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'ph')
      .leftJoin('op.productAttributeCombination', 'comb')
      .leftJoin('ph.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin('op.refund_requests', 'refund')
      .select([
        'COALESCE(ph.original_product_id, ph.id) AS productId',
        'COALESCE(comb.original_variation_id, comb.id, 0) AS variationId',
        'ANY_VALUE(ph.name) AS productName',
        'COALESCE(ANY_VALUE(comb.sku), ANY_VALUE(ph.sku), "N/A") AS sku',
        'COALESCE(ANY_VALUE(comb.variation), "Default") AS variant',
        'COUNT(DISTINCT order.id) AS salesOrderCount',
        'COALESCE(SUM(op.qty), 0) AS unitsSold',
        'COALESCE(SUM(CASE WHEN op.status = "RETURNED" OR refund.status = "APPROVED" THEN op.qty ELSE 0 END), 0) AS unitsReturned',
        'COALESCE(SUM(op.purchase_price * op.qty), 0) AS grossProductSales',
        'COALESCE(SUM(op.discount_amount * op.qty + op.order_discount_amount), 0) AS discounts',
        'COALESCE(SUM(CASE WHEN refund.status = "APPROVED" OR op.status = "RETURNED" THEN op.purchase_price * op.qty ELSE 0 END), 0) AS productRefunds',
        'COALESCE(SUM(op.purchase_price * op.qty) - SUM(op.discount_amount * op.qty + op.order_discount_amount) - SUM(CASE WHEN refund.status = "APPROVED" OR op.status = "RETURNED" THEN op.purchase_price * op.qty ELSE 0 END), 0) AS netProductSales',
        'COALESCE(SUM(op.tax_amount * op.qty), 0) AS netTax',
        'COALESCE(SUM(CASE WHEN op.is_shipping_multiply_qty THEN op.shipping_cost * op.qty ELSE op.shipping_cost END), 0) AS netShipping',
        'COALESCE((SUM(op.purchase_price * op.qty) - SUM(op.discount_amount * op.qty + op.order_discount_amount) - SUM(CASE WHEN refund.status = "APPROVED" OR op.status = "RETURNED" THEN op.purchase_price * op.qty ELSE 0 END)) + SUM(op.tax_amount * op.qty) + SUM(CASE WHEN op.is_shipping_multiply_qty THEN op.shipping_cost * op.qty ELSE op.shipping_cost END) + SUM(op.processing_fee), 0) AS totalSales',
      ]);

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }

    if (order_status) {
      query.andWhere('order.status = :status', { status: order_status });
    } else {
      query.andWhere('order.status IN (:...statuses)', {
        statuses: ['COMPLETED', 'DELIVERED', 'HAND_OVER'],
      });
    }

    if (date_from && date_to) {
      const start = new Date(date_from);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      query.andWhere('order.created_datetime BETWEEN :start AND :end', {
        start,
        end,
      });
    } else if (date_from) {
      const start = new Date(date_from);
      start.setHours(0, 0, 0, 0);
      query.andWhere('order.created_datetime >= :start', { start });
    } else if (date_to) {
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      query.andWhere('order.created_datetime <= :end', { end });
    }

    if (product_id) {
      query.andWhere('(ph.original_product_id = :productId OR ph.id = :productId)', {
        productId: product_id,
      });
    }

    if (product_name) {
      query.andWhere('ph.name LIKE :productName', {
        productName: `%${product_name}%`,
      });
    }

    query.groupBy('COALESCE(ph.original_product_id, ph.id), COALESCE(comb.original_variation_id, comb.id, 0)');

    const summaryQuery = this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'ph')
      .leftJoin('ph.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin('op.refund_requests', 'refund')
      .select([
        'COUNT(DISTINCT order.id) AS total_orders',
        'COALESCE(SUM(op.qty), 0) AS units_sold',
        'COALESCE(SUM(op.purchase_price * op.qty) - SUM(op.discount_amount * op.qty + op.order_discount_amount) - SUM(CASE WHEN refund.status = "APPROVED" OR op.status = "RETURNED" THEN op.purchase_price * op.qty ELSE 0 END), 0) AS net_product_sales',
        'COALESCE((SUM(op.purchase_price * op.qty) - SUM(op.discount_amount * op.qty + op.order_discount_amount) - SUM(CASE WHEN refund.status = "APPROVED" OR op.status = "RETURNED" THEN op.purchase_price * op.qty ELSE 0 END)) + SUM(op.tax_amount * op.qty) + SUM(CASE WHEN op.is_shipping_multiply_qty THEN op.shipping_cost * op.qty ELSE op.shipping_cost END) + SUM(op.processing_fee), 0) AS total_sales',
      ]);

    if (vendor_id) {
      summaryQuery.andWhere('vendor.id = :vendor_id', { vendor_id });
    }

    if (order_status) {
      summaryQuery.andWhere('order.status = :status', { status: order_status });
    } else {
      summaryQuery.andWhere('order.status IN (:...statuses)', {
        statuses: ['COMPLETED', 'DELIVERED', 'HAND_OVER'],
      });
    }

    if (date_from && date_to) {
      const start = new Date(date_from);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      summaryQuery.andWhere('order.created_datetime BETWEEN :start AND :end', {
        start,
        end,
      });
    } else if (date_from) {
      const start = new Date(date_from);
      start.setHours(0, 0, 0, 0);
      summaryQuery.andWhere('order.created_datetime >= :start', { start });
    } else if (date_to) {
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      summaryQuery.andWhere('order.created_datetime <= :end', { end });
    }

    if (product_id) {
      summaryQuery.andWhere('(ph.original_product_id = :productId OR ph.id = :productId)', {
        productId: product_id,
      });
    }

    if (product_name) {
      summaryQuery.andWhere('ph.name LIKE :productName', {
        productName: `%${product_name}%`,
      });
    }

    const summaryRaw = await summaryQuery.getRawOne();
    const summary = {
      total_sales: Number(summaryRaw?.total_sales || 0),
      total_orders: Number(summaryRaw?.total_orders || 0),
      units_sold: Number(summaryRaw?.units_sold || 0),
      net_product_sales: Number(summaryRaw?.net_product_sales || 0),
    };

    if (is_preview === 'Y') {
      validateParams(dto, ['page', 'limit']);
      const paginated = await paginate(query, page, limit, true);

      return {
        ...paginated,
        summary,
        data: paginated.data.map((r: any, index: number) => ({
          index: (page - 1) * limit + index + 1,
          product: r.productName ?? r.product_name,
          sku: r.sku ?? r.SKU,
          variant: r.variant ?? r.Variant ?? 'Default',
          sales_order_count: Number(r.salesOrderCount ?? r.sales_order_count ?? 0),
          units_sold: Number(r.unitsSold ?? r.units_sold ?? 0),
          units_returned: Number(r.unitsReturned ?? r.units_returned ?? 0),
          gross_product_sales: Number(r.grossProductSales ?? r.gross_product_sales ?? 0),
          discounts: Number(r.discounts ?? r.Discounts ?? 0),
          product_refunds: Number(r.productRefunds ?? r.product_refunds ?? 0),
          net_product_sales: Number(r.netProductSales ?? r.net_product_sales ?? 0),
          net_tax: Number(r.netTax ?? r.net_tax ?? 0),
          net_shipping: Number(r.netShipping ?? r.net_shipping ?? 0),
          total_sales: Number(r.totalSales ?? r.total_sales ?? 0),
        })),
      };
    }

    const results = await query.getRawMany();

    const data = results.map((r: any, index: number) => ({
      index: index + 1,
      product: r.productName ?? r.product_name,
      variant: r.variant ?? r.Variant ?? 'Default',
      sku: r.sku ?? r.SKU,
      sales_order_count: Number(r.salesOrderCount ?? r.sales_order_count ?? 0),
      units_sold: Number(r.unitsSold ?? r.units_sold ?? 0),
      units_returned: Number(r.unitsReturned ?? r.units_returned ?? 0),
      gross_product_sales: Number(r.grossProductSales ?? r.gross_product_sales ?? 0),
      discounts: Number(r.discounts ?? r.Discounts ?? 0),
      product_refunds: Number(r.productRefunds ?? r.product_refunds ?? 0),
      net_product_sales: Number(r.netProductSales ?? r.net_product_sales ?? 0),
      net_tax: Number(r.netTax ?? r.net_tax ?? 0),
      net_shipping: Number(r.netShipping ?? r.net_shipping ?? 0),
      total_sales: Number(r.totalSales ?? r.total_sales ?? 0),
    }));

    const headers = [
      { header: 'SL', key: 'index', width: 8 },
      { header: 'Product', key: 'product', width: 30 },
      { header: 'Variant', key: 'variant', width: 20 },
      { header: 'SKU', key: 'sku', width: 20 },
      { header: 'Orders', key: 'sales_order_count', width: 18 },
      { header: 'Units Sold', key: 'units_sold', width: 15 },
      { header: 'Returns', key: 'units_returned', width: 15 },
      { header: `Gross Sales (${reportCurrency})`, key: 'gross_product_sales', width: 25 },
      { header: `Discounts (${reportCurrency})`, key: 'discounts', width: 18 },
      { header: `Refunds (${reportCurrency})`, key: 'product_refunds', width: 22 },
      { header: `Net Sales (${reportCurrency})`, key: 'net_product_sales', width: 25 },
      { header: `Tax (${reportCurrency})`, key: 'net_tax', width: 18 },
      { header: `Shipping (${reportCurrency})`, key: 'net_shipping', width: 18 },
      { header: `Total Sales (${reportCurrency})`, key: 'total_sales', width: 22 },
    ];

    const introRows = [
      ['Report Name: Vendor Sales Report'],
      [`Vendor ID: ${vendor_id || 'All'}`],
      [`From: ${this.dateTimeFomatter(date_from) || 'N/A'}`],
      [`To: ${this.dateTimeFomatter(date_to) || 'N/A'}`],
      [],
      ['--- SUMMARY ---'],
      [`Total Sales (${reportCurrency}):`, summary.total_sales],
      ['Total Orders:', summary.total_orders],
      ['Units Sold:', summary.units_sold],
      [`Net Product Sales (${reportCurrency}):`, summary.net_product_sales],
    ];

    await ExcelExportHelper.exportToExcel(
      data,
      headers,
      `vendor_sales_report_${new Date().toISOString().replace(/[:.]/g, '-')}`,
      res,
      introRows,
    );
  }

  private validateVendorId(dto: GenerateVendorReportDto, user?: any) {
    if (user?.role === 'vendor') {
      validateParams(dto, ['vendor_id']);
    }
  }

  private applyOrderSummaryFilters(
    query: SelectQueryBuilder<Orders>,
    dto: GenerateVendorReportDto,
  ) {
    const {
      vendor_id,
      date_from,
      date_to,
      order_status,
      customer_name,
      product_id,
      product_name,
    } = dto;

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }
    if (order_status) {
      query.andWhere('order.status = :order_status', { order_status });
    }
    if (customer_name) {
      query.andWhere(
        '(buyer.f_name LIKE :customer_name OR buyer.l_name LIKE :customer_name)',
        { customer_name: `%${customer_name}%` },
      );
    }
    if (product_id) {
      query.andWhere(
        '(product.original_product_id = :product_id OR product.id = :product_id)',
        { product_id },
      );
    }
    if (product_name) {
      query.andWhere('product.name LIKE :product_name', {
        product_name: `%${product_name}%`,
      });
    }

    if (date_from && date_to) {
      const start = new Date(date_from);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      query.andWhere('order.created_datetime BETWEEN :start AND :end', {
        start,
        end,
      });
    } else if (date_from) {
      const start = new Date(date_from);
      start.setHours(0, 0, 0, 0);
      query.andWhere('order.created_datetime >= :start', { start });
    } else if (date_to) {
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      query.andWhere('order.created_datetime <= :end', { end });
    }

    return query;
  }

  private async getOrderDetailsSummary(dto: GenerateVendorReportDto) {
    const query = this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'product')
      .leftJoin('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin('order.user', 'buyer')
      .select([
        'COUNT(DISTINCT order.id) AS totalOrders',
        'COALESCE(SUM(op.qty), 0) AS totalUnits',
        'COUNT(DISTINCT CASE WHEN order.status = "PENDING" THEN order.id END) AS pendingOrders',
        'COUNT(DISTINCT CASE WHEN order.status IN ("DELIVERED", "COMPLETED", "HAND_OVER") THEN order.id END) AS deliveredCompletedOrders',
      ]);

    this.applyOrderSummaryFilters(query, dto);
    const result = await query.getRawOne();

    return {
      total_orders: Number(result?.totalOrders || 0),
      total_units: Number(result?.totalUnits || 0),
      pending_orders: Number(result?.pendingOrders || 0),
      delivered_completed_orders: Number(result?.deliveredCompletedOrders || 0),
    };
  }

  private async getProductSalesSummary(dto: GenerateVendorReportDto) {
    const query = this.ordersRepository
      .createQueryBuilder('order')
      .leftJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'product')
      .leftJoin('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin('order.user', 'buyer')
      .select([
        'product.id AS productId',
        'COALESCE(SUM(op.qty), 0) AS unitsSold',
        'COALESCE(SUM(CASE WHEN op.status = "RETURNED" THEN op.qty ELSE 0 END), 0) AS unitsReturned',
        'COALESCE(MAX(product.current_stock), 0) AS currentStock',
      ])
      .where('order.status != :canceled', {
        canceled: ORDER_STATUS.CANCELED,
      })
      .groupBy('product.id');

    this.applyOrderSummaryFilters(query, dto);
    const rows = await query.getRawMany();

    return {
      total_products: rows.length,
      units_sold: rows.reduce(
        (total: number, row: any) => total + Number(row.unitsSold || 0),
        0,
      ),
      units_returned: rows.reduce(
        (total: number, row: any) => total + Number(row.unitsReturned || 0),
        0,
      ),
      current_stock: rows.reduce(
        (total: number, row: any) => total + Number(row.currentStock || 0),
        0,
      ),
    };
  }

  private async getStockInventorySummary(dto: GenerateVendorReportDto) {
    const { vendor_id, date_from, date_to, product_id, product_name } = dto;
    const soldConditions = [
      'order.status != :canceled',
      'order.id IS NOT NULL',
    ];
    const parameters: Record<string, any> = {
      canceled: ORDER_STATUS.CANCELED,
    };

    if (date_from) {
      const start = new Date(date_from);
      start.setHours(0, 0, 0, 0);
      soldConditions.push('order.created_datetime >= :stock_start');
      parameters.stock_start = start;
    }
    if (date_to) {
      const end = new Date(date_to);
      end.setHours(23, 59, 59, 999);
      soldConditions.push('order.created_datetime <= :stock_end');
      parameters.stock_end = end;
    }

    const query = this.productRepository
      .createQueryBuilder('product')
      .leftJoin('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin(ProductHistory, 'ph', 'ph.original_product_id = product.id')
      .leftJoin('ph.orderProducts', 'op')
      .leftJoin('op.orders', 'order')
      .select([
        'product.id AS productId',
        'COALESCE(MAX(product.current_stock), 0) AS currentStock',
        `COALESCE(SUM(CASE WHEN ${soldConditions.join(' AND ')} THEN op.qty ELSE 0 END), 0) AS stockSold`,
      ])
      .where('product.is_deleted = :is_deleted', { is_deleted: false })
      .setParameters(parameters)
      .groupBy('product.id');

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }
    if (product_id) {
      query.andWhere('product.id = :product_id', { product_id });
    }
    if (product_name) {
      query.andWhere('product.name LIKE :product_name', {
        product_name: `%${product_name}%`,
      });
    }

    const rows = await query.getRawMany();
    const stockRemaining = rows.reduce(
      (total: number, row: any) => total + Number(row.currentStock || 0),
      0,
    );
    const stockSold = rows.reduce(
      (total: number, row: any) => total + Number(row.stockSold || 0),
      0,
    );

    return {
      total_stock: stockRemaining + stockSold,
      stock_sold: stockSold,
      stock_remaining: stockRemaining,
      low_out_of_stock: rows.filter(
        (row: any) => Number(row.currentStock || 0) <= 5,
      ).length,
    };
  }

  private async getSalesSummary(dto: GenerateVendorReportDto) {
    const query = this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'product')
      .leftJoin('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .leftJoin('order.user', 'buyer')
      .leftJoin('op.refund_requests', 'refund')
      .select([
        'COUNT(DISTINCT order.id) AS totalOrders',
        'COALESCE(SUM(op.qty), 0) AS unitsSold',
        'COALESCE(SUM(op.purchase_price * op.qty) - SUM(op.discount_amount * op.qty + op.order_discount_amount) - SUM(CASE WHEN refund.status = "APPROVED" OR op.status = "RETURNED" THEN op.purchase_price * op.qty ELSE 0 END), 0) AS netProductSales',
        'COALESCE((SUM(op.purchase_price * op.qty) - SUM(op.discount_amount * op.qty + op.order_discount_amount) - SUM(CASE WHEN refund.status = "APPROVED" OR op.status = "RETURNED" THEN op.purchase_price * op.qty ELSE 0 END)) + SUM(op.tax_amount * op.qty) + SUM(CASE WHEN op.is_shipping_multiply_qty THEN op.shipping_cost * op.qty ELSE op.shipping_cost END) + SUM(op.processing_fee), 0) AS totalSales',
      ]);

    this.applyOrderSummaryFilters(query, dto);
    if (!dto.order_status) {
      query.andWhere('order.status IN (:...sales_statuses)', {
        sales_statuses: ['COMPLETED', 'DELIVERED', 'HAND_OVER'],
      });
    }
    const result = await query.getRawOne();

    return {
      total_sales: Number(result?.totalSales || 0),
      total_orders: Number(result?.totalOrders || 0),
      units_sold: Number(result?.unitsSold || 0),
      net_product_sales: Number(result?.netProductSales || 0),
    };
  }

  private async generateSummaryData(dto: GenerateVendorReportDto, user?: any) {
    this.validateVendorId(dto, user);

    switch (dto.type) {
      case VENDOR_REPORT_TYPE.ORDER_DETAILS:
        return this.getOrderDetailsSummary(dto);
      case VENDOR_REPORT_TYPE.PRODUCT_SALES:
        return this.getProductSalesSummary(dto);
      case VENDOR_REPORT_TYPE.STOCK_INVENTORY:
        return this.getStockInventorySummary(dto);
      case VENDOR_REPORT_TYPE.SALES:
        return this.getSalesSummary(dto);
      default:
        throw new Error(`Unsupported vendor report type: ${dto.type}`);
    }
  }

  async generateReport(dto: GenerateVendorReportDto, res?: any, user?: any) {
    await this.reportCurrency(dto, user);
    this.validateVendorId(dto, user);
    const { type } = dto;
    const is_preview = "N";

    switch (type) {
      case VENDOR_REPORT_TYPE.ORDER_DETAILS:
        return this.exportOrderDetailsReportToExcel(
          dto,
          is_preview,
          res,
        );

      case VENDOR_REPORT_TYPE.PRODUCT_SALES:
        return this.exportProductSalesReportToExcel(
          dto,
          is_preview,
          res,
        );

      case VENDOR_REPORT_TYPE.STOCK_INVENTORY:
        return this.exportStockInventoryReportToExcel(
          dto,
          is_preview,
          res,
        );

      case VENDOR_REPORT_TYPE.SALES:
        return this.exportSalesReportToExcel(
          dto,
          is_preview,
          res,
        );

      default:
        throw new Error(`Unsupported vendor report type: ${type}`);
    }
  }

  private async generatePreviewData(dto: GenerateVendorReportDto, user?: any) {
    this.validateVendorId(dto, user);
    const { type } = dto;
    const is_preview = "Y";

    switch (type) {
      case VENDOR_REPORT_TYPE.ORDER_DETAILS:
        return this.exportOrderDetailsReportToExcel(
          dto,
          is_preview,
        );

      case VENDOR_REPORT_TYPE.PRODUCT_SALES:
        return this.exportProductSalesReportToExcel(
          dto,
          is_preview,
        );

      case VENDOR_REPORT_TYPE.STOCK_INVENTORY:
        return this.exportStockInventoryReportToExcel(
          dto,
          is_preview,
        );

      case VENDOR_REPORT_TYPE.SALES:
        return this.exportSalesReportToExcel(
          dto,
          is_preview,
        );

      default:
        throw new Error(`Unsupported vendor report type: ${type}`);
    }
  }

  private dateTimeFomatter(date: string | Date | null | undefined): string {
    if (!date) return 'N/A';
    return moment(date).format('DD/MM/YYYY hh.mmA');
  }
  create(createVendorReportDto: CreateVendorReportDto) {
    return 'This action adds a new vendorReport';
  }

  findAll() {
    return `This action returns all vendorReport`;
  }

  findOne(id: number) {
    return `This action returns a #${id} vendorReport`;
  }

  update(id: number, updateVendorReportDto: UpdateVendorReportDto) {
    return `This action updates a #${id} vendorReport`;
  }

  remove(id: number) {
    return `This action removes a #${id} vendorReport`;
  }
}
