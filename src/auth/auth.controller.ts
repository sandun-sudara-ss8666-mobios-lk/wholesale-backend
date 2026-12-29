import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpStatus,
  HttpException,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreateAuthDto } from './dto/create-auth.dto';
import { UpdateAuthDto } from './dto/update-auth.dto';
import { Public } from './decorators/public.decorator';
import { MarketplaceResponse } from './dto/response.dto';
// import { Admin } from 'src/admin/entities/admin.entity';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { validateTemporaryToken } from 'src/common/helpers/gas.helper';
import { CheckAccountDto } from './dto/check-account.dto';

@Controller('auth')
export class AuthController {
  @Public()
  @Post('check')
  async checkAccount(@Body() dto: CheckAccountDto) {
    try {
      if (!dto?.email) {
        throw new BadRequestException('Email is required');
      }
      const payload = await this.authService.checkAccount(dto);
      return handleApiResponse(
        'Account status checked successfully',
        HttpStatus.OK,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        error.message || 'Failed to check account',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  constructor(private readonly authService: AuthService) {}

  // @Public()
  // @UseGuards(LocalAuthGuard)
  // @Post('admin/login')
  // async login(@Req() request: any) {
  //   try {
  //     const payload = await this.authService.adminLogin(request.user);
  //     if (payload) {
  //       return new MarketplaceResponse<any>(
  //         HttpStatus.CREATED,
  //         'Admin logged in successfully',
  //         payload,
  //       );
  //     }
  //     throw new HttpException(
  //       new MarketplaceResponse<null>(
  //         HttpStatus.NOT_FOUND,
  //         'Admin Login Failed',
  //         null,
  //       ),
  //       HttpStatus.NOT_FOUND,
  //     );
  //   } catch (error) {
  //     console.log(error);
  //     throw new HttpException(
  //       new MarketplaceResponse<null>(
  //         HttpStatus.INTERNAL_SERVER_ERROR,
  //         'Admin Login Failed',
  //         null,
  //       ),
  //       HttpStatus.INTERNAL_SERVER_ERROR,
  //     );
  //   }
  // }

  @Public()
  @UseGuards(LocalAuthGuard)
  @Post('admin/login')
  async adminLogin(@Req() request: any) {
    try {
      const admin = request.user;
      const payload = await this.authService.generateTokenForAdmin(admin);

      return handleApiResponse(
        'Admin logged in successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Admin Login Failed',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Public()
  @Post('vendor/login')
  async vendorLogin(@Req() request: any, @Body('token') token?: string) {
    try {
      let vendor;
      
      // Check if token is provided for token-based authentication
      if (token) {
        // Validate the temporary token via GAS
        const validationResult = await validateTemporaryToken(token, request);
        if (!validationResult || !validationResult.externalRefId) {
          throw new HttpException('Invalid or expired temporary token', HttpStatus.UNAUTHORIZED);
        }

        // Fetch the full vendor data using the externalRefId
        vendor = await this.authService.getVendorByExternalRefId(validationResult.externalRefId);
        if (!vendor) {
          throw new HttpException('Vendor not found', HttpStatus.NOT_FOUND);
        }
      } else {
        // Use email/password authentication
        const { email, password } = request.body;
        
        if (!email || !password) {
          throw new HttpException('Email and password are required when token is not provided', HttpStatus.BAD_REQUEST);
        }

        // Validate vendor credentials
        vendor = await this.authService.validateVendor(email, password);
        
        if (!vendor) {
          throw new HttpException('Invalid credentials', HttpStatus.UNAUTHORIZED);
        }
      }

      const payload = await this.authService.generateTokenForVendor(vendor, request);
      if (payload.access_token && vendor.roleType !== 'sub-vendor') {
        Object.assign(payload, await this.authService.recordCatalogLogin(vendor.id));
      }

      return handleApiResponse(
        'Vendor logged in successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      console.error('Vendor login error:', error);
      return handleApiResponse(
        error.message || 'Vendor Login Failed',
        error.status || HttpStatus.UNAUTHORIZED,
        null,
        error,
      );
    }
  }

  @Public()
  @UseGuards(LocalAuthGuard)
  @Post('user/login')
  async userLogin(@Req() request: any) {
    try {
      const user = request.user;
      const payload = await this.authService.generateTokenForUser(user);
      return handleApiResponse(
        'User logged in successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'User Login Failed',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('refresh-token')
  async refreshToken(@Body('refresh_token') refreshToken: string, @Req() req: any) {
    try {
      const payload = await this.authService.refreshAccessToken(refreshToken, req);
      return handleApiResponse(
        'Access token refreshed successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to refresh access token',
        HttpStatus.UNAUTHORIZED,
        null,
        error,
      );
    }
  }

  @Post('forgot-password')
  async forgotPassword(
    @Body('emailOrPhone') emailOrPhone: string,
    @Body('role') role: string,
    @Body('vendor_id') vendorId?: number,
  ) {
    try {
      const response = await this.authService.sendForgotPasswordOTP(
        emailOrPhone,
        role,
        vendorId,
      );
      return handleApiResponse(
        'OTP sent successfully',
        HttpStatus.OK,
        response,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to send OTP',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post('verify-otp')
  async verifyOTP(
    @Body('emailOrPhone') emailOrPhone: string,
    @Body('role') role: string,
    @Body('otp') otp: string,
    @Body('vendor_id') vendorId?: number,
  ) {
    try {
      const response = await this.authService.verifyForgotPasswordOTP(
        emailOrPhone,
        role,
        otp,
        vendorId,
      );
      return handleApiResponse(
        'OTP verified successfully',
        HttpStatus.OK,
        response,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to verify OTP',
        HttpStatus.UNAUTHORIZED,
        null,
        error,
      );
    }
  }

  @Post('reset-password')
  async resetPassword(
    @Body('emailOrPhone') emailOrPhone: string,
    @Body('role') role: string,
    @Body('otp') otp: string,
    @Body('newPassword') newPassword: string,
    @Body('vendor_id') vendorId?: number,
  ) {
    try {
      const response = await this.authService.resetPassword(
        emailOrPhone,
        role,
        otp,
        newPassword,
        vendorId,
      );
      return handleApiResponse(
        'Password reset successfully',
        HttpStatus.OK,
        response,
        null,
      );
    } catch (error) {
      return handleApiResponse(
        'Failed to reset password',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        error,
      );
    }
  }

  @Post()
  create(@Body() createAuthDto: CreateAuthDto) {
    return this.authService.create(createAuthDto);
  }

  @Get()
  findAll() {
    return this.authService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.authService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateAuthDto: UpdateAuthDto) {
    return this.authService.update(+id, updateAuthDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.authService.remove(+id);
  }
}
