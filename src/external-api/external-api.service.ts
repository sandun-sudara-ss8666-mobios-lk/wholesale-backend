import { Injectable } from '@nestjs/common';
import { CreateExternalApiDto } from './dto/create-external-api.dto';
import { UpdateExternalApiDto } from './dto/update-external-api.dto';

@Injectable()
export class ExternalApiService {
  create(createExternalApiDto: CreateExternalApiDto) {
    return 'This action adds a new externalApi';
  }

  findAll() {
    return `This action returns all externalApi`;
  }

  findOne(id: number) {
    return `This action returns a #${id} externalApi`;
  }

  update(id: number, updateExternalApiDto: UpdateExternalApiDto) {
    return `This action updates a #${id} externalApi`;
  }

  remove(id: number) {
    return `This action removes a #${id} externalApi`;
  }
}
