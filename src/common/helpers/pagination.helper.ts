import { SelectQueryBuilder } from 'typeorm';

export interface PaginationOptions {
  page: number;
  limit: number;
  search?: string;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
  searchFields?: string[]; // Fields to search in
}

export async function applyPaginationAndSorting<T>(
  query: SelectQueryBuilder<T>,
  options: PaginationOptions,
): Promise<{ data: T[]; total: number; page: number; lastPage: number }> {
  const { page, limit, search, sortBy, order, searchFields } = options;

  // Add search filter
  if (search && searchFields && searchFields.length > 0) {
    const searchConditions = searchFields.map(
      (field) => `${field} LIKE :search`,
    );
    query.andWhere(`(${searchConditions.join(' OR ')})`, { search: `%${search}%` });
  }

  // Add sorting
  if (sortBy) {
    query.orderBy(sortBy, order || 'ASC');
  }

  // Pagination
  const skip = (page - 1) * limit;
  const take = limit;

  const [data, total] = await query.skip(skip).take(take).getManyAndCount();

  return {
    data,
    total,
    page,
    lastPage: Math.ceil(total / limit),
  };
}
