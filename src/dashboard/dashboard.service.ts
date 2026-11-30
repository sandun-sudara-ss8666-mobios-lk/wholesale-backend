import { Injectable } from '@nestjs/common';
import { CreateDashboardDto } from './dto/create-dashboard.dto';
import { UpdateDashboardDto } from './dto/update-dashboard.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from 'src/product/entities/product.entity';
import { Orders } from 'src/orders/entities/order.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { User } from 'src/user/entities/user.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Orders)
    private ordersRepository: Repository<Orders>,
    @InjectRepository(Product)
    private productsRepository: Repository<Product>,
    @InjectRepository(Vendor)
    private vendorsRepository: Repository<Vendor>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async count(shop_id: number): Promise<any> {
    const orderQuery = this.ordersRepository.createQueryBuilder('order');
    orderQuery
      .leftJoin('order.orderProducts', 'orderProducts')
      .leftJoin('orderProducts.product', 'products')
      .leftJoin('products.shop', 'shop')
      .leftJoin('shop.vendor', 'vendor');
    orderQuery.select([
      `COUNT(DISTINCT CASE WHEN order.status = 'PENDING' THEN order.id END) AS pendingCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'PACKAGING' THEN order.id END) AS packagingCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'OUT_OF_DELIVERY' THEN order.id END) AS outOfDeliveryCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'FAILED_TO_DELIVER' THEN order.id END) AS failedToDeliverCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'RETURNED' THEN order.id END) AS returnCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'CANCELED' THEN order.id END) AS canceledCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'DELIVERED' THEN order.id END) AS deliveredCount`,
      `COUNT(DISTINCT CASE WHEN order.status = 'COMPLETED' THEN order.id END) AS completedCount`,
      `COUNT(DISTINCT order.id) AS totalOrderCount`
    ]);
    if (shop_id) {
      orderQuery.andWhere('shop.id = :shop_id', { shop_id });
    }
    const orderCounts = await orderQuery.getRawOne();

    const productQuery = this.productsRepository
      .createQueryBuilder('product')
      .leftJoin('product.shop', 'shop')
      .select([`COUNT(product.id) AS totalProducts`])
      .where('product.is_deleted = false');
    if (shop_id) {
      productQuery.andWhere('shop.id = :shop_id', { shop_id });
    }
    const productCounts = await productQuery.getRawOne();

    const vendorQuery = this.vendorsRepository
      .createQueryBuilder('vendor')
      .select([`COUNT(vendor.id) AS totalVendors`]);
    const vendorCounts = await vendorQuery.getRawOne();

    const userQuery = this.usersRepository.createQueryBuilder('user');

    if (shop_id) {
      // Count distinct users who have placed orders for a specific shop
      userQuery
        .innerJoin('user.orders', 'order')
        .innerJoin('order.orderProducts', 'orderProducts')
        .innerJoin('orderProducts.product', 'products')
        .innerJoin('products.shop', 'shop')
        .select([`COUNT(DISTINCT user.id) AS totalUsers`])
        .where('shop.id = :shop_id', { shop_id });
    } else {
      // Count all users in the system
      userQuery.select([`COUNT(user.id) AS totalUsers`]);
    }

    const userCounts = await userQuery.getRawOne();

    return {
      orders: orderCounts,
      products: productCounts,
      vendors: vendorCounts,
      users: userCounts,
    };
  }

  async getOrderStatistics(type: string, shop_id: number): Promise<any> {
    const now = new Date();
    let dateQuery = '';
    let groupBy = '';
    let dateParams = {};

    if (type === 'WEEK') {
      dateQuery = `WEEK(order.created_datetime, 1) = WEEK(:now, 1) AND YEAR(order.created_datetime) = YEAR(:now)`;
      groupBy = 'DAYOFWEEK(order.created_datetime)';
      dateParams = { now };
    } else if (type === 'MONTH') {
      dateQuery = `MONTH(order.created_datetime) = MONTH(:now) AND YEAR(order.created_datetime) = YEAR(:now)`;
      groupBy = 'DAY(order.created_datetime)';
      dateParams = { now };
    } else if (type === 'YEAR') {
      dateQuery = `YEAR(order.created_datetime) = YEAR(:now)`;
      groupBy = 'MONTH(order.created_datetime)';
      dateParams = { now };
    } else {
      throw new Error('Invalid type. Choose from WEEK, MONTH, YEAR.');
    }

    const queryBuilder = this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.orderProducts', 'orderProduct')
      .innerJoin('orderProduct.product', 'product')
      .select([
        `${groupBy} AS time_unit`,
        `COUNT(order.id) AS total_order_count`,
        `SUM(CASE WHEN order.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_order_count`,
      ])
      .where(dateQuery, dateParams);

    if (shop_id) {
      queryBuilder.andWhere('product.shop = :shop_id', { shop_id });
    }

    const orderCounts = await queryBuilder
      .groupBy('time_unit')
      .orderBy('time_unit', 'ASC')
      .getRawMany();

    return this.formatStatistics(type, orderCounts, now);
  }

  private formatStatistics(type: string, rawData: any[], now: Date): any {
    let formattedData = {};

    if (type === 'WEEK') {
      const weekDayMap = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      formattedData = {};
      weekDayMap.forEach((day) => {
        formattedData[day] = {
          total_order_count: '0',
          completed_order_count: '0',
        };
      });
      rawData.forEach((row) => {
        formattedData[weekDayMap[row.time_unit - 1]] = {
          total_order_count: row.total_order_count,
          completed_order_count: row.completed_order_count,
        };
      });
    } else if (type === 'MONTH') {
      formattedData = {};
      const daysInMonth = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        0,
      ).getDate();
      for (let i = 1; i <= daysInMonth; i++) {
        formattedData[i] = {
          total_order_count: '0',
          completed_order_count: '0',
        };
      }
      rawData.forEach((row) => {
        formattedData[row.time_unit] = {
          total_order_count: row.total_order_count,
          completed_order_count: row.completed_order_count,
        };
      });
    } else if (type === 'YEAR') {
      const monthMap = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ];
      formattedData = {};
      monthMap.forEach((month) => {
        formattedData[month] = {
          total_order_count: '0',
          completed_order_count: '0',
        };
      });
      rawData.forEach((row) => {
        formattedData[monthMap[row.time_unit - 1]] = {
          total_order_count: row.total_order_count,
          completed_order_count: row.completed_order_count,
        };
      });
    }
    return formattedData;
  }

  async getEarningsStatistics(type: string, shop_id: number): Promise<any> {
    const now = new Date();
    let dateQuery = '';
    let groupBy = '';
    let dateParams = {};
  
    if (type === 'WEEK') {
      dateQuery = `WEEK(order.created_datetime, 1) = WEEK(:now, 1) AND YEAR(order.created_datetime) = YEAR(:now)`;
      groupBy = 'DAYOFWEEK(order.created_datetime)';
      dateParams = { now };
    } else if (type === 'MONTH') {
      dateQuery = `MONTH(order.created_datetime) = MONTH(:now) AND YEAR(order.created_datetime) = YEAR(:now)`;
      groupBy = 'DAY(order.created_datetime)';
      dateParams = { now };
    } else if (type === 'YEAR') {
      dateQuery = `YEAR(order.created_datetime) = YEAR(:now)`;
      groupBy = 'MONTH(order.created_datetime)';
      dateParams = { now };
    } else {
      throw new Error('Invalid type. Choose from WEEK, MONTH, YEAR.');
    }
  
    const queryBuilder = this.ordersRepository
      .createQueryBuilder('order')
      .innerJoin('order.orderProducts', 'orderProduct')
      .innerJoin('orderProduct.product', 'product')
      .select([
        `${groupBy} AS time_unit`,
        `SUM(CASE WHEN order.status = 'COMPLETED' THEN orderProduct.purchase_price ELSE 0 END) AS total_order_earn_price`,
        `SUM(CASE WHEN refund.status = 'APPROVED' THEN orderProduct.purchase_price ELSE 0 END) AS total_refund_price`,
      ])
      .leftJoin('orderProduct.refund_requests', 'refund')
      .where(dateQuery, dateParams);
  
    if (shop_id) {
      queryBuilder.andWhere('product.shop = :shop_id', { shop_id });
    }
  
    const earningsData = await queryBuilder
      .groupBy('time_unit')
      .orderBy('time_unit', 'ASC')
      .getRawMany();
  
    return this.formatEarningsStatistics(type, earningsData, now);
  }
  
  private formatEarningsStatistics(type: string, rawData: any[], now: Date): any {
    let formattedData = {};
  
    if (type === 'WEEK') {
      const weekDayMap = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      formattedData = {};
      weekDayMap.forEach((day) => {
        formattedData[day] = {
          total_order_earn_price: 0,
          total_refund_price: 0,
        };
      });
      rawData.forEach((row) => {
        formattedData[weekDayMap[row.time_unit - 1]] = {
          total_order_earn_price: row.total_order_earn_price,
          total_refund_price: row.total_refund_price,
        };
      });
    } else if (type === 'MONTH') {
      formattedData = {};
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      for (let i = 1; i <= daysInMonth; i++) {
        formattedData[i] = {
          total_order_earn_price: 0,
          total_refund_price: 0,
        };
      }
      rawData.forEach((row) => {
        formattedData[row.time_unit] = {
          total_order_earn_price: row.total_order_earn_price,
          total_refund_price: row.total_refund_price,
        };
      });
    } else if (type === 'YEAR') {
      const monthMap = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      formattedData = {};
      monthMap.forEach((month) => {
        formattedData[month] = {
          total_order_earn_price: 0,
          total_refund_price: 0,
        };
      });
      rawData.forEach((row) => {
        formattedData[monthMap[row.time_unit - 1]] = {
          total_order_earn_price: row.total_order_earn_price,
          total_refund_price: row.total_refund_price,
        };
      });
    }
    return formattedData;
  }

  async getDashboardStatistics(shop_id: number): Promise<any> {
    const [topCustomers, mostPopularProducts, topSellingProducts] = await Promise.all([
      this.getTopCustomers(shop_id),
      this.getMostPopularProducts(shop_id),
      this.getTopSellingProducts(shop_id),
    ]);
  
    return {
      topCustomers,
      mostPopularProducts,
      topSellingProducts,
    };
  }
  
  async getTopCustomers(shop_id: number): Promise<any> {
    const queryBuilder = this.usersRepository
      .createQueryBuilder('user')
      .innerJoin('user.orders', 'order', "order.status = 'COMPLETED'")
      .innerJoin('order.orderProducts', 'orderProduct')
      .innerJoin('orderProduct.product', 'product')
      .select([
        'user.name AS name',
        'user.email AS email',
        'user.image AS image',
        'SUM(orderProduct.purchase_price) AS total_purchase_amount',
      ])
      .groupBy('user.id')
      .orderBy('total_purchase_amount', 'DESC')
      .limit(1);
  
    if (shop_id) {
      queryBuilder.andWhere('product.shop = :shop_id', { shop_id });
    }
  
    return await queryBuilder.getRawMany();
  }
  
  async getMostPopularProducts(shop_id: number): Promise<any> {
    const queryBuilder = this.productsRepository
      .createQueryBuilder('product')
      .innerJoin('product.orderProducts', 'orderProduct')
      .innerJoin('orderProduct.orders', 'order', "order.status = 'COMPLETED'")
      .innerJoin('product.shop', 'shop')
      .select([
        'product.name AS product_name',
        'shop.name AS store_name',
        'product.thumbnail AS product_image',
        'COUNT(orderProduct.id) AS order_count',
      ])
      .groupBy('product.id')
      .orderBy('order_count', 'DESC')
      .limit(1);
  
    if (shop_id) {
      queryBuilder.andWhere('shop.id = :shop_id', { shop_id });
    }
  
    return await queryBuilder.getRawMany();
  }
  
  async getTopSellingProducts(shop_id: number): Promise<any> {
    const queryBuilder = this.productsRepository
      .createQueryBuilder('product')
      .innerJoin('product.orderProducts', 'orderProduct')
      .innerJoin('orderProduct.orders', 'order', "order.status = 'COMPLETED'")
      .innerJoin('product.shop', 'shop')
      .select([
        'product.name AS product_name',
        'shop.name AS store_name',
        'product.thumbnail AS product_image',
        'SUM(orderProduct.qty) AS total_sold',
      ])
      .groupBy('product.id')
      .orderBy('total_sold', 'DESC')
      .limit(1);
  
    if (shop_id) {
      queryBuilder.andWhere('shop.id = :shop_id', { shop_id });
    }
  
    return await queryBuilder.getRawMany();
  }

  create(createDashboardDto: CreateDashboardDto) {
    return 'This action adds a new dashboard';
  }

  findAll() {
    return `This action returns all dashboard`;
  }

  findOne(id: number) {
    return `This action returns a #${id} dashboard`;
  }

  update(id: number, updateDashboardDto: UpdateDashboardDto) {
    return `This action updates a #${id} dashboard`;
  }

  remove(id: number) {
    return `This action removes a #${id} dashboard`;
  }
}
