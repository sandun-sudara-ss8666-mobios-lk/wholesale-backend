import {BadRequestException, Injectable} from '@nestjs/common';
import {CreateQuotationRequestDto} from './dto/create-quotation-request.dto';
import {InjectRepository} from '@nestjs/typeorm';
import {User} from 'src/user/entities/user.entity';
import {Brackets, Repository} from 'typeorm';
import {Product} from 'src/product/entities/product.entity';
import {ProductAttributeCombination} from 'src/product-attribute-combination/entities/product-attribute-combination.entity';
import {QuotationRequest} from './entities/quotation-request.entity';
import {QuotationRequestsProduct} from 'src/quotation-requests-product/entities/quotation-requests-product.entity';
import {validateParams} from 'src/common/helpers/validator.helper';
import {ExcelExportHelper, paginate} from "../common/helpers/common.helper";
import {Vendor} from "../vendor/entities/vendor.entity";
import {QuotationCartService} from "../quotation-cart/quotation-cart.service";
import {ChatService} from "../chat-room/chat-room.service";
import {CreateChatDto} from "../chat-room/dto/create-chat.dto";
import {ChatType} from "../chat-room/entities/chat-room.entity";
import { MailService } from 'src/mail/mail.service';
import { EMAIL_CONFIG_TYPE, QUOTATION_PRODUCT_STATUS, USER_TYPE } from 'src/utils/types';

@Injectable()
export class QuotationRequestsService {
  constructor(
    @InjectRepository(QuotationRequest)
    private readonly quotationRequestRepository: Repository<QuotationRequest>,
    @InjectRepository(QuotationRequestsProduct)
    private readonly quotationRequestsProductRepository: Repository<QuotationRequestsProduct>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductAttributeCombination)
    private productAttributeCombinationRepository: Repository<ProductAttributeCombination>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    private readonly quotationCartService: QuotationCartService,
    private readonly chatService: ChatService,
    private readonly mailService: MailService,
  ) {}

  async create(createQuotationRequestDto: CreateQuotationRequestDto) {
    validateParams(createQuotationRequestDto, ['vendorList']);
    // validateParams(createOrderDto,['shipping'])

    for (const productDataDto of createQuotationRequestDto.vendorList) {
      validateParams(productDataDto, ['vendor_id']);

      for (const productDataDtoValidate of productDataDto.product) {
        validateParams(productDataDtoValidate, ['qty', 'product_id']);
      }
    }

    const quotationRequest = new QuotationRequest();
    quotationRequest.status = 'PENDING';
    quotationRequest.total = 0;
    quotationRequest.is_approved = 'P';
    quotationRequest.payment_status = 'PENDING';
    quotationRequest.order_id = this.generateTrackingId();
    const effectiveUserId = Number(createQuotationRequestDto.user_id || createQuotationRequestDto.guest_id);
    const user = effectiveUserId
      ? await this.userRepository.findOne({ where: { id: effectiveUserId } })
      : null;

    if (user && user.user_type === USER_TYPE.NON_CORPORATE) {
      throw new BadRequestException('Quotation requests are not allowed for NON_CORPORATE users');
    }

    quotationRequest.user = user;
    quotationRequest.end_date = createQuotationRequestDto.end_date ? new Date(createQuotationRequestDto.end_date) : null;

    const quotationRequestSaved =
      await this.quotationRequestRepository.save(quotationRequest);
    const quotationRequestProducts: QuotationRequestsProduct[] = [];

    for (const vendor of createQuotationRequestDto.vendorList) {

      //quotationRequestVendorMessage
      // const quotationRequestVendorMessage = new QuotationRequestVendorMessage();
      // quotationRequestVendorMessage.vendor = await this.vendorRepository.findOneBy({
      //   id:vendor.vendor_id
      // })
      // quotationRequestVendorMessage.quotationRequest = quotationRequestSaved;
      // quotationRequestVendorMessage.is_vendor = "N";
      // quotationRequestVendorMessage.is_read = "N";
      // const quotationRequestVendorMessageSaved = await this.quotationRequestVendorMessageRepository.save(quotationRequestVendorMessage);
      //quotationRequestVendorMessage


      let createChatDto : CreateChatDto[] = [];
      for (const productDataDto of vendor.product) {
        await this.quotationCartService.removeItemFromQuotation(createQuotationRequestDto.user_id,createQuotationRequestDto.guest_id,productDataDto.product_id,productDataDto.variation_id)

        const quotationRequestProduct = new QuotationRequestsProduct();
        const productGet = await this.productRepository.findOne({
          where: {
            id: productDataDto.product_id,
            is_deleted: false,
          },
        });

        if (!productGet) {
          throw new BadRequestException(`Product ID ${productDataDto.product_id} is invalid or has been deleted.`);
        }
        quotationRequestProduct.product = productGet;

        let pCombAttribute = null;
        if (productDataDto.variation_id) {
          pCombAttribute = await this.productAttributeCombinationRepository.findOneBy({
            id: productDataDto.variation_id,
          });
        }

        if (pCombAttribute) {
          quotationRequestProduct.productAttributeCombination = pCombAttribute;
        } else {
          quotationRequestProduct.productAttributeCombination = null;
        }

        quotationRequestProduct.quotationRequest = quotationRequestSaved;
        quotationRequestProduct.qty = productDataDto.qty;
        quotationRequestProduct.request_qty = productDataDto.qty;
        quotationRequestProduct.is_approved_user = 'P';
        quotationRequestProduct.is_approved_vendor = 'P';
        quotationRequestProduct.purchase_price = 0.00;
        // quotationRequestProducts.push(quotationRequestProduct);

        let quotationRequestsProduct1 = await this.quotationRequestsProductRepository.save(quotationRequestProduct);

        const comment = productDataDto.comment?.trim();
        const hasDocuments = Array.isArray(productDataDto.documents) && productDataDto.documents.length > 0;

        if (comment || hasDocuments) {
          const createChatDto1 = new CreateChatDto();
          createChatDto1.documents = productDataDto.documents ?? [];
          createChatDto1.message = comment ?? '';
          createChatDto1.quotationProductId = quotationRequestsProduct1.id;
          createChatDto1.userId = createQuotationRequestDto.user_id;
          createChatDto1.vendorId = vendor.vendor_id;
          createChatDto1.senderType = "USER";
          createChatDto1.chatType = ChatType.QUOTATION;

          await this.chatService.sendMessage(createChatDto1);
}

      }
    }

    return quotationRequest.order_id;
  }

   async view(createQuotationRequestDto: CreateQuotationRequestDto) {
    validateParams(createQuotationRequestDto, ['quotation_request_id']);

    const quotationRequest = await this.quotationRequestRepository.findOne({
      where: createQuotationRequestDto.vendor_id
        ? {
            id: createQuotationRequestDto.quotation_request_id,
            quotationRequestsProducts: {
              product: {
                shop: {
                  vendor: { id: createQuotationRequestDto.vendor_id },
                },
              },
            },
          }
        : { id: createQuotationRequestDto.quotation_request_id },
      relations: [
        'quotationRequestsProducts',
        'quotationRequestsProducts.product',
        'quotationRequestsProducts.product.shop.vendor',
        'quotationRequestsProducts.productAttributeCombination',
        'user',
      ],
    });

    if (!quotationRequest) {
      throw new BadRequestException('Quotation request not found.');
    }

    // 📨 Add unread_msg_count for each product
    for (const product of quotationRequest.quotationRequestsProducts) {
      const unreadCount = await this.chatService.getUnreadMessageCount({
        userId: createQuotationRequestDto.user_id,
        vendorId: product.product.shop?.vendor?.id,
        quotationProductId: product.id,
        chatType: ChatType.QUOTATION,
        senderType: createQuotationRequestDto.vendor_id ? 'USER' : 'VENDOR',
      });

      (product as any).unread_msg_count = unreadCount;
    }

    if (createQuotationRequestDto.vendor_id) {
      return quotationRequest;
    }

    const groupedByVendor = quotationRequest.quotationRequestsProducts.reduce((result, product) => {
      const vendorId = product.product.shop.vendor.id;
      if (!result[vendorId]) {
        result[vendorId] = {
          vendor: vendorId,
          shop: product.product.shop,
          quotationRequestsProducts: [],
          end_date: quotationRequest.end_date,
        };
      }
      result[vendorId].quotationRequestsProducts.push(product);
      return result;
    }, {});

    const { password, refresh_token, ...safeUser } = quotationRequest.user;

    return {
      id: quotationRequest.id,
      order_id: quotationRequest.order_id,
      user: safeUser,
      end_date: quotationRequest.end_date,
      vendors: Object.values(groupedByVendor),
    };
  }

  async list(createQuotationRequestDto: CreateQuotationRequestDto) {
    const {
      user_id,
      quotation_request_type,
      vendor_id,
      shop_id,
      date_from,
      date_to,
      guest_id,
      status,
      name,
      sub_admin_id,
      page,
      limit,
    } = createQuotationRequestDto;

    validateParams(createQuotationRequestDto, ['page', 'limit']);
    const query =
      this.quotationRequestRepository.createQueryBuilder('quotationRequest');

    // Add relations
    query
        .leftJoinAndSelect('quotationRequest.quotationRequestsProducts', 'quotationRequestsProducts')
        .leftJoinAndSelect('quotationRequestsProducts.product', 'products')
        .leftJoin('products.shop', 'shop')
        .leftJoin('shop.vendor', 'vendor')
        .leftJoinAndSelect(
            'quotationRequestsProducts.productAttributeCombination',
            'productAttributeCombination',
        )
        .leftJoin('quotationRequest.user', 'user')
        .addSelect(['user.id', 'user.f_name', 'user.l_name'])

    // Filter by status
    if (status) {
      query.andWhere('quotationRequest.status = :status', { status });
    }
    if (quotation_request_type=='VENDOR') {
      query.andWhere('vendor.id = :vendor_id', {vendor_id});
    }
    if (quotation_request_type=='IN_HOUSE') {
      query.andWhere('products.shop is null');
    }

    if (name) {
      query.andWhere(
        new Brackets(qb => {
          qb.where('quotationRequest.order_id LIKE :name', { name: `%${name}%` })
            .orWhere("CONCAT(user.f_name, ' ', user.l_name) LIKE :name", { name: `%${name}%` })
            .orWhere('shop.name LIKE :name', { name: `%${name}%` });
        })
      );
    }

    if (sub_admin_id) {
      query.andWhere('vendor.sub_admin = :sub_admin_id', { sub_admin_id });
    }

    if (date_from && date_to) {
      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);

      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);

      query.andWhere(
        'quotationRequest.created_datetime BETWEEN :adjustedDateFrom AND :adjustedDateFrom',
        {
          adjustedDateFrom,
          adjustedDateTo,
        },
      );
    } else if (date_from) {
      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);

      query.andWhere('quotationRequest.created_datetime >= :adjustedDateFrom', {
        adjustedDateFrom,
      });
    } else if (date_to) {
      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);
      query.andWhere('quotationRequest.created_datetime <= :adjustedDateTo', {
        adjustedDateTo,
      });
    }

    // Filter by customer_id
    const effectiveUserId = Number(user_id || guest_id);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      query.andWhere('quotationRequest.user = :effectiveUserId', { effectiveUserId });
    }
    query.orderBy('quotationRequest.created_datetime', 'DESC');
    query.distinct(true);


    const result = await paginate(query, page, limit);

    // Attach unread_msg_count
    for (const quotation of result.data) {
      let unreadCount = 0;
      for (const product of quotation.quotationRequestsProducts) {
        unreadCount += await this.chatService.getUnreadMessageCount({
          userId: createQuotationRequestDto.user_id,
          vendorId: createQuotationRequestDto.vendor_id,
          quotationProductId: product.id,
          chatType: ChatType.QUOTATION,
          senderType: createQuotationRequestDto.user_id ? 'VENDOR' : 'USER',
        });
      }
      (quotation as any).unread_msg_count = unreadCount;
    }

    return result;
  }

  async exportQuotationRequestsToExcel(createQuotationRequestDto: CreateQuotationRequestDto, res: any) {
    const {
      user_id,
      quotation_request_type,
      vendor_id,
      shop_id,
      date_from,
      date_to,
      guest_id,
      status,
    } = createQuotationRequestDto;

    const query =
      this.quotationRequestRepository.createQueryBuilder('quotationRequest');

    // Add relations
    query
        .leftJoinAndSelect('quotationRequest.quotationRequestsProducts', 'quotationRequestsProducts')
        .leftJoinAndSelect('quotationRequestsProducts.product', 'products')
        .leftJoin('products.shop', 'shop')
        .leftJoin('shop.vendor', 'vendor')
        .leftJoinAndSelect(
            'quotationRequestsProducts.productAttributeCombination',
            'productAttributeCombination',
        )
        .leftJoin('quotationRequest.user', 'user')
        .addSelect(['user.id', 'user.f_name', 'user.l_name'])

    // Filter by status
    if (status) {
      query.andWhere('quotationRequest.status = :status', { status });
    }
    if (quotation_request_type=='VENDOR') {
      query.andWhere('vendor.id = :vendor_id', {vendor_id});
    }
    if (quotation_request_type=='IN_HOUSE') {
      query.andWhere('products.shop is null');
    }

    if (date_from && date_to) {
      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);

      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);

      query.andWhere(
        'quotationRequest.created_datetime BETWEEN :adjustedDateFrom AND :adjustedDateFrom',
        {
          adjustedDateFrom,
          adjustedDateTo,
        },
      );
    } else if (date_from) {
      const adjustedDateFrom = new Date(date_from);
      adjustedDateFrom.setHours(0, 0, 0, 0);

      query.andWhere('quotationRequest.created_datetime >= :adjustedDateFrom', {
        adjustedDateFrom,
      });
    } else if (date_to) {
      const adjustedDateTo = new Date(date_to);
      adjustedDateTo.setHours(23, 59, 59, 999);
      query.andWhere('quotationRequest.created_datetime <= :adjustedDateTo', {
        adjustedDateTo,
      });
    }

    // Filter by customer_id
    const effectiveUserId = Number(user_id || guest_id);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      query.andWhere('quotationRequest.user = :effectiveUserId', { effectiveUserId });
    }
    query.orderBy('quotationRequest.created_datetime', 'DESC');
    query.distinct(true);

    const quotations = await query.getMany();
    const headers = [
        { header: 'ID', key: 'id', width: 10 },
        { header: 'Quotation ID', key: 'order_id', width: 20 },
        { header: 'User', key: 'user_name', width: 25 },
        { header: 'Created Date', key: 'created_datetime', width: 20 },
        { header: 'End Date', key: 'end_date', width: 20 },
        { header: 'Status', key: 'status', width: 15 },
        { header: 'Product Count', key: 'product_count', width: 15 },
        { header: 'Product Names', key: 'product_names', width: 40 },
      ];

      const data = quotations.map(q => ({
        id: q.id,
        order_id: q.order_id,
        user_name: q.user ? `${q.user.f_name} ${q.user.l_name}` : '',
        created_datetime: q.created_datetime ? new Date(q.created_datetime).toLocaleDateString('en-GB') : '',
        end_datetime: q.end_date ? new Date(q.end_date).toLocaleDateString('en-GB') : '',
        status: q.status,
        product_count: q.quotationRequestsProducts?.length || 0,
        product_names: q.quotationRequestsProducts?.map(p => p.product?.name).filter(Boolean).join(', ') || '',
      }));

      const fileName = `quotation_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;
      await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
  }

  generateTrackingId() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; // Uppercase letters and numbers
    let randomString = '';

    // Generate a random string of 6 characters
    for (let i = 0; i < 6; i++) {
      const randomIndex = Math.floor(Math.random() * chars.length);
      randomString += chars[randomIndex];
    }

    const timestamp = Date.now().toString(36).toUpperCase(); // Convert timestamp to base-36 and uppercase it
    // Combine timestamp and random string
    return `${timestamp}-${randomString}`;
  }

  findAll() {
    return `This action returns all quotationRequests`;
  }

  findOne(id: number) {
    return `This action returns a #${id} quotationRequest`;
  }



  remove(id: number) {
    return `This action removes a #${id} quotationRequest`;
  }

  async approve(createQuotationRequestDto: CreateQuotationRequestDto) {
    validateParams(createQuotationRequestDto, ['quotation_request_product_id']);

    const quotationRequestProduct = await this.quotationRequestsProductRepository.findOne({
        where: { id: createQuotationRequestDto.quotation_request_product_id },
        relations: [
            'quotationRequest',
            'quotationRequest.user',
            'product',
            'product.shop',
            'product.shop.vendor',
        ],
    });

    if (!quotationRequestProduct) {
        throw new Error('Quotation request product not found');
    }

    if (this.isQuotationExpired(quotationRequestProduct.quotationRequest.end_date)) {
      throw new BadRequestException('This quotation request has expired and cannot be approved.');
    }

    const quotationRequest = quotationRequestProduct.quotationRequest;
    const vendor = quotationRequestProduct.product.shop?.vendor;

    const userName = quotationRequest.user?.f_name || 'User';
    const shopName = quotationRequestProduct.product.shop?.name || 'Vendor';

    // Validate if the requesting user is the owner of the quotation request
    if (createQuotationRequestDto.user_id) {
        if (quotationRequest.user?.id !== createQuotationRequestDto.user_id) {
            throw new BadRequestException('User is not allowed to approve this product.');
        }
        quotationRequestProduct.is_approved_user = 'Y';

        await this.sendQuotationMessage(
          `${userName} approved the quotation from ${shopName}.`,
          quotationRequestProduct.id,
          quotationRequest.user?.id,
          vendor.id,
          'USER'
        );
    }

    // Validate if the requesting vendor is the vendor for this product
    if (createQuotationRequestDto.vendor_id) {
        if (!vendor || vendor.id !== createQuotationRequestDto.vendor_id) {
            throw new BadRequestException('Vendor is not allowed to approve this product.');
        }
        quotationRequestProduct.is_approved_vendor = 'Y';
        quotationRequestProduct.is_approved_user = 'P';
        quotationRequestProduct.vendor_approval_date = new Date().toISOString();

        await this.sendQuotationMessage(
          `${shopName} approved the quotation request.`,
          quotationRequestProduct.id,
          quotationRequest.user?.id,
          vendor.id,
          'VENDOR'
        );
    }

    // Save updated product approval status
    await this.quotationRequestsProductRepository.save(quotationRequestProduct);

    // Send an email to the vendor if the product is fully approved
    if (quotationRequestProduct.is_approved_user === 'Y' && quotationRequestProduct.is_approved_vendor === 'Y') {
        if (vendor) {
            await this.mailService.sendCustomEmail(
                { email: vendor.email, name: vendor.f_name },
                `Product Quotation Approved: ${quotationRequestProduct.product.name}`,
                `The product "${quotationRequestProduct.product.name}" in quotation request #${quotationRequestProduct.quotationRequest.order_id} has been fully approved.`,
                'You can now proceed with the next steps.',
                EMAIL_CONFIG_TYPE.NOTIFICATION,
            );
        }
        quotationRequestProduct.status = QUOTATION_PRODUCT_STATUS.ACCEPTED;
    }

    // Check if all products in this quotation request are fully approved
    const allProducts = await this.quotationRequestsProductRepository.find({
        where: { quotationRequest: { id: quotationRequestProduct.quotationRequest.id } },
    });

    const allProductsApproved = allProducts.every(
        (product) => product.is_approved_user === 'Y' && product.is_approved_vendor === 'Y'
    );

    // If all products are approved, update the quotation request
    if (allProductsApproved) {
        await this.quotationRequestRepository.update(
            { id: quotationRequestProduct.quotationRequest.id },
            { 
              is_approved: 'Y',
              status: 'ACCEPTED',
            }
        );
    }

    return quotationRequestProduct;
  }

  async reject(createQuotationRequestDto: CreateQuotationRequestDto) {
    validateParams(createQuotationRequestDto, ['quotation_request_product_id']);

    const quotationRequestProduct = await this.quotationRequestsProductRepository.findOne({
        where: { id: createQuotationRequestDto.quotation_request_product_id },
        relations: [
            'quotationRequest',
            'quotationRequest.user',
            'product',
            'product.shop',
            'product.shop.vendor',
        ],
    });

    if (!quotationRequestProduct) {
        throw new Error('Quotation request product not found');
    }

    if (quotationRequestProduct.is_approved_user === 'Y' && quotationRequestProduct.is_approved_vendor === 'Y') {
        throw new BadRequestException('This product has already been fully approved and cannot be rejected.');
    }

    if (this.isQuotationExpired(quotationRequestProduct.quotationRequest.end_date)) {
      throw new BadRequestException('This quotation request has expired and cannot be rejected.');
    }

    const quotationRequest = quotationRequestProduct.quotationRequest;
    const vendor = quotationRequestProduct.product.shop?.vendor;

    const userName = quotationRequest.user?.f_name || 'User';
    const shopName = quotationRequestProduct.product.shop?.name || 'Vendor Shop';

    // Validate if the requesting user is the owner of the quotation request
    if (createQuotationRequestDto.user_id) {
        if (quotationRequest.user?.id !== createQuotationRequestDto.user_id) {
            throw new BadRequestException('User is not allowed to reject this quotation.');
        }
        quotationRequestProduct.is_approved_user = 'N';
        quotationRequestProduct.is_approved_vendor = 'P';

        await this.sendQuotationMessage(
          `${userName} rejected the quotation from ${shopName}.`,
          quotationRequestProduct.id,
          quotationRequest.user?.id,
          vendor.id,
          'USER'
        );
    }

    if (createQuotationRequestDto.vendor_id) {
      if (!vendor || vendor.id !== createQuotationRequestDto.vendor_id) {
        throw new BadRequestException('Vendor is not allowed to reject this quotation.');
      }
      quotationRequestProduct.is_approved_vendor = 'N';
      quotationRequestProduct.vendor_approval_date = null;

      // 👉 Set QuotationRequest status to 'REJECTED'
      quotationRequestProduct.status = QUOTATION_PRODUCT_STATUS.REJECTED;
      await this.quotationRequestRepository.save(quotationRequest);

      await this.sendQuotationMessage(
        `${shopName} rejected the quotation request.`,
        quotationRequestProduct.id,
        quotationRequest.user?.id,
        vendor.id,
        'VENDOR'
      );
    }

    // Save updated product rejection status
    await this.quotationRequestsProductRepository.save(quotationRequestProduct);

    // Check if all products in this quotation request are rejected
    const allProducts = await this.quotationRequestsProductRepository.find({
        where: { quotationRequest: { id: quotationRequestProduct.quotationRequest.id } },
    });

    const allProductsRejected = allProducts.every(
        (product) => product.is_approved_user === 'N' || product.is_approved_vendor === 'N'
    );

    // If all products are rejected, update the quotation request
    if (allProductsRejected) {
        await this.quotationRequestRepository.update(
            { id: quotationRequestProduct.quotationRequest.id },
            { 
              is_approved: 'N',
              status: 'REJECTED'
            }
        );
    }

    return quotationRequestProduct;
  }


  async update(createQuotationRequestDto: CreateQuotationRequestDto) {
    validateParams(createQuotationRequestDto, ['quotation_request_product_id', 'qty', 'price']);

    const quotationRequestProduct = await this.quotationRequestsProductRepository.findOne({
      where: { id: createQuotationRequestDto.quotation_request_product_id },
      relations: ['quotationRequest', 'product', 'product.shop', 'product.shop.vendor', 'quotationRequest.user'],
    });

    console.log('Looking for quotation_request_product_id:', createQuotationRequestDto.quotation_request_product_id);

    if (!quotationRequestProduct) {
      throw new BadRequestException('Quotation request product not found.');
    }

    const quotationRequest = quotationRequestProduct.quotationRequest;

    if (this.isQuotationExpired(quotationRequest?.end_date)) {
      throw new BadRequestException('This quotation request has expired and cannot be updated.');
    }

    const changes: string[] = [];
    const shopName = quotationRequestProduct.product.shop?.name || 'Vendor Shop';

    const formatEnumValueForMessage = (value: string): string => {
      return value
        .split(',')
        .map(item =>
          item
            .toLowerCase()
            .split('_')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ')
        )
        .join(', ');
    };

    if (quotationRequestProduct.purchase_price !== createQuotationRequestDto.price) {
      quotationRequestProduct.purchase_price = createQuotationRequestDto.price;
      changes.push(`price to Rs.${createQuotationRequestDto.price}.00`);
    }

    if (quotationRequestProduct.qty !== createQuotationRequestDto.qty) {
      quotationRequestProduct.qty = createQuotationRequestDto.qty;
      changes.push(`quantity to ${createQuotationRequestDto.qty}`);
    }

    if (quotationRequestProduct.is_tax_included !== createQuotationRequestDto.is_tax_included) {
      quotationRequestProduct.is_tax_included = createQuotationRequestDto.is_tax_included;
      changes.push(`tax status to ${createQuotationRequestDto.is_tax_included ? 'included' : 'excluded'}`);
    }

    if (quotationRequestProduct.quotation_validity_period !== createQuotationRequestDto.quotation_validity_period) {
      quotationRequestProduct.quotation_validity_period = createQuotationRequestDto.quotation_validity_period;
      changes.push(`quotation valid until ${createQuotationRequestDto.quotation_validity_period}`);
    }

    if (createQuotationRequestDto.payment_method !== undefined) {
      const methods = createQuotationRequestDto.payment_method;
      const formatted = Array.isArray(methods) && methods.length > 0 ? methods.join(',') : null;

      if (quotationRequestProduct.payment_method !== formatted) {
        quotationRequestProduct.payment_method = formatted;
        changes.push(`payment method changed to ${formatted ? formatEnumValueForMessage(formatted) : 'none'}`);
      }
    }

    if (createQuotationRequestDto.shipping_method !== undefined) {
      const methods = createQuotationRequestDto.shipping_method;
      const formatted = Array.isArray(methods) && methods.length > 0 ? methods.join(',') : null;

      if (quotationRequestProduct.shipping_method !== formatted) {
        quotationRequestProduct.shipping_method = formatted;
        changes.push(`shipping method set to ${formatted ? formatEnumValueForMessage(formatted) : 'none'}`);
      }
    }

    if (changes.length > 0) {
      const changeMessage = `${shopName} updated ${changes.join(' and ')}.`;

      await this.sendQuotationMessage(
        changeMessage,
        quotationRequestProduct.id,
        quotationRequest.user?.id,
        quotationRequestProduct.product.shop.vendor.id,
        'VENDOR'
      );
    }

    return await this.quotationRequestsProductRepository.save(quotationRequestProduct);
  }

  private isQuotationExpired(endDate: Date | null): boolean {
    if (!endDate) return false;
    const now = new Date();
    return endDate.getTime() < now.getTime();
  }

  async sendMessage(createQuotationRequestDto: CreateQuotationRequestDto) {

    validateParams(createQuotationRequestDto, ['quotation_request_id']);

    const quotationRequest = await this.quotationRequestRepository.findOneBy({id:createQuotationRequestDto.quotation_request_id});

    // const quotationRequestVendorMessage = new QuotationRequestVendorMessage();
    // if(createQuotationRequestDto.vendor_id){
    //   quotationRequestVendorMessage.vendor = await this.vendorRepository.findOneBy({
    //     id:createQuotationRequestDto.vendor_id
    //   })
    //   quotationRequestVendorMessage.is_vendor = "Y";
    // }else {
    //   quotationRequestVendorMessage.is_vendor = "N";
    // }
    //
    // quotationRequestVendorMessage.comment = createQuotationRequestDto.comment??"";
    // quotationRequestVendorMessage.quotationRequest = quotationRequest;
    // quotationRequestVendorMessage.is_read = "N";
    // const quotationRequestVendorMessageSaved = await this.quotationRequestVendorMessageRepository.save(quotationRequestVendorMessage);


    return this.view(createQuotationRequestDto);

  }

  private async sendQuotationMessage(
    message: string,
    quotationProductId: number | null,
    userId: number,
    vendorId: number,
    senderType: 'USER' | 'VENDOR',
  ) {
    const chatDto = new CreateChatDto();
    chatDto.documents = [];
    chatDto.message = message;
    chatDto.quotationProductId = quotationProductId;
    chatDto.userId = userId;
    chatDto.vendorId = vendorId;
    chatDto.senderType = senderType;
    chatDto.chatType = ChatType.QUOTATION;

    await this.chatService.sendMessage(chatDto);

    const vendor = await this.vendorRepository.findOne({
      where: { id: vendorId },
      relations: ['shop'],
    });

    const user = await this.userRepository.findOneBy({ id: userId });

    if (senderType === 'USER' && vendor) {
      const shopName = vendor.shop?.name || 'Vendor';
      await this.mailService.sendCustomEmail(
        { email: vendor.email, name: shopName },
        'New Quotation Message Received',
        `You have received a new message from ${user?.f_name} ${user?.l_name}.`,
        'Please log in to view and respond.',
        EMAIL_CONFIG_TYPE.NOTIFICATION,
      );
    }

    if (senderType === 'VENDOR' && user) {
      await this.mailService.sendCustomEmail(
        { email: user.email, name: `${user.f_name} ${user.l_name}` },
        'New Quotation Message Received',
        `You have received a new message from ${vendor?.shop?.name || 'Vendor'}.`,
        'Please check your quotation chat.',
        EMAIL_CONFIG_TYPE.NOTIFICATION,
      );
    }
  }


  async getMessage(createQuotationRequestDto: CreateQuotationRequestDto) {

    // validateParams(createQuotationRequestDto, ['quotation_request_id','vendor_id']);
    //
    //
    // const query = this.quotationRequestVendorMessageRepository.createQueryBuilder('quotationRequestMessage');
    //
    // // Add relations
    // query.leftJoin('quotationRequestMessage.quotationRequest', 'quotationRequest')
    //     .leftJoin('quotationRequest.quotationRequestsProducts', 'quotationRequestsProducts')
    //     .leftJoin('quotationRequestsProducts.product', 'product')
    //     .leftJoin('product.shop', 'shop')
    //     .leftJoin('shop.vendor', 'vendor')
    //     .leftJoin('quotationRequest.user', 'user')
    //
    // if (createQuotationRequestDto.quotation_request_id) {
    //   query.andWhere('quotationRequest.id = :quotation_request_id', { quotation_request_id:createQuotationRequestDto.quotation_request_id });
    // }
    // if (createQuotationRequestDto.vendor_id) {
    //   query.andWhere('vendor.id = :vendor_id', { vendor_id:createQuotationRequestDto.vendor_id });
    // }
    // if (createQuotationRequestDto.user_id) {
    //   query.andWhere('user.id = :user_id', { user_id:createQuotationRequestDto.user_id });
    // }
    //
    // query.orderBy('quotationRequestMessage.created_datetime', 'ASC');
    // query.distinct(true);
    //
    // return paginate(query,createQuotationRequestDto.page,createQuotationRequestDto.limit);

    return ""
  }
}
