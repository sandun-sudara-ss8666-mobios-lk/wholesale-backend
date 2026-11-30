/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unsafe-function-type */
/* eslint-disable @typescript-eslint/no-wrapper-object-types */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable prettier/prettier */
import {
    registerDecorator,
    ValidationArguments,
    ValidationOptions,
    ValidatorConstraint,
    ValidatorConstraintInterface,
} from 'class-validator';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {DataSource, SelectQueryBuilder} from 'typeorm';
import { Workbook } from 'exceljs';
import { Response } from 'express';

@ValidatorConstraint({ async: true })
@Injectable()
export class IsEntityExistConstraint implements ValidatorConstraintInterface {
    constructor(@InjectDataSource() private readonly dataSource: DataSource) {
        console.log(dataSource);
    }

    async validate(value: any, args: ValidationArguments): Promise<boolean> {
        if (!value) return false;

        const [entityClass] = args.constraints; // Get entity class from decorator
        const repository = this.dataSource.getRepository(entityClass);

        // Find the entity by its ID
        const entity = await repository.findOne({ where: { id: value } });
        return !!entity; // Return true if entity exists
    }

    defaultMessage(args: ValidationArguments): string {
        const [entityClass] = args.constraints;
        return `${entityClass.name} with ID '${args.value}' does not exist.`;
    }
}

export function IsEntityExist(
    entityClass: Function,
    validationOptions?: ValidationOptions,
) {
    return function (object: Object, propertyName: string) {
        registerDecorator({
            target: object.constructor,
            propertyName,
            options: validationOptions,
            constraints: [entityClass],
            validator: IsEntityExistConstraint,
        });
    };
}



export async function paginate<T>(
    query: SelectQueryBuilder<T>,
    page: number,
    limit: number,
    isDynamicColumn=false
): Promise<{
    data: T[];
    total: number;
    currentPage: number;
    totalPages: number;
}> {
    const offset = (page - 1) * limit;

    // Apply pagination
    query.skip(offset).take(limit);

    // Execute query and get results
    if (isDynamicColumn) {
      const [rawSql, params] = query.getQueryAndParameters();

      // Manually execute full query to get total group count
      const allData = await query.connection.query(rawSql, params);
      const total = allData.length;

      // Apply pagination manually
      const paginatedSql = `${rawSql} LIMIT ${limit} OFFSET ${offset}`;
      const data = await query.connection.query(paginatedSql, params);

      return {
        data,
        total,
        currentPage: page,
        totalPages: Math.ceil(total / limit),
      };
    } else {
        const [data, total] = await query.getManyAndCount();

        return {
            data,
            total,
            currentPage: page,
            totalPages: Math.ceil(total / limit),
        };
    }

}

// export async function paginateForProducts<T>(
//   query: SelectQueryBuilder<T>,
//   page: number,
//   limit: number,
// ): Promise<{
//   data: T[];
//   total: number;
//   currentPage: number;
//   totalPages: number;
// }> {
//   const offset = (page - 1) * limit;

//   // Apply pagination
//   query.skip(offset).take(limit);

//   // Execute query and fetch both raw and entity data
//   const [entities, total] = await query.getManyAndCount();
//   const rawData = await query.getRawMany(); // Fetch raw data in the same query

//   console.log('Entities Count:', entities.length);
//   console.log('Raw Data Count:', rawData.length);
//   console.log('Total Matching Products (Before Pagination):', total);

//   // Merge `isWishList` from raw data into the entities
//   const formattedData = entities.map((product) => {
//     const rawProduct = rawData.find((p) => p.product_id === (product as any).id);
//     return {
//       ...product,
//       isWishList: rawProduct ? Number(rawProduct.isWishList) === 1 : false,
//     };
//   });
//   console.log('Formatted Product IDs:', formattedData.map((p) => (p as any).id));

//   return {
//     data: formattedData,
//     total,
//     currentPage: page,
//     totalPages: Math.ceil(total / limit),
//   };
// }


export async function paginateForProducts<T>(
  query: SelectQueryBuilder<T>,
  page: number,
  limit: number,
  shuffleSeed?: string | null,
): Promise<{
  data: T[];
  total: number;
  currentPage: number;
  totalPages: number;
  shuffleSeed?: string | null;
}> {
  const offset = (page - 1) * limit;

  // Apply pagination
  query.skip(offset).take(limit);

  // Execute query and fetch both raw and entity data
  const [entities, total] = await query.getManyAndCount();
  const rawData = await query.getRawMany(); // Fetch raw data in the same query

  console.log('Entities Count:', entities.length);
  console.log('Raw Data Count:', rawData.length);
  console.log('Total Matching Products (Before Pagination):', total);

  // Merge `isWishList` from raw data into the entities
  const formattedData = entities.map((product) => {
    const rawProduct = rawData.find((p) => p.product_id === (product as any).id);
    const { description, ...rest } = product as any;
    return {
      ...rest,
      isWishList: rawProduct ? Number(rawProduct.isWishList) === 1 : false,
    };
  });
  console.log('Formatted Product IDs:', formattedData.map((p) => (p as any).id));

  return {
    data: formattedData,
    total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
    shuffleSeed: shuffleSeed ?? null,
  };
}
export async function paginateDynamicField<T>(
    query: SelectQueryBuilder<T>,
    page: number,
    limit: number,
    fields: Record<string, FieldType>
): Promise<{
    data: T[];
    total: number;
    currentPage: number;
    totalPages: number;
}> {
    const offset = (page - 1) * limit;

    // Apply pagination
    query.skip(offset).take(limit);

    // Execute query and fetch both raw and entity data
    const [entities, total] = await query.getManyAndCount();
    const rawData = await query.getRawMany(); // Fetch raw data in the same query

    console.log(entities)
    console.log(rawData)

    // Merge `isWishList` from raw data into the entities
    const formattedData = getData(entities,rawData,fields)



    return {
        data: formattedData,
        total,
        currentPage: page,
        totalPages: Math.ceil(total / limit),
    };
}

type FieldType = 'number' | 'string' | 'boolean';

const getData = (entities: any[], rawData: any[], fields: Record<string, FieldType>) => {
    return entities.map((entity,index) => {
        // Find corresponding raw data entry (assuming `id` is the common key)
        const rawEntry = rawData[index];
        if (rawEntry) {
            // Merge specified fields with correct data type
            Object.entries(fields).forEach(([field, type]) => {
                if (rawEntry[field] !== undefined) {
                    switch (type) {
                        case 'number':
                            entity[field] = isNaN(Number(rawEntry[field])) ? 0 : Number(rawEntry[field]);
                            break;
                        case 'boolean':
                            entity[field] = rawEntry[field] === 'true' || rawEntry[field] === true;
                            break;
                        case 'string':
                        default:
                            entity[field] = String(rawEntry[field]);
                    }
                }
            });
        }

        return entity;
    });
};

export function applyAudit(entity: any, user: any, isCreate = false) {
  if (isCreate) {
    entity.created_by = user.id;
    entity.created_by_role_type = user.roleType;
    console.log("created_by", user.id);
    console.log("created_by_role_type", user.roleType);
  }
  entity.modified_by = user.id;
  entity.modified_by_role_type = user.roleType;
}

  // export function applyAudit(entity: any, user: any, isCreate = false) {
  //   if (!user) {
  //     throw new Error('Audit user missing');
  //   }

  //   const userId = user.id ?? user.userId ?? user.sub;
  //   const roleType = user.roleType ?? user.userType ?? user.role_type;

  //   if (!userId) {
  //     throw new Error('Audit user id missing');
  //   }

  //   if (isCreate) {
  //     entity.created_by = userId;
  //     entity.created_by_role_type = roleType;
  //   }

  //   entity.modified_by = userId;
  //   entity.modified_by_role_type = roleType;
  // }

export interface DataMergeRange {
  startDataIndex: number;
  endDataIndex: number;
  col: number;
  align?: 'left' | 'center' | 'right';
}

export class ExcelExportHelper {
  static async exportToExcel<T>(
    data: T[],
    headers: { header: string; key: string; width?: number }[],
    filename: string,
    res: Response,
    introRows?: (string | number)[][],
    mergeRanges?: DataMergeRange[],
  ) {
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet('Data');

    // Step 1: Add intro rows
    if (introRows && introRows.length > 0) {
      for (const row of introRows) {
        worksheet.addRow(row);
      }
      worksheet.addRow([]); // Blank row for spacing
    }

    // Step 2: Manually add headers
    const headerRowValues = headers.map((h) => h.header);
    worksheet.addRow(headerRowValues);
    const headerRowNumber = worksheet.rowCount;

    // Step 3: Set column widths manually
    headers.forEach((h, i) => {
      worksheet.getColumn(i + 1).width = h.width || 20;
    });

    // Step 4: Add data rows
    data.forEach((item) => {
      const row = headers.map((h) => item[h.key as keyof T]);
      worksheet.addRow(row);
    });

    // Step 5: Apply cell merging if provided
    if (mergeRanges && mergeRanges.length > 0) {
      for (const range of mergeRanges) {
        if (range.endDataIndex > range.startDataIndex) {
          const startRow = headerRowNumber + 1 + range.startDataIndex;
          const endRow = headerRowNumber + 1 + range.endDataIndex;
          worksheet.mergeCells(startRow, range.col, endRow, range.col);
          const cell = worksheet.getCell(startRow, range.col);
          cell.alignment = {
            vertical: 'middle',
            horizontal: range.align || 'left',
            wrapText: true,
          };
        }
      }
    }

    // Step 6: Send to browser
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=${filename}.xlsx`,
    );

    await workbook.xlsx.write(res);
    res.end();
  }
}



