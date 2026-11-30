import {Injectable, NotFoundException} from '@nestjs/common';
import {CreateUserAddressDto} from './dto/create-user-address.dto';
import {UpdateUserAddressDto} from './dto/update-user-address.dto';
import {InjectRepository} from "@nestjs/typeorm";
import {Repository} from "typeorm";
import {UserAddress} from "./entities/user-address.entity";
import {User} from "../user/entities/user.entity";
import {ADDRESS_TYPE} from "../utils/types";
import {CreateUserAddressMultiDto} from "./dto/create-user-address-multi.dto";

@Injectable()
export class UserAddressService {
  constructor(
      @InjectRepository(UserAddress)
      private userAddressRepository: Repository<UserAddress>,
      @InjectRepository(User)
      private userRepository: Repository<User>,
  ) {}


  async addShipping(createUserAddressDto: CreateUserAddressDto) {
    const effectiveUserId = Number(createUserAddressDto.user_id || createUserAddressDto.guest_id);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      const user = await this.userRepository.findOne({ where: { id: effectiveUserId } });
      if (!user) throw new NotFoundException('User not found');
      createUserAddressDto.user = user;
    }
    const address = this.userAddressRepository.create(
        createUserAddressDto,
    );
    return await this.userAddressRepository.save(address);
  }

  async addAddress(createUserAddressDto: CreateUserAddressDto) {
    const effectiveUserId = Number(createUserAddressDto.user_id || createUserAddressDto.guest_id);
    if (effectiveUserId && !isNaN(effectiveUserId)) {
      const user = await this.userRepository.findOne({ where: { id: effectiveUserId } });
      if (!user) throw new NotFoundException('User not found');
      createUserAddressDto.user = user;
    }
    const address = this.userAddressRepository.create(
        createUserAddressDto,
    );
    return await this.userAddressRepository.save(address);
  }

  async updateAddress(createUserAddressDto: CreateUserAddressDto) {

    const userAddress = await this.userAddressRepository.findOne({ where: { id: createUserAddressDto.id } });

    userAddress.contact_name = createUserAddressDto.contact_name;
    userAddress.email = createUserAddressDto.email;
    userAddress.address_type = createUserAddressDto.address_type;
    userAddress.country = createUserAddressDto.country;
    userAddress.city = createUserAddressDto.city;
    userAddress.zip_code = createUserAddressDto.zip_code;
    userAddress.address = createUserAddressDto.address;

    return await this.userAddressRepository.save(userAddress);
  }



  async findByUserId(id: number,type:string) {
    let userAddress :UserAddress = null;
    let userAddressBilling :UserAddress = null;
    if(!type){
      userAddress = await this.userAddressRepository.findOneBy(
          {
            type:ADDRESS_TYPE.SHIPPING,
            is_default:'Y',
            user: {
              id: id
            }
          });
      userAddressBilling = await this.userAddressRepository.findOneBy(
          {
            type:ADDRESS_TYPE.BILLING,
            is_default:'Y',
            user: {
              id: id
            }
          });
    }else {
      userAddress = await this.userAddressRepository.findOneBy(
          {
            type:type,
            is_default:'Y',
            user: {
              id: id
            }
          });
    }

    if (userAddress && !type) {
      return {shipping:userAddress,billing:userAddressBilling};
    } if(type){
      return userAddress;
    } {
      return {};
    }

  }

  async list(user_id: number) {
      let userAddress :UserAddress[] = [];

      userAddress = await this.userAddressRepository.findBy(
          {
              user: {
                  id: user_id
              }
          });
      return userAddress
  }

    async updateAddressToDefault(createUserAddressDto: CreateUserAddressDto) {
        let userAddress :UserAddress[] = [];

        userAddress = await this.userAddressRepository.findBy(
            {
                user: {
                    id: createUserAddressDto.user_id
                }
            });

        if (userAddress.length > 0) {
            for (const userAddress1 of userAddress) {
                if (createUserAddressDto.group_id == userAddress1.group_id) {
                    userAddress1.is_default = 'Y'
                } else {
                    userAddress1.is_default = 'N'
                }
                await this.userAddressRepository.save(userAddress1);
            }
        }

    }

    async addMulti(createUserAddressDto: CreateUserAddressMultiDto) {

        const group_id = this.groupId();
        let billing = createUserAddressDto.billing;
        let shipping = createUserAddressDto.shipping;
        billing.group_id = group_id
        shipping.group_id = group_id
        const bill = await this.addAddress(billing);
        const ship = await this.addAddress(shipping);
        return {shipping: ship, billing: bill};

    }

    groupId() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; // Uppercase letters and numbers
        let randomString = '';

        // Generate a random string of 6 characters
        for (let i = 0; i < 6; i++) {
            const randomIndex = Math.floor(Math.random() * chars.length);
            randomString += chars[randomIndex];
        }

        const timestamp = Date.now().toString(5).toUpperCase(); // Convert timestamp to base-36 and uppercase it
        // Combine timestamp and random string
        return `${timestamp}-${randomString}`;
    }
}
