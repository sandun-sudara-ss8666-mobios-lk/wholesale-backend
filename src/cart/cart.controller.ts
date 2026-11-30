import { Body, Controller, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { CartService } from './cart.service';
import { AddCartDto } from './dto/add-cart.dto';
import { Public } from '../auth/decorators/public.decorator';
import { handleApiResponse } from '../common/helpers/response.helper';
import { UpdateCartDto } from './dto/update-cart.dto';
import {Roles} from "../auth/decorators/roles.decorator";
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { CurrentUser } from 'src/auth/decorators/user.decorator';

@Controller('cart')
@UseGuards(UnifiedRolesGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Post('add')
  @Roles('admin', 'user', 'guest_user')
  async add(@Body() addCart: AddCartDto, @CurrentUser() user?: any) {
    try {
      if (user?.role === 'guest_user' && !addCart.guest_id) {
        addCart.guest_id = user.guest_id;
      } else if (user?.role === 'user' && !addCart.user_id) {
        addCart.user_id = user.id;
      }
      const payload = await this.cartService.add(addCart);

      return handleApiResponse(
        'Add item to cart successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to add item to cart',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }

  @Post('list')
  @Roles('admin', 'user', 'guest_user')
  async findPendingCarts(
    @Body('user_id') userId?: number,
    @Body('guest_id') guestId?: string,
    @CurrentUser() user?: any,
  ) {
    try {
      if (user?.role === 'guest_user' && !guestId) {
        guestId = user.guest_id;
      } else if (user?.role === 'user' && !userId) {
        userId = user.id;
      }
      const carts = await this.cartService.findPendingCarts(userId, guestId);

      return handleApiResponse(
        'Fetched pending carts successfully',
        HttpStatus.OK,
        carts,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to fetch pending carts',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }

  @Post('update')
  @Roles('admin', 'user', 'guest_user')
  async updateQuantity(
    @Body('user_id') userId: number | undefined,
    @Body('guest_id') guestId: string | undefined,
    @Body('product_id') productId: string,
    @Body('variation_id') variation_id: number,
    @Body('qty') qty: number,
    @CurrentUser() user?: any,
  ) {
    try {
      if (user?.role === 'guest_user' && !guestId) {
        guestId = user.guest_id;
      } else if (user?.role === 'user' && !userId) {
        userId = user.id;
      }
      const updatedProduct = await this.cartService.updateProductQuantity(
        userId || null,
        guestId || null,
        productId,
        variation_id,
        qty,
      );

      return handleApiResponse(
        'Product quantity updated successfully',
        HttpStatus.OK,
        updatedProduct,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to update product quantity',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }

  @Post('remove')
  @Roles('admin', 'user', 'guest_user')
  async removeProduct(
    @Body('user_id') userId: number | undefined,
    @Body('guest_id') guestId: string | undefined,
    @Body('product_id') productId: string,
    @Body('variation_id') variationId: number,
    @CurrentUser() user?: any,
  ) {
    try {
      if (user?.role === 'guest_user' && !guestId) {
        guestId = user.guest_id;
      } else if (user?.role === 'user' && !userId) {
        userId = user.id;
      }
      const removedProduct = await this.cartService.removeProductFromCart(
          userId || null,
          guestId || null,
          productId,
          variationId,
      );

      return handleApiResponse(
        'Product removed from cart successfully',
        HttpStatus.OK,
        removedProduct,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to remove product from cart',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }
}
