import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  HttpStatus,
  Res,
  Query,
  ForbiddenException,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/user.decorator';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import * as CryptoJS from 'crypto-js';
import { v4 as uuidv4 } from 'uuid';
import { Public } from '../auth/decorators/public.decorator';
import {PAYMENT_STATUS_METHOD, TXN_TYPE} from 'src/utils/types';
import { ConfigurationService } from 'src/configuration/configuration.service';

@Controller('payments')
@UseGuards(UnifiedRolesGuard)
export class PaymentsController {

  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly configService: ConfigurationService,
  ) {}

  // private readonly CURRENCY = 'USD';
  // private getKeys(type:string): { secKey: string; profileId: string; accKey: string } {

  //   if(type==TXN_TYPE.CUSTOMER){
  //     const secKey = this.configService.get<string>('CYBER_SOURCE_SEC_KEY');
  //     const profileId = this.configService.get<string>('CYBER_SOURCE_PRO_ID');
  //     const accKey = this.configService.get<string>('CYBER_SOURCE_ACC_KEY');
  //     return {secKey:secKey,profileId:profileId,accKey:accKey};
  //   }else {
  //     const secKey = this.configService.get<string>('CYBER_SOURCE_SEC_KEY_ADMIN');
  //     const profileId = this.configService.get<string>('CYBER_SOURCE_PRO_ID_ADMIN');
  //     const accKey = this.configService.get<string>('CYBER_SOURCE_ACC_KEY_ADMIN');
  //     return {secKey:secKey,profileId:profileId,accKey:accKey};
  //   }
  // }
  // private sign(params: Record<string, string>,secKey:string): string {
  //   const dataToSign = this.buildDataToSign(params);
  //   return this.signData(dataToSign, secKey);
  // }

  // private signData(data: string, secretKey: string): string {
  //   return CryptoJS.HmacSHA256(data, secretKey).toString(CryptoJS.enc.Base64);
  // }

  // private buildDataToSign(params: Record<string, string>): string {
  //   const signedFieldNames = params['signed_field_names'].split(',');
  //   const dataToSign = signedFieldNames.map(
  //     (fieldName) => `${fieldName}=${params[fieldName]}`,
  //   );
  //   return dataToSign.join(',');
  // }

  // @Public()
  // @Post('validate')
  // async createUser(@Body() body: any) {
  //   console.log(body); // Log request body
  //   console.log(body.decision); // Log request body
  //   const payment = await this.paymentsService.paymentUpdate(body);
  //   return { message: 'Updated' };
  // }

  // @Public()
  // @Get(':txnId')
  // async getPaymentForm(@Param('txnId') txnId: string) {

  //   const payment = await this.paymentsService.viewPaymentByRefNumber(txnId);
  //   let keys = this.getKeys(payment.txn_type);

  //   if (payment) {
  //     const params = {
  //       access_key: keys.accKey,
  //       profile_id: keys.profileId,
  //       transaction_uuid: uuidv4(),
  //       signed_field_names: 'bill_to_surname,bill_to_forename,bill_to_address_city,bill_to_address_country,bill_to_email,bill_to_address_line1,access_key,profile_id,transaction_uuid,signed_field_names,unsigned_field_names,signed_date_time,locale,transaction_type,reference_number,amount,currency',
  //       unsigned_field_names: 'unsigned_field_names',
  //       signed_date_time: new Date().toISOString().split('.')[0] + 'Z',
  //       locale: 'en',
  //       transaction_type: 'authorization',
  //       reference_number: payment.reference_number,
  //       amount: payment.amount.toString(),
  //       currency: this.CURRENCY,
  //       // bill_to_address_country: 'LK',
  //       // bill_to_address_city: 'negombo',
  //       // bill_to_surname: 'isuru',
  //       // bill_to_forename: 'prasad',
  //       // bill_to_address_line1: 'negombo',
  //       // bill_to_email: 'prasad@gmail.com',
  //       bill_to_address_country: payment.country,
  //       bill_to_address_city: payment.city,
  //       bill_to_surname: payment.surname,
  //       bill_to_forename: payment.forename,
  //       bill_to_address_line1: payment.address,
  //       bill_to_email: payment.email,
  //     };

  //     const signature = this.sign(params,keys.secKey);

  //     return `
  //     <html>
  //     <head>
  //       <script>
  //         window.onload = function() {
  //           document.getElementById('payment_confirmation').submit();
  //         }
  //       </script>
  //     </head>
  //     <body>
  //       <form id="payment_confirmation" action="https://testsecureacceptance.cybersource.com/pay" method="post">
  //         ${Object.entries(params)
  //         .map(
  //             ([key, value]) =>
  //                 `<input type="hidden" name="${key}" value="${value}">`,
  //         )
  //         .join('\n')}
  //         <input type="hidden" name="signature" value="${signature}">
  //         <input hidden type="submit" value="Confirm">
  //       </form>
  //     </body>
  //     </html>
  //   `;
  //   } else {
  //     return `
  //     <html>
  //     <head>

  //     </head>
  //     <body>
  //       <h1>invalid reference</h1>
  //     </body>
  //     </html>
  //   `;
  //   }
  // }

  @Public()
  @Get('callback')
  async marksPayCallback(
    @Query('trId') trId: string,
    @Query('merchantRID') merchantRID: string,
    @Res() res: any,
  ) {
    const successUrl = this.configService?.returnUrlBase
      ? `${this.configService.returnUrlBase}/confirmation/success`
      : '/';
    const failUrl = this.configService?.returnUrlBase
      ? `${this.configService.returnUrlBase}/confirmation/fail`
      : '/';
    try {
      const success = await this.paymentsService.handleMarksPayCallback(trId, merchantRID);
      return res.redirect(success ? successUrl : failUrl);
    } catch (e) {
      return res.redirect(failUrl);
    }
  }
  

  @Post('create')
  @Roles('admin', 'vendor')
  async createCashPackagePayment(@Body() createPaymentDto: CreatePaymentDto, @CurrentUser() user) {
    try {
      if (user.role === 'vendor') {
        if (user.roleType !== 'vendor' || (createPaymentDto.vendor_id && Number(createPaymentDto.vendor_id) !== Number(user.id))) throw new ForbiddenException('Purchases must belong to your reseller account');
        createPaymentDto.vendor_id = Number(user.id);
        createPaymentDto.user_id = undefined;
      }
      const payload =
        await this.paymentsService.createPayment(createPaymentDto);
      return handleApiResponse(
        'Payment created successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to create payment',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('list')
  @Roles('admin', 'vendor', 'user')
  async findAllPaginated(@Body() createPaymentDto: CreatePaymentDto) {
    try {
      const payload =
        await this.paymentsService.findAllPaginated(createPaymentDto);
      return handleApiResponse(
        'Payment list fetched successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to fetch payment list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('view')
  @Roles('admin', 'vendor', 'user')
  async view(@Body('id') id: number) {
    try {
      const payload = await this.paymentsService.view(id);
      return handleApiResponse(
        'Payment view fetched successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to fetch payment view',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('approve')
  @Roles('admin', 'vendor', 'user')
  async handlePaymentDecision(
    @Body('paymeni_id') paymentId: number,
    @Body('status') status: PAYMENT_STATUS_METHOD,
    @Body('payment_reject_note') payment_reject_note: string,
    @CurrentUser() user,
  ) {
    try {
      const payload = await this.paymentsService.handlePaymentDecision(
        paymentId,
        status,
        payment_reject_note,
        user,
      );
      return handleApiResponse(
        'Payment decision updated successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      if (error.getStatus) throw error;
      console.log(error);
      return handleApiResponse(
        'Failed to update payment decision',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('export')
  @Roles('admin', 'vendor')
  async exportCardPaymentsToExcel(
    @Body('start_date') start_date: string,
    @Body('end_date') end_date: string,
    @Res() res: Response,
  ) {
    try {
      const payload = await this.paymentsService.exportCardPaymentsToExcel(
        start_date,
        end_date,
        res,
      );
      return handleApiResponse(
        'Payments exported successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.log(error);
      return handleApiResponse(
        'Failed to export payments',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }
}
