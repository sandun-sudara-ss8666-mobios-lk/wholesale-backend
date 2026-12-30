import {
  CatalogNotification,
  CatalogProduct,
} from './wholesale/catalog.entity';
import { CatalogController } from './wholesale/catalog.controller';
import { CatalogService } from './wholesale/catalog.service';
import { ExchangeRatesModule } from './exchange-rates/exchange-rates.module';
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminRoleModule } from './admin-role/admin-role.module';
import { AdminModule } from './admin/admin.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { AdminJwtStrategy } from './auth/strategy/admin-jwt.strategy';
import { VendorJwtStrategy } from './auth/strategy/vendor-jwt.strategy';
import { ConfigurationModule } from './configuration/configuration.module';
import { ConfigurationService } from './configuration/configuration.service';
import { VendorModule } from './vendor/vendor.module';
import { UserModule } from './user/user.module';
import { ProductModule } from './product/product.module';
import { ShopModule } from './shop/shop.module';
import { CategoryModule } from './category/category.module';
import { BrandModule } from './brand/brand.module';
import { AttributeModule } from './attribute/attribute.module';
import { SubCategoryModule } from './sub-category/sub-category.module';
import { SubSubCategoryModule } from './sub-sub-category/sub-sub-category.module';
import { ProductAttributeValueModule } from './product-attribute-value/product-attribute-value.module';
import { ProductAttributeCombinationModule } from './product-attribute-combination/product-attribute-combination.module';
import { CombinationAttributeValueModule } from './combination-attribute-value/combination-attribute-value.module';
import { AttributeValueModule } from './attribute-value/attribute-value.module';
import { MediaModule } from './media/media.module';
import { AnnouncementModule } from './announcement/announcement.module';
import { ProductImageModule } from './product-image/product-image.module';
import { CartModule } from './cart/cart.module';
import { ShippingAddressModule } from './shipping-address/shipping-address.module';
import { BillingAddressModule } from './billing-address/billing-address.module';
import { WishListModule } from './wish-list/wish-list.module';
import { SubSubSubCategoryModule } from './sub-sub-sub-category/sub-sub-sub-category.module';
import { OrdersModule } from './orders/orders.module';
import { ShopBannerModule } from './shop-banner/shop-banner.module';
import { ReviewModule } from './review/review.module';
import { OrderProductService } from './order-product/order-product.service';
import { OrderProductModule } from './order-product/order-product.module';
import { MailModule } from './mail/mail.module';
import { AdminBannerModule } from './admin-banner/admin-banner.module';
import { QuotationCartModule } from './quotation-cart/quotation-cart.module';
import { SubscriptionPlanModule } from './subscription-plan/subscription-plan.module';
import { BundlePackageModule } from './bundle-package/bundle-package.module';
import { BundlePackageVendorModule } from './bundle-package-vendor/bundle-package-vendor.module';
import { QuotationRequestsModule } from './quotation-requests/quotation-requests.module';
import { QuotationRequestsProductModule } from './quotation-requests-product/quotation-requests-product.module';
import { UserAddressModule } from './user-address/user-address.module';
import { ReviewImageModule } from './review-image/review-image.module';
import { VendorReviewModule } from './vendor-review/vendor-review.module';
import { ChatRoomModule } from './chat-room/chat-room.module';
// import { ServeStaticModule } from '@nestjs/serve-static';
// import { join } from 'path';
import { DeliveryOptionModule } from './delivery-option/delivery-option.module';
import { EmailConfigModule } from './email-config/email-config.module';
import { ProductSpecificationModule } from './product_specification/product_specification.module';
import { CategoryBannerModule } from './category-banner/category-banner.module';
import { TransactionModule } from './transaction/transaction.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { RefundRequestModule } from './refund_request/refund_request.module';
import { BundleProductModule } from './bundle-product/bundle-product.module';
import { BundleBannerModule } from './bundle-banner/bundle-banner.module';
import { LoggerModule } from './common/logger/logger.module';
import { CustomLoggerService } from './common/logger/custom-logger.service';
import { LoggingMiddleware } from './common/middleware/logging.middleware';
import { PaymentsModule } from './payments/payments.module';
import { SubVendorsModule } from './sub_vendors/sub_vendors.module';
import { SubAdminModule } from './sub_admin/sub_admin.module';
import { ExternalApiModule } from './external-api/external-api.module';
import { ExternalUserModule } from './external-user/external-user.module';
import { ProductHistoryModule } from './product-history/product-history.module';
import { CronModule } from './cron/cron.module';
import { DistrictModule } from './district/district.module';
import { ShopDeliveryDistrictsModule } from './shop-delivery-districts/shop-delivery-districts.module';
import { AdminReportModule } from './admin-report/admin-report.module';
import { CategoryImportModule } from './category-import/category-import.module';
import { VendorReportModule } from './vendor-report/vendor-report.module';
import { TemplatePageModule } from './template-page/template-page.module';
import { TemplateModule } from './template/template.module';
import { DomainModule } from './domain/domain.module';
import { ServiceProviderModule } from './service-provider/service-provider.module';
import { SearchDataModule } from './search-data/search-data.module';
import { OfferModule } from './offer/offer.module';
import { CustomerSegmentsModule } from './customer-segments/customer-segments.module';
import { SmsCreditModule } from './sms-credit/sms-credit.module';
import { MetaModule } from './meta/meta.module';

@Module({
  imports: [
    ExchangeRatesModule,
    LoggerModule,
    // ServeStaticModule.forRoot({
    //   rootPath: join(__dirname, '..', 'assets'),
    //   serveRoot: '/assets',
    // }),
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigurationModule],
      inject: [ConfigurationService],
      useFactory: (configurationService: ConfigurationService) => {
        return configurationService.databaseConnectionOptions;
      },
    }),
    TypeOrmModule.forFeature([CatalogProduct, CatalogNotification]),
    AdminModule,
    AdminRoleModule,
    AuthModule,
    VendorModule,
    UserModule,
    ProductModule,
    BrandModule,
    ShopModule,
    AttributeModule,
    SubCategoryModule,
    SubSubCategoryModule,
    CategoryModule,
    ProductAttributeValueModule,
    ProductAttributeCombinationModule,
    CombinationAttributeValueModule,
    AttributeValueModule,
    MediaModule,
    AnnouncementModule,
    ProductImageModule,
    CartModule,
    ShippingAddressModule,
    BillingAddressModule,
    WishListModule,
    SubSubSubCategoryModule,
    OrdersModule,
    OfferModule,
    SubSubSubCategoryModule,
    ShopBannerModule,
    OrderProductModule,
    ShopBannerModule,
    ReviewModule,
    MailModule,
    AdminBannerModule,
    QuotationCartModule,
    QuotationRequestsModule,
    QuotationRequestsProductModule,
    QuotationCartModule,
    SubscriptionPlanModule,
    BundlePackageModule,
    BundlePackageVendorModule,
    UserAddressModule,
    ChatRoomModule,
    ReviewImageModule,
    VendorReviewModule,
    DeliveryOptionModule,
    VendorReviewModule,
    EmailConfigModule,
    ProductSpecificationModule,
    CategoryBannerModule,
    TransactionModule,
    DashboardModule,
    RefundRequestModule,
    BundleProductModule,
    BundleBannerModule,
    PaymentsModule,
    SubVendorsModule,
    SubAdminModule,
    ExternalApiModule,
    ExternalUserModule,
    ProductHistoryModule,
    CronModule,
    DistrictModule,
    ShopDeliveryDistrictsModule,
    AdminReportModule,
    CategoryImportModule,
    VendorReportModule,
    TemplatePageModule,
    TemplateModule,
    DomainModule,
    ServiceProviderModule,
    SearchDataModule,
    CustomerSegmentsModule,
    SmsCreditModule,
    MetaModule,
  ],
  controllers: [CatalogController, AppController],
  providers: [
    CatalogService,
    AppService,
    AdminJwtStrategy,
    VendorJwtStrategy,
    OrderProductService,
  ],
})
export class AppModule implements NestModule {
  constructor(private readonly logger: CustomLoggerService) {}

  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggingMiddleware).forRoutes('*'); // ✅ Apply middleware globally
  }
}
