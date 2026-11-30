import { BadRequestException, Injectable } from '@nestjs/common';
import { CreateWishListDto } from './dto/create-wish-list.dto';
import { UpdateWishListDto } from './dto/update-wish-list.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WishList } from './entities/wish-list.entity';
import { WishListProduct } from './entities/wish-list-product.entity';
import { ProductAttributeCombination } from 'src/product-attribute-combination/entities/product-attribute-combination.entity';

@Injectable()
export class WishListService {
  constructor(
    @InjectRepository(WishList)
    private readonly wishListRepository: Repository<WishList>,
    @InjectRepository(WishListProduct)
    private readonly wishListProductRepository: Repository<WishListProduct>,
    @InjectRepository(ProductAttributeCombination)
    private productAttributeCombinationRepository: Repository<ProductAttributeCombination>,
  ) {}

  async add(createWishListDto: CreateWishListDto) {
    const effectiveUserId = Number(createWishListDto.user_id || createWishListDto.guest_id);
    if (!effectiveUserId || isNaN(effectiveUserId)) {
      throw new BadRequestException(
        'Either user_id or guest_id must be provided',
      );
    }

    const wish_list = await this.findOrCreateWishList(effectiveUserId);

    const wishListProduct = await this.findOrUpdateWishListProduct(
      wish_list.id,
      createWishListDto,
    );

    return wishListProduct;
  }

  private async findOrCreateWishList(
    userId: number,
  ): Promise<WishList> {
    let wish_list = await this.wishListRepository.findOne({
      where: {
        user: { id: userId },
      },
      relations: ['user'],
    });

    // If no wish list exists, create a new one
    if (!wish_list) {
      wish_list = await this.wishListRepository.save({
        user: { id: userId },
        status: 'PENDING',
      });
    }

    return wish_list;
  }

  private async findOrUpdateWishListProduct(
    wishListId: string,
    createWishListDto: CreateWishListDto,
  ): Promise<WishListProduct> {
    let wishListProduct = await this.wishListProductRepository.findOne({
      where: {
        wish_list: { id: wishListId },
        product: { id: createWishListDto.product_id },
        productAttributeCombination: { id: createWishListDto.variation_id },
      },
      relations: ['product', 'wish_list', 'productAttributeCombination'],
    });

    const productCombinationAttribute =
      await this.productAttributeCombinationRepository.findOneBy({
        id: createWishListDto.variation_id,
      });

    if (wishListProduct) {
      throw new BadRequestException('Product already in wish list');
    } else {
      // Create new cart product
      wishListProduct = await this.wishListProductRepository.save({
        wish_list: { id: wishListId },
        product: { id: createWishListDto.product_id },
        productAttributeCombination: { id: createWishListDto.variation_id },
      });
    }

    wishListProduct = await this.wishListProductRepository.findOne({
      where: {
        wish_list: { id: wishListId },
        product: { id: createWishListDto.product_id },
        productAttributeCombination: { id: createWishListDto.variation_id },
      },
      relations: ['product', 'productAttributeCombination'],
    });

    return wishListProduct;
  }

  async findPendingWishLists(userId?: number, guestId?: string) {
    const query = this.wishListRepository.createQueryBuilder('wishList')
      .leftJoinAndSelect('wishList.wish_list_product', 'wishListProduct')
      .leftJoinAndSelect('wishListProduct.product', 'product')
      .leftJoinAndSelect('product.shop', 'shop')
      .leftJoinAndSelect('wishListProduct.productAttributeCombination', 'productAttributeCombination')
      .where('wishList.status = :status', { status: 'PENDING' });
  
    const effectiveUserId = Number(userId || guestId);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      query.andWhere('wishList.user = :userId', { userId: effectiveUserId });
    }
  
    // Order the wish list products by created_datetime descending
    query.orderBy('wishListProduct.created_datetime', 'DESC');
  
    const wishLists = await query.getMany();
    return wishLists;
  }

  // async updateWishlistProductQuantity(
  //   userId: number | null,
  //   guestId: string | null,
  //   productId: string,
  //   variation_id: number,
  //   quantity: number,
  // ): Promise<WishListProduct> {
  //   if (!userId && !guestId) {
  //     throw new BadRequestException(
  //       'Either user_id or guest_id must be provided',
  //     );
  //   }

  //   if (quantity < 1) {
  //     throw new BadRequestException('Quantity must be at least 1');
  //   }

  //   // Find the pending wishlist for the user or guest
  //   const wishlist = await this.findPendingWishlist(userId, guestId);

  //   if (!wishlist) {
  //     throw new BadRequestException('Pending wishlist not found');
  //   }

  //   let wishlistProduct = await this.wishListProductRepository.findOne({
  //     where: {
  //       wish_list: { id: wishlist.id },
  //       product: { id: productId },
  //       productAttributeCombination: { id: variation_id },
  //     },
  //     relations: ['product', 'wish_list', 'productAttributeCombination'],
  //   });

  //   if (!wishlistProduct) {
  //     throw new BadRequestException('Product not found in wishlist');
  //   }

  //   // Update the quantity
  //   await this.wishListProductRepository.update(
  //     {
  //       wish_list: { id: wishlist.id },
  //       product: { id: productId },
  //       productAttributeCombination: { id: variation_id },
  //     },
  //     { quantity },
  //   );

  //   wishlistProduct = await this.wishListProductRepository.findOne({
  //     where: {
  //       wish_list: { id: wishlist.id },
  //       product: { id: productId },
  //       productAttributeCombination: { id: variation_id },
  //     },
  //     relations: ['product', 'productAttributeCombination'],
  //   });

  //   return wishlistProduct;
  // }

  private async findPendingWishlist(
    userId: number | null,
    guestId: string | null,
  ): Promise<WishList> {
    const effectiveUserId = Number(userId || guestId);
    if (!effectiveUserId || isNaN(effectiveUserId)) {
      return null;
    }

    return await this.wishListRepository.findOne({
      where: {
        user: { id: effectiveUserId },
        status: 'PENDING',
      },
      relations: ['user'],
    });
  }

  async removeProductFromWishList(
    userId: number | null,
    guestId: string | null,
    productId: string,
  ): Promise<any> {
    if (!userId && !guestId) {
      throw new BadRequestException(
        'Either user_id or guest_id must be provided',
      );
    }

    // Find the pending wishlist for the user or guest
    const wishList = await this.findPendingWishlist(userId, guestId);

    if (!wishList) {
      throw new BadRequestException('Pending wish list not found');
    }

    // Find the product in the wishlist
    let wishListProduct = await this.wishListProductRepository.findOne({
      where: {
        wish_list: { id: wishList.id },
        product: { id: productId },
      },
      relations: ['product', 'wish_list'],
    });

    if (!wishListProduct) {
      throw new BadRequestException('Product not found in wish list');
    }

    // Mark the product as deleted
    await this.wishListProductRepository.remove(wishListProduct);

    const whereConditions: any = { status: 'PENDING' };
    const effectiveUserId = Number(userId || guestId);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      whereConditions.user = { id: effectiveUserId };
    }

    // Reload the updated wish list product
    const wishListProducts = await this.wishListRepository.find({
      where: whereConditions,
      relations: [
        'wish_list_product',
        'wish_list_product.product',
        'wish_list_product.productAttributeCombination',
      ],
    });

    return wishListProducts;
  }

  create(createWishListDto: CreateWishListDto) {
    return 'This action adds a new wishList';
  }

  findAll() {
    return `This action returns all wishList`;
  }

  findOne(id: number) {
    return `This action returns a #${id} wishList`;
  }

  update(id: number, updateWishListDto: UpdateWishListDto) {
    return `This action updates a #${id} wishList`;
  }

  remove(id: number) {
    return `This action removes a #${id} wishList`;
  }
}
