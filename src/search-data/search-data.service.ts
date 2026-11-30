import { Shop } from 'src/shop/entities/shop.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Category } from 'src/category/entities/category.entity';
import { Product } from 'src/product/entities/product.entity';
import { IS_APPROVED_METHOD } from 'src/utils/types';
import { Repository } from 'typeorm';
import { CategoryTreeDto } from './dto/category-tree.dto';

type TreeItem = {
  id: number;
  name: string;
  slug: string;
  priority: number | null;
};

type SubSubSubCategoryTreeItem = TreeItem;

type SubSubCategoryTreeItem = TreeItem & {
  subSubSubCategories: SubSubSubCategoryTreeItem[];
};

type SubCategoryTreeItem = TreeItem & {
  subSubCategories: SubSubCategoryTreeItem[];
};

export type CategoryTreeItem = TreeItem & {
  subCategories: SubCategoryTreeItem[];
};

type ProductCategoryMatches = {
  categories: Set<number>;
  subCategories: Set<number>;
  subSubCategories: Set<number>;
  subSubSubCategories: Set<number>;
};

type ProductCategoryRow = {
  categoryId: string | null;
  subCategoryId: string | null;
  subSubCategoryId: string | null;
  subSubSubCategoryId: string | null;
};

@Injectable()
export class SearchDataService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  async searchTree(search?: string): Promise<CategoryTreeItem[]> {
    const categories = await this.categoryRepository
      .createQueryBuilder('category')
      .leftJoinAndSelect(
        'category.subCategories',
        'subCategory',
        'subCategory.is_deleted = :isDeleted',
        { isDeleted: false },
      )
      .leftJoinAndSelect(
        'subCategory.subSubCategories',
        'subSubCategory',
        'subSubCategory.is_deleted = :isDeleted',
      )
      .leftJoinAndSelect(
        'subSubCategory.subSubSubCategories',
        'subSubSubCategory',
        'subSubSubCategory.is_deleted = :isDeleted',
      )
      .where('category.is_deleted = :isDeleted')
      .select([
        'category.id',
        'category.name',
        'category.slug',
        'category.priority',
        'subCategory.id',
        'subCategory.name',
        'subCategory.slug',
        'subCategory.priority',
        'subSubCategory.id',
        'subSubCategory.name',
        'subSubCategory.slug',
        'subSubCategory.priority',
        'subSubSubCategory.id',
        'subSubSubCategory.name',
        'subSubSubCategory.slug',
        'subSubSubCategory.priority',
      ])
      .getMany();

    const tree = categories.map((category) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      priority: category.priority,
      subCategories: (category.subCategories || []).map((subCategory) => ({
        id: subCategory.id,
        name: subCategory.name,
        slug: subCategory.slug,
        priority: subCategory.priority,
        subSubCategories: (subCategory.subSubCategories || []).map(
          (subSubCategory) => ({
            id: subSubCategory.id,
            name: subSubCategory.name,
            slug: subSubCategory.slug,
            priority: subSubCategory.priority,
            subSubSubCategories: (subSubCategory.subSubSubCategories || []).map(
              (subSubSubCategory) => ({
                id: subSubSubCategory.id,
                name: subSubSubCategory.name,
                slug: subSubSubCategory.slug,
                priority: subSubSubCategory.priority,
              }),
            ),
          }),
        ),
      })),
    }));

    this.sortTree(tree);

    const normalizedSearch = search?.trim().toLocaleLowerCase();
    if (!normalizedSearch) {
      return tree;
    }

    const productMatches = await this.findMatchingProductCategories(
      normalizedSearch,
      tree,
    );

    return this.filterTree(tree, normalizedSearch, productMatches);
  }

  async categoryTree(filter: CategoryTreeDto): Promise<CategoryTreeItem[]> {
    const tree = await this.searchTree();
    const query = this.productRepository
      .createQueryBuilder('product')
      .innerJoin('wholesale_listing', 'listing', 'listing.product_id = product.id AND listing.published = 1')
        .innerJoin(Shop, 'shop', 'shop.id = listing.shop_id')
      .innerJoin('shop.vendor', 'vendor')
      .leftJoin('product.product_type', 'productType')
      .select('product.categoryId', 'categoryId')
      .addSelect('product.subCategoryId', 'subCategoryId')
      .addSelect('product.subSubCategoryId', 'subSubCategoryId')
      .addSelect('product.subSubSubCategoryId', 'subSubSubCategoryId')
      .where('vendor.id = :vendorId', { vendorId: filter.vendor_id })
      .andWhere('product.is_deleted = :isDeleted', { isDeleted: false })
      .andWhere('product.status = :status', { status: 1 })
      .andWhere('product.is_approved = :approved', {
        approved: IS_APPROVED_METHOD.APPROVED,
      })
      .distinct(true);

    if (filter.product_type) {
      const typeName =
        filter.product_type === 'PHYSICAL' ? 'Physical' : 'Service';
      query.andWhere('productType.name = :typeName', { typeName });
    }

    const rows = await query.getRawMany<ProductCategoryRow>();
    const matches = this.mapProductRowsToTree(rows, tree);
    const filteredTree = this.filterTree(tree, '\u0000', matches);

    if (filter.with_priority === 'N') {
      this.sortTreeByName(filteredTree);
    }

    return filteredTree;
  }

  private filterTree(
    categories: CategoryTreeItem[],
    search: string,
    productMatches: ProductCategoryMatches,
  ): CategoryTreeItem[] {
    return categories.flatMap((category) => {
      if (this.matches(category, search)) {
        return [category];
      }

      const subCategories = category.subCategories.flatMap((subCategory) => {
        if (this.matches(subCategory, search)) {
          return [subCategory];
        }

        const subSubCategories = subCategory.subSubCategories.flatMap(
          (subSubCategory) => {
            if (this.matches(subSubCategory, search)) {
              return [subSubCategory];
            }

            const subSubSubCategories =
              subSubCategory.subSubSubCategories.filter(
                (item) =>
                  this.matches(item, search) ||
                  productMatches.subSubSubCategories.has(item.id),
              );

            return productMatches.subSubCategories.has(subSubCategory.id) ||
              subSubSubCategories.length
              ? [{ ...subSubCategory, subSubSubCategories }]
              : [];
          },
        );

        return productMatches.subCategories.has(subCategory.id) ||
          subSubCategories.length
          ? [{ ...subCategory, subSubCategories }]
          : [];
      });

      return productMatches.categories.has(category.id) || subCategories.length
        ? [{ ...category, subCategories }]
        : [];
    });
  }

  private async findMatchingProductCategories(
    search: string,
    tree: CategoryTreeItem[],
  ): Promise<ProductCategoryMatches> {
    const booleanSearch = this.toBooleanFullTextSearch(search);
    if (!booleanSearch) {
      return this.emptyProductCategoryMatches();
    }

    const rows = await this.productRepository
      .createQueryBuilder('product')
      .innerJoin('wholesale_listing', 'listing', 'listing.product_id = product.id AND listing.published = 1')
      .select('product.categoryId', 'categoryId')
      .addSelect('product.subCategoryId', 'subCategoryId')
      .addSelect('product.subSubCategoryId', 'subSubCategoryId')
      .addSelect('product.subSubSubCategoryId', 'subSubSubCategoryId')
      .where('product.is_deleted = :isDeleted', { isDeleted: false })
      .andWhere('product.status = :status', { status: 1 })
      .andWhere('product.is_approved = :approved', {
        approved: IS_APPROVED_METHOD.APPROVED,
      })
      .andWhere(
        'MATCH(product.name, product.search_tag) AGAINST (:search IN BOOLEAN MODE)',
        { search: booleanSearch },
      )
      .distinct(true)
      .limit(500)
      .getRawMany<ProductCategoryRow>();

    return this.mapProductRowsToTree(rows, tree);
  }

  private mapProductRowsToTree(
    rows: ProductCategoryRow[],
    tree: CategoryTreeItem[],
  ): ProductCategoryMatches {
    const matches = this.emptyProductCategoryMatches();
    const categoryIds = new Set(tree.map((category) => category.id));
    const subCategoryParents = new Map<number, number>();
    const subSubCategoryParents = new Map<number, number>();
    const subSubSubCategoryParents = new Map<number, number>();

    for (const category of tree) {
      for (const subCategory of category.subCategories) {
        subCategoryParents.set(subCategory.id, category.id);

        for (const subSubCategory of subCategory.subSubCategories) {
          subSubCategoryParents.set(subSubCategory.id, subCategory.id);

          for (const subSubSubCategory of subSubCategory.subSubSubCategories) {
            subSubSubCategoryParents.set(
              subSubSubCategory.id,
              subSubCategory.id,
            );
          }
        }
      }
    }

    for (const row of rows) {
      const categoryId = this.toId(row.categoryId);
      const subCategoryId = this.toId(row.subCategoryId);
      const subSubCategoryId = this.toId(row.subSubCategoryId);
      const subSubSubCategoryId = this.toId(row.subSubSubCategoryId);

      if (!categoryId || !categoryIds.has(categoryId)) {
        continue;
      }

      const subCategoryParentId = subCategoryId
        ? subCategoryParents.get(subCategoryId)
        : null;
      const hasValidSubCategory = subCategoryParentId === categoryId;

      const hasValidSubSubCategory =
        hasValidSubCategory &&
        !!subSubCategoryId &&
        subSubCategoryParents.get(subSubCategoryId) === subCategoryId;

      const hasValidSubSubSubCategory =
        hasValidSubSubCategory &&
        !!subSubSubCategoryId &&
        subSubSubCategoryParents.get(subSubSubCategoryId) === subSubCategoryId;

      if (hasValidSubSubSubCategory) {
        matches.subSubSubCategories.add(subSubSubCategoryId);
      } else if (hasValidSubSubCategory) {
        matches.subSubCategories.add(subSubCategoryId);
      } else if (hasValidSubCategory) {
        matches.subCategories.add(subCategoryId);
      } else {
        matches.categories.add(categoryId);
      }
    }

    return matches;
  }

  private emptyProductCategoryMatches(): ProductCategoryMatches {
    return {
      categories: new Set<number>(),
      subCategories: new Set<number>(),
      subSubCategories: new Set<number>(),
      subSubSubCategories: new Set<number>(),
    };
  }

  private toId(value: string | null): number | null {
    if (value == null) {
      return null;
    }

    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
  }

  private toBooleanFullTextSearch(search: string): string {
    return search
      .normalize('NFKC')
      .split(/\s+/)
      .map((token) => token.replace(/[^\p{L}\p{N}]/gu, ''))
      .filter((token) => token.length >= 2)
      .slice(0, 8)
      .map((token) => `${token}*`)
      .join(' ');
  }

  private matches(item: TreeItem, search: string): boolean {
    return (
      item.name.toLocaleLowerCase().includes(search) ||
      item.slug.toLocaleLowerCase().includes(search)
    );
  }

  private sortTree(categories: CategoryTreeItem[]): void {
    categories.sort(this.compareItems);

    for (const category of categories) {
      category.subCategories.sort(this.compareItems);

      for (const subCategory of category.subCategories) {
        subCategory.subSubCategories.sort(this.compareItems);

        for (const subSubCategory of subCategory.subSubCategories) {
          subSubCategory.subSubSubCategories.sort(this.compareItems);
        }
      }
    }
  }

  private sortTreeByName(categories: CategoryTreeItem[]): void {
    const compareByName = (a: TreeItem, b: TreeItem) =>
      a.name.localeCompare(b.name);
    categories.sort(compareByName);

    for (const category of categories) {
      category.subCategories.sort(compareByName);
      for (const subCategory of category.subCategories) {
        subCategory.subSubCategories.sort(compareByName);
        for (const subSubCategory of subCategory.subSubCategories) {
          subSubCategory.subSubSubCategories.sort(compareByName);
        }
      }
    }
  }

  private readonly compareItems = (a: TreeItem, b: TreeItem): number => {
    if (a.priority == null && b.priority != null) return 1;
    if (a.priority != null && b.priority == null) return -1;

    if (a.priority != null && b.priority != null && a.priority !== b.priority) {
      return a.priority - b.priority;
    }

    return a.name.localeCompare(b.name);
  };
}
