import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { WishListService } from './wish-list.service';
import { CreateWishListDto } from './dto/create-wish-list.dto';
import { UpdateWishListDto } from './dto/update-wish-list.dto';
import { Public } from 'src/auth/decorators/public.decorator';
import { handleApiResponse } from 'src/common/helpers/response.helper';
import { UnifiedRolesGuard } from 'src/auth/guards/unified-roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';

@Controller('wish-list')
@UseGuards(UnifiedRolesGuard)
export class WishListController {
  constructor(private readonly wishListService: WishListService) {}

  @Public()
  @Post('add')
  @Roles('admin', 'vendor', 'user')
  async add(@Body() createWishListDto: CreateWishListDto) {
    try {
      const payload = await this.wishListService.add(createWishListDto);

      return handleApiResponse(
        'Add item to wish list successfully',
        HttpStatus.CREATED,
        payload,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to add item to wish list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }

  @Public()
  @Post('list')
  @Roles('admin', 'vendor', 'user')
  async findPendingWishLists(
    @Body('user_id') userId?: number,
    @Body('guest_id') guestId?: string,
  ) {
    try {
      const wishLists = await this.wishListService.findPendingWishLists(
        userId,
        guestId,
      );

      return handleApiResponse(
        'Fetched pending wish lists successfully',
        HttpStatus.OK,
        wishLists,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to fetch pending wish lists',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }

  // @Public()
  // @Post('update')
  // async updateWishlistQuantity(
  //   @Body('user_id') userId: number | undefined,
  //   @Body('guest_id') guestId: string | undefined,
  //   @Body('product_id') productId: string,
  //   @Body('variation_id') variation_id: number,
  //   @Body('qty') qty: number,
  // ) {
  //   try {
  //     const updatedProduct =
  //       await this.wishListService.updateWishlistProductQuantity(
  //         userId || null,
  //         guestId || null,
  //         productId,
  //         variation_id,
  //         qty,
  //       );

  //     return handleApiResponse(
  //       'Wishlist product quantity updated successfully',
  //       HttpStatus.OK,
  //       updatedProduct,
  //       null,
  //     );
  //   } catch (e) {
  //     console.error(e);
  //     return handleApiResponse(
  //       'Failed to update wishlist product quantity',
  //       HttpStatus.INTERNAL_SERVER_ERROR,
  //       null,
  //       e,
  //     );
  //   }
  // }

  @Public()
  @Post('remove')
  @Roles('admin', 'vendor', 'user')
  async removeProduct(
    @Body('user_id') userId: number | undefined,
    @Body('guest_id') guestId: string | undefined,
    @Body('product_id') productId: string,
  ) {
    try {
      const removedProduct =
        await this.wishListService.removeProductFromWishList(
          userId || null,
          guestId || null,
          productId,
        );

      return handleApiResponse(
        'Product removed from wish list successfully',
        HttpStatus.OK,
        removedProduct,
        null,
      );
    } catch (e) {
      console.error(e);
      return handleApiResponse(
        'Failed to remove product from wish list',
        HttpStatus.INTERNAL_SERVER_ERROR,
        null,
        e,
      );
    }
  }
  @Post()
  create(@Body() createWishListDto: CreateWishListDto) {
    return this.wishListService.create(createWishListDto);
  }

  @Get()
  findAll() {
    return this.wishListService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.wishListService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateWishListDto: UpdateWishListDto,
  ) {
    return this.wishListService.update(+id, updateWishListDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.wishListService.remove(+id);
  }
}
