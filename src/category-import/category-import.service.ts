import { Injectable } from '@nestjs/common';
import { CreateCategoryImportDto } from './dto/create-category-import.dto';
import { UpdateCategoryImportDto } from './dto/update-category-import.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Category } from 'src/category/entities/category.entity';
import { Repository } from 'typeorm';
import { SubCategory } from 'src/sub-category/entities/sub-category.entity';
import { SubSubCategory } from 'src/sub-sub-category/entities/sub-sub-category.entity';
import { SubSubSubCategory } from 'src/sub-sub-sub-category/entities/sub-sub-sub-category.entity';
import * as fs from 'fs';
import * as csv from 'csv-parser';

@Injectable()
export class CategoryImportService {
  constructor(
    @InjectRepository(Category)
    private categoryRepo: Repository<Category>,
    @InjectRepository(SubCategory)
    private subCategoryRepo: Repository<SubCategory>,
    @InjectRepository(SubSubCategory)
    private subSubCategoryRepo: Repository<SubSubCategory>,
    @InjectRepository(SubSubSubCategory)
    private subSubSubCategoryRepo: Repository<SubSubSubCategory>,
  ) {}

  private clean(value: string): string {
    return value?.trim();
  }

  private slugify(value: string): string {
    return value.toLowerCase().replace(/\s+/g, '-');
  }

  async importFromCSV(filePath: string): Promise<void> {
    const records = [];

    return new Promise((resolve, reject) => {
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (row) => records.push(row))
        .on('end', async () => {
          for (const row of records) {
            const categoryName = this.clean(row.category);
            const subCategoryName = this.clean(row.sub_category);
            const subSubCategoryName = this.clean(row.sub_sub_category);
            const subSubSubCategoryName = this.clean(row.sub_sub_sub_category);

            if (!categoryName) continue;

            let category = await this.categoryRepo.findOne({
              where: { name: categoryName, is_deleted: false },
            });
            if (!category) {
              category = this.categoryRepo.create({
                name: categoryName,
                slug: this.slugify(categoryName),
              });
              await this.categoryRepo.save(category);
            }

            let subCategory = null;
            if (subCategoryName) {
              subCategory = await this.subCategoryRepo.findOne({
                where: {
                  name: subCategoryName,
                  category: { id: category.id },
                  is_deleted: false,
                },
              });
              if (!subCategory) {
                subCategory = this.subCategoryRepo.create({
                  name: subCategoryName,
                  slug: this.slugify(subCategoryName),
                  category,
                });
                await this.subCategoryRepo.save(subCategory);
              }
            }

            let subSubCategory = null;
            if (subCategory && subSubCategoryName) {
              subSubCategory = await this.subSubCategoryRepo.findOne({
                where: {
                  name: subSubCategoryName,
                  subCategory: { id: subCategory.id },
                  is_deleted: false,
                },
              });
              if (!subSubCategory) {
                subSubCategory = this.subSubCategoryRepo.create({
                  name: subSubCategoryName,
                  slug: this.slugify(subSubCategoryName),
                  subCategory,
                });
                await this.subSubCategoryRepo.save(subSubCategory);
              }
            }

            if (subSubCategory && subSubSubCategoryName) {
              let subSubSubCategory = await this.subSubSubCategoryRepo.findOne({
                where: {
                  name: subSubSubCategoryName,
                  subSubCategory: { id: subSubCategory.id },
                  is_deleted: false,
                },
              });
              if (!subSubSubCategory) {
                subSubSubCategory = this.subSubSubCategoryRepo.create({
                  name: subSubSubCategoryName,
                  slug: this.slugify(subSubSubCategoryName),
                  subSubCategory,
                });
                await this.subSubSubCategoryRepo.save(subSubSubCategory);
              }
            }
          }

          console.log('CSV Import Done');
          resolve();
        })
        .on('error', reject);
    });
  }
  create(createCategoryImportDto: CreateCategoryImportDto) {
    return 'This action adds a new categoryImport';
  }

  findAll() {
    return `This action returns all categoryImport`;
  }

  findOne(id: number) {
    return `This action returns a #${id} categoryImport`;
  }

  update(id: number, updateCategoryImportDto: UpdateCategoryImportDto) {
    return `This action updates a #${id} categoryImport`;
  }

  remove(id: number) {
    return `This action removes a #${id} categoryImport`;
  }
}
