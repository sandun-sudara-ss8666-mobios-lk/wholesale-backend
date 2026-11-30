import {Injectable, NotFoundException} from '@nestjs/common';
import {CreateAttributeDto} from './dto/create-attribute.dto';
import {UpdateAttributeDto} from './dto/update-attribute.dto';
import {InjectRepository} from "@nestjs/typeorm";
import {Announcement} from "../announcement/entities/announcement.entity";
import {Brackets, Repository} from "typeorm";
import {Attribute} from "./entities/attribute.entity";
import { ExcelExportHelper, paginate } from 'src/common/helpers/common.helper';

@Injectable()
export class AttributeService {

    constructor(
        @InjectRepository(Attribute)
        private attributeRepository: Repository<Attribute>,
    ) {
    }

    async create(createAttributeDto: CreateAttributeDto): Promise<Attribute> {
        const attribute = this.attributeRepository.create(createAttributeDto);
        return await this.attributeRepository.save(attribute);
    }

    // Get all attributes
    async findAll(): Promise<Attribute[]> {
        return await this.attributeRepository.find({where:{is_deleted:false}});
    }

    async list( page: number, limit: number, name?: string) {

        const query = this.attributeRepository.createQueryBuilder('attribute')
            .where('attribute.is_deleted = false');

        if (name) {
            query.andWhere(
            new Brackets(qb => {
                qb.where('attribute.name LIKE :name', { name: `%${name}%` });
            })
            );
        }

        query.orderBy('attribute.created_datetime', 'DESC');

        return await paginate(query, page, limit);
    }

    async exportAttributesToExcel(res: any, name?: string) {

        const query = this.attributeRepository.createQueryBuilder('attribute')
            .where('attribute.is_deleted = false');

        if (name) {
            query.andWhere(
                new Brackets(qb => {
                    qb.where('attribute.name LIKE :name', { name: `%${name}%` });
                })
            );
        }

        query.orderBy('attribute.created_datetime', 'DESC');

        const attributes = await query.getMany();

        const headers = [
            { header: 'ID', key: 'id', width: 10 },
            { header: 'Created Date', key: 'created_datetime', width: 25 },
            { header: 'Attribute Name', key: 'name', width: 30 },
        ];

        const data = attributes.map((attr) => ({
            id: attr.id,
            created_datetime: attr.created_datetime
            ? new Date(attr.created_datetime).toLocaleDateString('en-GB')
            : '',
            name: attr.name,
        }));

        const fileName = `attribute_list_${new Date().toISOString().replace(/[:.]/g, '-')}`;
        await ExcelExportHelper.exportToExcel(data, headers, fileName, res);
    }

    // Get a single attribute by ID
    async findOne(id: number): Promise<Attribute> {
        const attribute = await this.attributeRepository.findOne({
            where: { id: id, is_deleted: false },
            relations: ['attributeValues'],
        });
    
        if (!attribute) {
            throw new NotFoundException(`Attribute with ID ${id} not found`);
        }
    
        return attribute;
    }

    // Update an attribute
    async update(
        updateAttributeDto: UpdateAttributeDto,
    ): Promise<Attribute> {
        const attribute = await this.findOne(updateAttributeDto.id); // Check if it exists
        Object.assign(attribute, updateAttributeDto);
        return await this.attributeRepository.save(attribute);
    }

    // Delete an attribute
    async delete(updateAttributeDto: UpdateAttributeDto): Promise<any> {

        const attribute = await this.findOne(updateAttributeDto.id); // Check if it exists
        attribute.is_deleted = true;
        await this.attributeRepository.save(attribute);

        return attribute.id;
    }
}
