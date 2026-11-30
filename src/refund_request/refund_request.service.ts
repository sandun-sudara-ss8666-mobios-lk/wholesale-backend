import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateRefundRequestDto } from './dto/create-refund_request.dto';
import { UpdateRefundRequestDto } from './dto/update-refund_request.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { RefundRequest } from './entities/refund_request.entity';
import { OrderProduct } from 'src/order-product/entities/order-product.entity';
import { Product } from 'src/product/entities/product.entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';
import { Repository } from 'typeorm';
import { validateParams } from 'src/common/helpers/validator.helper';
import { applyAudit, ExcelExportHelper, paginate } from 'src/common/helpers/common.helper';
import { ORDER_STATUS, REFUND_REQUEST_STATUS } from 'src/utils/types';
import { MailService } from 'src/mail/mail.service';

@Injectable()
export class RefundRequestService {
  constructor(
    @InjectRepository(RefundRequest)
    private readonly refundRequestRepository: Repository<RefundRequest>,
    @InjectRepository(OrderProduct)
    private readonly orderProductRepository: Repository<OrderProduct>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductAttributeCombination)
    private readonly productAttributeCombinationRepository: Repository<ProductAttributeCombination>,
    private readonly mailService: MailService,
  ) {}

  async create(createRefundRequestDto: CreateRefundRequestDto, user: any) {
    validateParams(createRefundRequestDto, ['order_product_id']);
  
    const existingRefund = await this.refundRequestRepository.findOne({
      where: {
        order_product: { id: createRefundRequestDto.order_product_id },
      },
      relations: ['order_product'],
    });
  
    if (existingRefund) {
      throw new BadRequestException('Refund request already exists for this order product');
    }
  
    // Fetch the order product details
    const order_product = await this.orderProductRepository.findOne({
      where: { id: createRefundRequestDto.order_product_id },
      relations: ['orders', 'product', 'product.shop', 'product.shop.vendor'],
    });
  
    if (!order_product) {
      throw new NotFoundException('Order product not found');
    }
  
    // Create and save refund request
    const refundRequest = new RefundRequest();
    refundRequest.order_product = order_product;
    refundRequest.comment = createRefundRequestDto.comment;
  
    applyAudit(refundRequest, user, true);
    const savedRefund = await this.refundRequestRepository.save(refundRequest);
  
    // Send email to vendor
    const vendor = order_product.product.shop.vendor;
    const productName = order_product.product.name;
    const orderId = order_product.orders.order_id;
  
    await this.mailService.sendCustomEmail(
      { email: vendor.email, name: vendor.f_name },
      `Refund Requested: ${productName}`,
      `A refund has been requested for the product "${productName}" in order #${orderId}.`,
      'Please review the refund request and take necessary action.'
    );
  
    return savedRefund;
  }
  

  async list(createRefundRequestDto: CreateRefundRequestDto) {
    const { vendor_id, status, page, limit, name, sub_admin_id, user_id, order_product_id, } = createRefundRequestDto;

    validateParams(createRefundRequestDto, ['page', 'limit']);

    const query = this.refundRequestRepository.createQueryBuilder('refund_request')
      .leftJoinAndSelect('refund_request.order_product', 'order_product')
      .leftJoinAndSelect('order_product.orders', 'orders')
      .leftJoinAndSelect('order_product.product', 'product')
      .leftJoinAndSelect('product.shop', 'shop')
      .leftJoinAndSelect('shop.vendor', 'vendor')
      .leftJoinAndSelect('orders.user', 'customer');

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }

    if (status) {
      query.andWhere('refund_request.status = :status', { status });
    }
    if (name) {
      query.andWhere('LOWER(product.name) LIKE :name', {
        name: `%${name.toLowerCase()}%`,
      });
    }

    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
    }

    if (user_id) {
      query.andWhere('customer.id = :user_id', { user_id });
    }

    if (order_product_id) {
      query.andWhere('order_product.id = :order_product_id', { order_product_id });
    }

    query.orderBy('refund_request.created_datetime', 'DESC');

    return paginate(query, page, limit);
  }

  async exportRefundsToExcel(createRefundRequestDto: CreateRefundRequestDto, res: any) {
    const { vendor_id, status, name } = createRefundRequestDto;

    const query = this.refundRequestRepository.createQueryBuilder('refund_request')
      .leftJoinAndSelect('refund_request.order_product', 'order_product')
      .leftJoinAndSelect('order_product.orders', 'orders')
      .leftJoinAndSelect('order_product.product', 'product')
      .leftJoinAndSelect('product.shop', 'shop')
      .leftJoinAndSelect('shop.vendor', 'vendor')
      .leftJoinAndSelect('orders.user', 'customer');

    if (vendor_id) {
      query.andWhere('vendor.id = :vendor_id', { vendor_id });
    }

    if (status) {
      query.andWhere('refund_request.status = :status', { status });
    }
    if (name) {
      query.andWhere('LOWER(product.name) LIKE :name', {
        name: `%${name.toLowerCase()}%`,
      });
    }

    query.orderBy('refund_request.created_datetime', 'DESC');
    const refunds = await query.getMany();

    // Define Excel headers
    const headers = [
      { header: 'Refund ID', key: 'id', width: 10 },
      { header: 'Created Date', key: 'created_datetime', width: 25 },
      { header: 'Product Name', key: 'product_name', width: 30 },
      { header: 'Order ID', key: 'order_id', width: 25 },
      { header: 'Customer Name', key: 'customer_name', width: 30 },
      { header: 'Customer Phone', key: 'customer_phone', width: 30 },
      { header: 'Total Amount', key: 'total_amount', width: 20 },
      { header: 'Status', key: 'status', width: 20 },
      { header: 'Comment', key: 'comment', width: 40 },
      { header: 'Vendor Remark', key: 'vendor_remark', width: 40 },
    ];

    // Format the data for Excel
    const data = refunds.map((refund) => ({
      id: refund.id,
      created_datetime: refund.created_datetime
        ? new Date(refund.created_datetime).toLocaleDateString('en-GB')
        : '',
      product_name: refund.order_product?.product?.name || '',
      order_id: refund.order_product?.orders?.order_id || '',
      customer_name: refund.order_product?.orders?.user?.name || '',
      customer_phone: refund.order_product?.orders?.user?.phone || '',
      total_amount: refund.order_product?.purchase_price || '',
      status: refund.status,
      comment: refund.comment || '',
      vendor_remark: refund.vendor_remark || '',
    }));

    const fileName = `refund_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;

    await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
  }

  async view(refundRequestId: number) {
    const refundRequest = await this.refundRequestRepository.findOne({
      where: { id: refundRequestId },
      relations: ['order_product', 'order_product.orders', 'order_product.product', 'order_product.product.shop', 'order_product.product.shop.vendor', 'order_product.orders.user', 'order_product.productAttributeCombination'],
    });
    
    if (!refundRequest) {
      throw new NotFoundException('Refund request not found');
    }
    
    return refundRequest;
  }

  async updateStatus(createRefundRequestDto: CreateRefundRequestDto, user: any) {
    validateParams(createRefundRequestDto, ['order_product_id', 'status']);

    const refundRequest = await this.refundRequestRepository.findOne({
      where: { order_product: { id: createRefundRequestDto.order_product_id } },
      relations: [
        'order_product',
        'order_product.product',
        'order_product.productAttributeCombination',
      ],
    });

    if (!refundRequest) {
      throw new NotFoundException('Refund request not found');
    }

    // Only increment stock if transitioning to APPROVED for the first time
    if (
      refundRequest.status !== REFUND_REQUEST_STATUS.APPROVED &&
      createRefundRequestDto.status === REFUND_REQUEST_STATUS.APPROVED
    ) {
      const orderProduct = refundRequest.order_product;
      const qty = orderProduct?.qty || 1;
      const originalProductId = orderProduct?.product?.original_product_id;
      const originalVariationId = orderProduct?.productAttributeCombination?.original_variation_id;

      // 1. Increment live product stock
      if (originalProductId) {
        await this.productRepository.increment(
          { id: originalProductId },
          'current_stock',
          qty,
        );
      }

      // 2. Increment variation stock (if this was a variation product)
      if (originalVariationId) {
        await this.productAttributeCombinationRepository.increment(
          { id: originalVariationId },
          'stock',
          qty,
        );
      }

      // 3. Mark the order product as RETURNED
      if (orderProduct) {
        orderProduct.status = ORDER_STATUS.RETURNED;
        await this.orderProductRepository.save(orderProduct);
      }
    }

    refundRequest.status = createRefundRequestDto.status;
    refundRequest.vendor_remark = createRefundRequestDto.vendor_remark || null;
    applyAudit(refundRequest, user, false);
    return await this.refundRequestRepository.save(refundRequest);
  }

  findAll() {
    return `This action returns all refundRequest`;
  }

  findOne(id: number) {
    return `This action returns a #${id} refundRequest`;
  }

  update(id: number, updateRefundRequestDto: UpdateRefundRequestDto) {
    return `This action updates a #${id} refundRequest`;
  }

  remove(id: number) {
    return `This action removes a #${id} refundRequest`;
  }
}
