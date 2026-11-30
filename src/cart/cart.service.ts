import {BadRequestException, Injectable} from '@nestjs/common';
import {AddCartDto} from './dto/add-cart.dto';
import {Cart} from './entities/cart.entity';
import {Repository} from 'typeorm';
import {InjectRepository} from '@nestjs/typeorm';
import {CartProduct} from './entities/cart-product.entity';
import {ProductAttributeCombination} from "../product-attribute-combination/entities/product-attribute-combination.entity";
import { Product } from 'src/product/entities/product.entity';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(Cart)
    private cartRepository: Repository<Cart>,
    @InjectRepository(CartProduct)
    private cartProductRepository: Repository<CartProduct>,
    @InjectRepository(ProductAttributeCombination)
    private productAttributeCombinationRepository: Repository<ProductAttributeCombination>,
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
  ) {}

  async add(addCartDto: AddCartDto) {
    const effectiveUserId = Number(addCartDto.user_id || addCartDto.guest_id);
    if (!effectiveUserId || isNaN(effectiveUserId)) {
      throw new BadRequestException(
        'Either user_id or guest_id must be provided',
      );
    }

    const cart = await this.findOrCreateCart(effectiveUserId);

    const cartProduct = await this.findOrUpdateCartProduct(
      cart.cart_id,
      addCartDto,
    );

    return cartProduct;
  }

  private async findOrCreateCart(
    userId: number,
  ): Promise<Cart> {
    let cart = await this.cartRepository.findOne({
      where: {
        user: { id: userId },
      },
      relations: ['user'],
    });

    // Create new cart if not found
    if (!cart) {
      cart = await this.cartRepository.save({
        user: { id: userId },
        status: 'PENDING',
      });
    }

    return cart;
  }

  private async findOrUpdateCartProduct(
    cartId: string,
    addCartDto: AddCartDto,
  ): Promise<CartProduct> {
    let cartProduct: CartProduct = null;

    // Fetch the product or product variation based on the input
    let availableStock = 0;

    if (addCartDto.variation_id) {
      const productCombination =
        await this.productAttributeCombinationRepository.findOne({
          where: { id: addCartDto.variation_id },
        });

      if (!productCombination) {
        throw new BadRequestException(
          'Selected product variation does not exist.',
        );
      }

      availableStock = productCombination.stock;
    } else if (addCartDto.product_id) {
      const product = await this.productRepository.findOne({
        where: { id: addCartDto.product_id },
      });

      if (!product) {
        throw new BadRequestException('Selected product does not exist.');
      }

      availableStock = product.current_stock;
    }

    // Check if requested quantity exceeds available stock
    if (addCartDto.qty > availableStock) {
      throw new BadRequestException(
        `Requested quantity (${addCartDto.qty}) exceeds available stock (${availableStock}).`,
      );
    }

    // Find existing cart product if available
    if (addCartDto.product_id && addCartDto.variation_id) {
      cartProduct = await this.cartProductRepository.findOne({
        where: {
          cart: { cart_id: cartId },
          product: { id: addCartDto.product_id },
          productAttributeCombination: { id: addCartDto.variation_id },
        },
        relations: ['product', 'cart', 'productAttributeCombination'],
      });
    } else if (addCartDto.product_id) {
      cartProduct = await this.cartProductRepository.findOne({
        where: {
          cart: { cart_id: cartId },
          product: { id: addCartDto.product_id },
        },
        relations: ['product', 'cart', 'productAttributeCombination'],
      });
    }

    if (cartProduct) {
      // Update existing cart product
      const newQuantity = addCartDto.qty + cartProduct.quantity;

      // Check if the updated quantity exceeds available stock
      if (newQuantity > availableStock) {
        throw new BadRequestException(
          `Total quantity (${newQuantity}) exceeds available stock (${availableStock}).`,
        );
      }

      await this.cartProductRepository.update(
        {
          cart: { cart_id: cartId },
          product: { id: addCartDto.product_id },
        },
        {
          quantity: newQuantity,
        },
      );
    } else {
      // Create new cart product
      cartProduct = await this.cartProductRepository.save({
        cart: { cart_id: cartId },
        product: { id: addCartDto.product_id },
        quantity: addCartDto.qty,
        productAttributeCombination: addCartDto.variation_id
          ? { id: addCartDto.variation_id }
          : null,
      });
    }

    // Return the updated or newly created cart product
    return this.cartProductRepository.findOne({
      where: {
        cart: { cart_id: cartId },
        product: { id: addCartDto.product_id },
        productAttributeCombination: addCartDto.variation_id
          ? { id: addCartDto.variation_id }
          : null,
      },
      relations: ['product', 'cart', 'productAttributeCombination'],
    });
  }

  async findPendingCarts(userId?: number, guestId?: string) {
    const whereConditions: any = { status: 'PENDING' };

    const effectiveUserId = Number(userId || guestId);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      whereConditions.user = { id: effectiveUserId };
    }

    const carts = await this.cartRepository.find({
      where: whereConditions,
      relations: [
        'cart_product',
        'cart_product.product',
        'cart_product.product.shop', // Include product details
        'cart_product.productAttributeCombination', // Include product details
      ],
      order: {
        cart_product: {
            created_datetime: 'DESC',
        },
      },
    });

    // Simplify the response
    // const simplifiedCarts = carts.map((cart) => ({
    //   id: cart.cart_id,
    //   status: cart.status,
    //   user: cart.user ? { id: cart.user.id } : null,
    //   guest: cart.guest ? { guest_id: cart.guest.guest_id } : null,
    //   cart_product: cart.cart_product
    //     .filter((cartProduct) => false) // Add this line
    //     .map((cartProduct) => ({
    //       id: cartProduct.cart_product_id,
    //       variation_id: cartProduct.productAttributeCombination,
    //       quantity: cartProduct.quantity,
    //       product: cartProduct.product,
    //     })),
    // }));

    return carts;
  }

  async updateProductQuantity(
    userId: number | null,
    guestId: string | null,
    productId: string,
    variation_id: number,
    quantity: number,
  ): Promise<CartProduct> {
    if (!userId && !guestId) {
      throw new BadRequestException(
        'Either user_id or guest_id must be provided',
      );
    }

    if (quantity < 1) {
      throw new BadRequestException('Quantity must be at least 1');
    }

    // Find the pending cart for the user or guest
    const cart = await this.findPendingCart(userId, guestId);

    if (!cart) {
      throw new BadRequestException('Pending cart not found');
    }

    let cartProduct = await this.cartProductRepository.findOne({
      where: {
        cart: { cart_id: cart.cart_id },
        product: { id: productId },
        productAttributeCombination: { id: variation_id },
      },
      relations: ['product', 'cart', 'productAttributeCombination'],
    });

    if(variation_id){
      cartProduct = await this.cartProductRepository.findOne({
        where: {
          cart: { cart_id: cart.cart_id },
          product: { id: productId },
          productAttributeCombination: { id: variation_id },
        },
        relations: ['product', 'cart', 'productAttributeCombination'],
      });
    }else {
      cartProduct = await this.cartProductRepository.findOne({
        where: {
          cart: { cart_id: cart.cart_id },
          product: { id: productId },
        },
        relations: ['product', 'cart'],
      });
    }

    if (!cartProduct) {
      throw new BadRequestException('Product not found in cart');
    }

    if(variation_id){
      await this.cartProductRepository.update(
          {
            cart: { cart_id: cart.cart_id },
            product: { id: productId },
            productAttributeCombination: { id: variation_id },
          },
          { quantity },
      );

    }else {
      await this.cartProductRepository.update(
          {
            cart: { cart_id: cart.cart_id },
            product: { id: productId }
          },
          { quantity },
      );

    }


    cartProduct = await this.cartProductRepository.findOne({
      where: {
        cart: { cart_id: cart.cart_id },
        product: { id: productId },
        productAttributeCombination: { id: variation_id },
      },
      relations: ['product', 'productAttributeCombination'],
    });

    return cartProduct;
  }

  private async findPendingCart(
    userId: number | null,
    guestId: string | null,
  ): Promise<Cart> {
    const effectiveUserId = Number(userId || guestId);
    if (!effectiveUserId || isNaN(effectiveUserId)) {
      return null;
    }

    return await this.cartRepository.findOne({
      where: {
        user: { id: effectiveUserId },
        status: 'PENDING',
      },
      relations: ['user'],
    });
  }

  async removeProductFromCart(
    userId: number | null,
    guestId: string | null,
    productId: string,
    variationId: number,
  ): Promise<any> {
    if (!userId && !guestId) {
      throw new BadRequestException(
        'Either user_id or guest_id must be provided',
      );
    }

    // Find the pending cart for the user or guest
    const cart = await this.findPendingCart(userId, guestId);

    if (!cart) {
      throw new BadRequestException('Pending cart not found');
    }

    let cartProduct;
    // Find the cart product
    if(variationId){
      cartProduct = await this.cartProductRepository.findOne({
        where: {
          cart: { cart_id: cart.cart_id },
          product: { id: productId },
          productAttributeCombination: { id: variationId },
        },
        relations: ['product', 'cart'],
      });
    }else {
      cartProduct = await this.cartProductRepository.findOne({
        where: {
          cart: { cart_id: cart.cart_id },
          product: { id: productId },
        },
        relations: ['product', 'cart'],
      });
    }


    if (!cartProduct) {
      throw new BadRequestException('Product not found in cart');
    }

    // Mark the product as deleted
    await this.cartProductRepository.remove(cartProduct);

    const whereConditions: any = { status: 'PENDING' };
    const effectiveUserId = Number(userId || guestId);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      whereConditions.user = { id: effectiveUserId };
    }

    return await this.cartRepository.find({
      where: whereConditions,
      relations: [
        'cart_product',
        'cart_product.product', // Include product details
        'cart_product.productAttributeCombination', // Include product details
      ],
    });
  }

  async removeProductFromCartForOrder(
      userId: number | null,
      guestId: string | null,
      productId: string,
      variation_id: number,
  ): Promise<any> {
    if (!userId && !guestId) {
      throw new BadRequestException(
          'Either user_id or guest_id must be provided',
      );
    }

    // Find the pending cart for the user or guest
    const cart = await this.findPendingCart(userId, guestId);

    if(cart){
      let cartProduct;
      if (variation_id) {
        cartProduct = await this.cartProductRepository.findOne({
          where: {
            cart: {cart_id: cart.cart_id},
            product: {id: productId},
            productAttributeCombination: {id: variation_id},
          },
          relations: ['product', 'cart'],
        });
      } else {
        cartProduct = await this.cartProductRepository.findOne({
          where: {
            cart: {cart_id: cart.cart_id},
            product: {id: productId},
          },
          relations: ['product', 'cart'],
        });
      }

      if(cartProduct){
        await this.cartProductRepository.remove(cartProduct);
      }
    }

    return "";
  }
}
