import { Injectable } from '@nestjs/common';
import { CreateAdminReportDto } from './dto/create-admin-report.dto';
import { UpdateAdminReportDto } from './dto/update-admin-report.dto';
import { ExcelExportHelper, paginate } from 'src/common/helpers/common.helper';
import { ORDER_STATUS, REPORT_TYPE } from 'src/utils/types';
import { InjectRepository } from '@nestjs/typeorm';
import { Orders } from 'src/orders/entities/order.entity';
import { Repository } from 'typeorm';
import { GenerateReportDto } from './dto/admin-report.dto';
import * as moment from 'moment';
import { validateParams } from 'src/common/helpers/validator.helper';

@Injectable()
export class AdminReportService {
  constructor(
    @InjectRepository(Orders)
    private readonly ordersRepository: Repository<Orders>,
  ) {}

  async exportTotalSalesReportToExcel(dto: GenerateReportDto, is_preview: string, res?: any) {
    const { date_from, date_to, order_status, vendor_id, sub_admin_id, page, limit } = dto;
    const query = this.ordersRepository
      .createQueryBuilder('order')
      .leftJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'product')
      .leftJoin('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .select([
        'order.id AS id',
        'order.order_id AS order_id',
        'order.total AS total',
        'order.created_datetime AS created_datetime',
        'order.status AS status',
        'ANY_VALUE(shop.name) AS shop_name',
      ])
      .groupBy('order.id');

    if (order_status) {
      query.andWhere('order.status = :status', { status: order_status });
    }

    if (date_from && date_to) {
      const start = new Date(date_from);
      const end = new Date(date_to);
      query.andWhere('order.created_datetime BETWEEN :start AND :end', {
        start,
        end,
      });
    }

    if (vendor_id) {
      query.andWhere('vendor.id = :vendorId', { vendorId: vendor_id });
    }

    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :subAdminId', {
        subAdminId: sub_admin_id,
      });
    }

    if (is_preview === 'Y') {
      validateParams(dto, ['page', 'limit']);
      const paginated = await paginate(query, page, limit, true);

      return {
        ...paginated,
        data: paginated.data.map((r: any, index: number) => ({
          index: (page - 1) * limit + index + 1,
          created_datetime: this.dateTimeFomatter(r.created_datetime),
          order_id: r.order_id,
          total: Number(r.total || 0),
          shop_name: r.shop_name || 'In-House',
          status: r.status,
        })),
      };
    }

    const results = await query.getRawMany();
    const count = results.length;

    const data = results.map((r, index) => ({
      index: index + 1,
      created_datetime: this.dateTimeFomatter(r.created_datetime),
      order_id: r.order_id,
      total: Number(r.total || 0),
      shop_name: r.shop_name || 'In-House',
      status: r.status,
    }));

    data.push({
      index: null,
      created_datetime: '',
      order_id: `Total Orders: ${count}`,
      total: null,
      shop_name: '',
      status: '',
    });

    const headers = [
      { header: 'S.No', key: 'index', width: 10 },
      { header: 'Created Date', key: 'created_datetime', width: 25 },
      { header: 'Order ID', key: 'order_id', width: 30 },
      { header: 'Shop Name', key: 'shop_name', width: 25 },
      { header: 'Total Amount(LKR)', key: 'total', width: 20 },
      { header: 'Order Status', key: 'status', width: 20 },
    ];

    const introRows = [
      ['Report Name: Sales Overview Report (Total Sales)'],
      [`From: ${this.dateTimeFomatter(date_from) || 'N/A'}`],
      [`To: ${this.dateTimeFomatter(date_to) || 'N/A'}`],
    ];

    await ExcelExportHelper.exportToExcel(
      data,
      headers,
      `total_sales_${new Date().toISOString().replace(/[:.]/g, '-')}`,
      res,
      introRows,
    );
  }

  async exportVendorSalesReportToExcel(dto: GenerateReportDto, is_preview: string, res?: any) {
    const { date_from, date_to, order_status, vendor_id, sub_admin_id, page, limit } = dto;

    const query = this.ordersRepository
      .createQueryBuilder('order')
      .leftJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'product')
      .leftJoin('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .select([
        'order.id AS id',
        'order.order_id AS order_id',
        'order.total AS total',
        'order.created_datetime AS created_datetime',
        'order.status AS status',
        'ANY_VALUE(shop.name) AS shop_name',
      ])
      .groupBy('order.id');

    if (order_status) {
      query.andWhere('order.status = :status', { status: order_status });
    }

    if (date_from && date_to) {
      const start = new Date(date_from);
      const end = new Date(date_to);
      query.andWhere('order.created_datetime BETWEEN :start AND :end', {
        start,
        end,
      });
    }

    if (vendor_id) {
      query.andWhere('vendor.id = :vendorId', { vendorId: vendor_id });
    }

    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :subAdminId', {
        subAdminId: sub_admin_id,
      });
    }

    if (is_preview === 'Y') {
      validateParams(dto, ['page', 'limit']);
      const paginated = await paginate(query, page, limit, true);

      return {
        ...paginated,
        data: paginated.data.map((r: any, index: number) => ({
          index: (page - 1) * limit + index + 1,
          created_datetime: this.dateTimeFomatter(r.created_datetime),
          shop_name: r.shop_name || 'In-House',
          total_amount: Number(r.total || 0),
          order_id: r.order_id,
          status: r.status,
        })),
      };
    }

    const results = await query.getRawMany();

    const data = results.map((r, index) => ({
      index: index + 1,
      created_datetime: this.dateTimeFomatter(r.created_datetime),
      shop_name: r.shop_name || 'In-House',
      total_amount: r.total,
      order_id: r.order_id,
      status: r.status,
    }));

    const headers = [
      { header: 'S.No', key: 'index', width: 10 },
      { header: 'Created Date & Time', key: 'created_datetime', width: 25 },
      { header: 'Shop Name', key: 'shop_name', width: 30 },
      { header: 'Order ID', key: 'order_id', width: 30 },
      { header: 'Total Amount (LKR)', key: 'total_amount', width: 20 },
      { header: 'Order Status', key: 'status', width: 20 },
    ];

    const introRows = [
      ['Report Name: Sales Overview Report (Sales by Vendor)'],
      [`From: ${this.dateTimeFomatter(date_from) || 'N/A'}`],
      [`To: ${this.dateTimeFomatter(date_to) || 'N/A'}`],
    ];

    await ExcelExportHelper.exportToExcel(
      data,
      headers,
      `vendor_sales_${new Date().toISOString().replace(/[:.]/g, '-')}`,
      res,
      introRows,
    );
  }

  private async exportProductPerformanceReportToExcel(
    dto: GenerateReportDto,
    is_preview: string,
    isBestSelling: boolean,
    res?: any,
  ) {
    const { date_from, date_to, order_status, top_count, sub_admin_id, page, limit } = dto;

    const topCount = top_count ?? 20;

    const query = this.ordersRepository
      .createQueryBuilder('order')
      .leftJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'product')
      .leftJoin('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .select([
        'product.original_product_id AS productId',
        'ANY_VALUE(product.name) AS productName',
        'SUM(op.qty) AS totalQty',
        'SUM(op.purchase_price * op.qty) AS totalSales',
        'MAX(order.created_datetime) AS lastSoldDate',
      ])
      .groupBy('product.original_product_id')
      .orderBy('totalQty', isBestSelling ? 'DESC' : 'ASC')

    if (date_from && date_to) {
      const start = new Date(date_from);
      const end = new Date(date_to);
      query.andWhere('order.created_datetime BETWEEN :start AND :end', {
        start,
        end,
      });
    }

    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :subAdminId', {
        subAdminId: sub_admin_id,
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
          total_qty: r.totalQty,
          total_sales: r.totalSales,
          last_sold_date: this.dateTimeFomatter(r.lastSoldDate),
        })),
      };
    }

    query.limit(topCount);

    const results = await query.getRawMany();

    const data = results.map((r, index) => ({
      index: index + 1,
      product_name: r.productName,
      total_qty: r.totalQty,
      total_sales: r.totalSales,
      last_sold_date: this.dateTimeFomatter(r.lastSoldDate),
    }));

    const headers = [
      { header: 'S.No', key: 'index', width: 10 },
      { header: 'Product Name', key: 'product_name', width: 30 },
      { header: 'Total Quantity Sold', key: 'total_qty', width: 20 },
      { header: 'Total Sales (LKR)', key: 'total_sales', width: 20 },
      { header: 'Last Sold Date', key: 'last_sold_date', width: 25 },
    ];

    const introRows = [
      [
        `Report Name: ${
          isBestSelling
            ? 'Bestselling Products Report'
            : 'Low Performing Products Report'
        }`,
      ],
      [`From: ${this.dateTimeFomatter(date_from) || 'N/A'}`],
      [`To: ${this.dateTimeFomatter(date_to) || 'N/A'}`],
    ];

    await ExcelExportHelper.exportToExcel(
      data,
      headers,
      `${isBestSelling ? 'bestselling' : 'lowperforming'}_products_${new Date()
        .toISOString()
        .replace(/[:.]/g, '-')}`,
      res,
      introRows,
    );
  }

  private async exportTopVendorsReportToExcel(
    dto: GenerateReportDto,
    is_preview: string,
    sortBy: 'sales' | 'orders',
    res?: any,
  ) {
    const { date_from, date_to, order_status, top_count, sub_admin_id, page, limit } = dto;

    const topCount  = top_count ?? 20;

    const query = this.ordersRepository
      .createQueryBuilder('order')
      .leftJoin('order.orderProducts', 'op')
      .leftJoin('op.product', 'product')
      .leftJoin('product.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor')
      .select([
        'shop.id AS shopId',
        'ANY_VALUE(shop.name) AS shop_name',
        'COUNT(DISTINCT order.id) AS orderCount',
        'SUM(order.total) AS totalSales',
        'MAX(order.created_datetime) AS lastOrderDate',
      ])
      .groupBy('shop.id')
      .orderBy(sortBy === 'sales' ? 'totalSales' : 'orderCount', 'DESC');

    if (order_status && order_status !== '') {
      query.andWhere('order.status = :status', { status: order_status });
    }

    if (date_from && date_to) {
      const start = new Date(date_from);
      const end = new Date(date_to);
      query.andWhere('order.created_datetime BETWEEN :start AND :end', {
        start,
        end,
      });
    }

    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :subAdminId', {
        subAdminId: sub_admin_id,
      });
    }

    if (is_preview === 'Y') {
      validateParams(dto, ['page', 'limit']);
      const paginated = await paginate(query, page, limit, true);

      return {
        ...paginated,
        data: paginated.data.map((r: any, index: number) => ({
          index: (page - 1) * limit + index + 1,
          shop_name: r.shop_name || 'In-House',
          total_sales: r.totalSales,
          order_count: r.orderCount,
          last_order_date: this.dateTimeFomatter(r.lastOrderDate),
        })),
      };
    }
    query.limit(topCount);

    const results = await query.getRawMany();

    const data = results.map((r, index) => ({
      index: index + 1,
      shop_name: r.shopName || 'In-House',
      total_sales: r.totalSales,
      order_count: r.orderCount,
      last_order_date: this.dateTimeFomatter(r.lastOrderDate),
    }));

    const headers = [
      { header: 'S.No', key: 'index', width: 10 },
      { header: 'Shop Name', key: 'shop_name', width: 30 },
      { header: 'Total Sales (LKR)', key: 'total_sales', width: 20 },
      { header: 'Order Count', key: 'order_count', width: 20 },
      { header: 'Last Order Date', key: 'last_order_date', width: 25 },
    ];

    const reportName =
      sortBy === 'sales'
        ? 'Top Performing Vendors (By Sales Volume)'
        : 'Top Performing Vendors (By Order Count)';

    await ExcelExportHelper.exportToExcel(
      data,
      headers,
      `${sortBy === 'sales' ? 'top_vendors_sales' : 'top_vendors_orders'}_${new Date()
        .toISOString()
        .replace(/[:.]/g, '-')}`,
      res,
      [
        [`Report Name: ${reportName}`],
        [`From: ${this.dateTimeFomatter(date_from) || 'N/A'}`],
        [`To: ${this.dateTimeFomatter(date_to) || 'N/A'}`],
      ],
    );
  }

  async generateReport(dto: GenerateReportDto, res?: any) {
    const { type } = dto;
    const is_preview = "N";

    switch (type) {
      case REPORT_TYPE.TOTAL_SALES:
        return this.exportTotalSalesReportToExcel(dto, is_preview, res);
      case REPORT_TYPE.VENDOR_SALES:
        return this.exportVendorSalesReportToExcel(dto, is_preview, res);
      case REPORT_TYPE.BEST_SELLING_PRODUCTS:
        return this.exportProductPerformanceReportToExcel(dto, is_preview, true, res);
      case REPORT_TYPE.LOW_PERFORMING_PRODUCTS:
        return this.exportProductPerformanceReportToExcel(dto, is_preview, false, res);
      case REPORT_TYPE.TOP_VENDORS_BY_SALES_VOLUME:
        return this.exportTopVendorsReportToExcel(dto, is_preview, 'sales', res);
      case REPORT_TYPE.TOP_VENDORS_BY_ORDER_COUNT:
        return this.exportTopVendorsReportToExcel(dto, is_preview, 'orders', res);
      default:
        throw new Error(`Unsupported report type: ${type}`);
    }
  }

  async generatePreview(dto: GenerateReportDto, res?: any) {
    const { type } = dto;
    const is_preview = "Y";

    switch (type) {
      case REPORT_TYPE.TOTAL_SALES:
        return this.exportTotalSalesReportToExcel(dto, is_preview, res);
      case REPORT_TYPE.VENDOR_SALES:
        return this.exportVendorSalesReportToExcel(dto, is_preview, res);
      case REPORT_TYPE.BEST_SELLING_PRODUCTS:
        return this.exportProductPerformanceReportToExcel(dto, is_preview, true, res);
      case REPORT_TYPE.LOW_PERFORMING_PRODUCTS:
        return this.exportProductPerformanceReportToExcel(dto, is_preview, false, res);
      case REPORT_TYPE.TOP_VENDORS_BY_SALES_VOLUME:
        return this.exportTopVendorsReportToExcel(dto, is_preview, 'sales', res);
      case REPORT_TYPE.TOP_VENDORS_BY_ORDER_COUNT:
        return this.exportTopVendorsReportToExcel(dto, is_preview, 'orders', res);
      default:
        throw new Error(`Unsupported report type: ${type}`);
    }
  }

  private dateTimeFomatter(date: string | Date | null | undefined): string {
    if (!date) return 'N/A';
    return moment(date).format('DD/MM/YYYY hh.mmA');
  }

  create(createAdminReportDto: CreateAdminReportDto) {
    return 'This action adds a new adminReport';
  }

  findAll() {
    return `This action returns all adminReport`;
  }

  findOne(id: number) {
    return `This action returns a #${id} adminReport`;
  }

  update(id: number, updateAdminReportDto: UpdateAdminReportDto) {
    return `This action updates a #${id} adminReport`;
  }

  remove(id: number) {
    return `This action removes a #${id} adminReport`;
  }
}
