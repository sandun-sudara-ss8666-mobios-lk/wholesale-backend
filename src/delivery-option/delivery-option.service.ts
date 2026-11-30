import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeliveryOption } from './entities/delivery-option.entity';
import { Repository } from 'typeorm';

@Injectable()
export class DeliveryOptionService {
  constructor(
    @InjectRepository(DeliveryOption)
    private readonly deliveryOptionRepository: Repository<DeliveryOption>,
  ) {}

  async create(option: string): Promise<DeliveryOption> {
    // Check if the option already exists to prevent duplicates
    const existingOption = await this.deliveryOptionRepository.findOneBy({
      option,
    });

    if (existingOption) {
      console.log(
        `Delivery option '${option}' already exists.`,
      );
      return existingOption;
    }

    const newOption = this.deliveryOptionRepository.create({ option });
    const savedOption = await this.deliveryOptionRepository.save(newOption);

    console.log(`Delivery option '${option}' created.`);
    return savedOption;
  }

  async list(): Promise<DeliveryOption[]> {
    return await this.deliveryOptionRepository.find();
  }
}
