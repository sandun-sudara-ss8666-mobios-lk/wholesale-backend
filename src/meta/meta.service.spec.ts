import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { Product } from '../product/entities/product.entity';
import { MetaConnection } from './entities/meta-connection.entity';
import { MetaOAuthState } from './entities/meta-oauth-state.entity';
import { MetaProductPost } from './entities/meta-product-post.entity';
import { MetaSelectedPage } from './entities/meta-selected-page.entity';
import { decryptToken, encryptToken, hashOAuthState } from './meta-crypto';
import { MetaGraphApiError, MetaGraphClient } from './meta-graph.client';
import { MetaService } from './meta.service';
import { Vendor } from '../vendor/entities/vendor.entity';

function createFixture(envOverrides: Record<string, string | undefined> = {}) {
  const encryptionKey = randomBytes(32).toString('hex');
  const env: Record<string, string | undefined> = {
    META_APP_ID: 'meta-app-123',
    META_APP_SECRET: 'meta-secret-xyz',
    META_CONFIG_ID: 'meta-config-456',
    META_REDIRECT_URI: 'http://localhost:9001/v1/meta/callback',
    META_TOKEN_ENCRYPTION_KEY: encryptionKey,
    META_GRAPH_API_VERSION: 'v21.0',
    FRONTEND_URL: 'http://localhost:5173',
    STOREFRONT_ORIGIN: 'https://store.example.test',
    API_BASE_URL_MEDIA: 'https://media.example.test/v1',
    FACEBOOK_APP_ID: 'legacy-fb-app-id',
    FACEBOOK_APP_SECRET: 'legacy-fb-secret',
    ...envOverrides,
  };

  const configService = {
    get: jest.fn((key: string) => env[key]),
  } as unknown as ConfigService;

  const vendors = new Map<
    number,
    { id: number; status: string; is_deleted: boolean }
  >([
    [7, { id: 7, status: 'ACTIVE', is_deleted: false }],
    [8, { id: 8, status: 'ACTIVE', is_deleted: false }],
    [9, { id: 9, status: 'SUSPENDED', is_deleted: false }],
  ]);

  let nextId = 1;
  const states: MetaOAuthState[] = [];
  const connections: MetaConnection[] = [];
  const selectedPages: MetaSelectedPage[] = [];
  const productPosts: MetaProductPost[] = [];
  const products: Product[] = [];

  const matchesWhere = (row: any, where: any = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value && typeof value === 'object' && '_type' in value) {
        const op = value as { _type: string; _value: any };
        if (op._type === 'in') return op._value.includes(row[key]);
        if (op._type === 'not') return row[key] !== op._value;
        if (op._type === 'lessThanOrEqual') return row[key] <= op._value;
      }
      return row[key] === value;
    });

  const makeRepo = (entity: any) => ({
    create: jest.fn((data: any) => ({ ...data })),
    save: jest.fn(async (row: any) => {
      if (entity === Vendor) return row;
      if (entity === MetaOAuthState) {
        if (!row.id) {
          row.id = nextId++;
          states.push(row);
        }
        return row;
      }
      if (entity === MetaConnection) {
        if (!row.id) {
          row.id = nextId++;
          connections.push(row);
        } else {
          const idx = connections.findIndex((item) => item.id === row.id);
          if (idx >= 0) connections[idx] = row;
        }
        return row;
      }
      if (entity === MetaSelectedPage) {
        const duplicatePage = selectedPages.find(
          (item) => item.pageId === row.pageId && item.id !== row.id,
        );
        if (duplicatePage) {
          const dupErr: any = new Error('Duplicate entry');
          dupErr.code = 'ER_DUP_ENTRY';
          dupErr.errno = 1062;
          throw dupErr;
        }
        if (!row.id) {
          row.id = nextId++;
          selectedPages.push(row);
        } else {
          const idx = selectedPages.findIndex((item) => item.id === row.id);
          if (idx >= 0) selectedPages[idx] = row;
        }
        return row;
      }
      if (entity === MetaProductPost) {
        const duplicate = productPosts.find(
          (item) =>
            item.vendorId === row.vendorId &&
            item.productId === row.productId &&
            item.id !== row.id,
        );
        if (duplicate) {
          const dupErr: any = new Error('Duplicate entry');
          dupErr.code = 'ER_DUP_ENTRY';
          dupErr.errno = 1062;
          throw dupErr;
        }
        if (!row.id) {
          row.id = nextId++;
          productPosts.push(row);
        } else {
          const idx = productPosts.findIndex((item) => item.id === row.id);
          if (idx >= 0) productPosts[idx] = row;
        }
        return row;
      }
      return row;
    }),
    findOne: jest.fn(async ({ where }: any) => {
      if (entity === Vendor) {
        const vendor = vendors.get(where.id);
        return vendor && vendor.is_deleted === Boolean(where.is_deleted)
          ? vendor
          : null;
      }
      if (entity === MetaOAuthState) {
        return states.find((row) => matchesWhere(row, where)) ?? null;
      }
      if (entity === MetaConnection) {
        return connections.find((row) => matchesWhere(row, where)) ?? null;
      }
      if (entity === MetaSelectedPage) {
        return selectedPages.find((row) => matchesWhere(row, where)) ?? null;
      }
      if (entity === MetaProductPost) {
        return productPosts.find((row) => matchesWhere(row, where)) ?? null;
      }
      if (entity === Product) {
        return products.find((row) => matchesWhere(row, where)) ?? null;
      }
      return null;
    }),
    find: jest.fn(async ({ where }: any) => {
      if (entity === MetaSelectedPage) {
        return selectedPages.filter((row) => matchesWhere(row, where));
      }
      if (entity === MetaProductPost) {
        return productPosts.filter((row) => matchesWhere(row, where));
      }
      return [];
    }),
    delete: jest.fn(async (target: any, where?: any) => {
      const targetEntity = where === undefined ? entity : target;
      const criteria = where === undefined ? target : where;
      const removeMatching = (list: any[]) => {
        for (let i = list.length - 1; i >= 0; i -= 1) {
          if (matchesWhere(list[i], criteria)) list.splice(i, 1);
        }
      };
      if (targetEntity === MetaOAuthState) removeMatching(states);
      if (targetEntity === MetaConnection) removeMatching(connections);
      if (targetEntity === MetaSelectedPage) removeMatching(selectedPages);
      return { affected: 1 };
    }),
  });

  const vendorRepo = makeRepo(Vendor);
  const connectionRepo = makeRepo(MetaConnection);
  const selectedPageRepo = makeRepo(MetaSelectedPage);
  const oauthStateRepo = makeRepo(MetaOAuthState);
  const productPostRepo = makeRepo(MetaProductPost);
  const productRepo = makeRepo(Product);

  const txManager = {
    create: jest.fn((entity: any, data: any) => makeRepo(entity).create(data)),
    save: jest.fn((row: any) => {
      if ('stateHash' in row) return oauthStateRepo.save(row);
      if ('encryptedUserToken' in row) return connectionRepo.save(row);
      if ('encryptedPageToken' in row) return selectedPageRepo.save(row);
      if ('fbPostId' in row && 'productUrl' in row)
        return productPostRepo.save(row);
      return row;
    }),
    findOne: jest.fn((entity: any, options: any) =>
      makeRepo(entity).findOne(options),
    ),
    delete: jest.fn((entity: any, criteria: any) =>
      makeRepo(entity).delete(entity, criteria),
    ),
    createQueryBuilder: jest.fn(() => ({
      update: jest.fn(() => ({
        set: jest.fn(({ usedAt }: { usedAt: Date }) => ({
          where: jest.fn((_sql: string, params: { id: number; now: Date }) => ({
            execute: jest.fn(async () => {
              const row = states.find(
                (item) =>
                  item.id === params.id &&
                  item.usedAt === null &&
                  item.expiresAt > params.now,
              );
              if (!row) return { affected: 0 };
              row.usedAt = usedAt;
              return { affected: 1 };
            }),
          })),
        })),
      })),
    })),
  };

  const dataSource = {
    transaction: jest.fn(async (fn: any) => fn(txManager)),
  } as any;

  const graphClient = {
    exchangeCodeForShortLivedToken: jest.fn(),
    exchangeForLongLivedToken: jest.fn(),
    getGrantedPermissions: jest.fn(),
    getMe: jest.fn(),
    getAccounts: jest.fn(),
    publishPagePhoto: jest.fn(),
    publishPageFeed: jest.fn(),
  } as unknown as jest.Mocked<MetaGraphClient>;

  const service = new MetaService(
    configService,
    dataSource,
    graphClient,
    vendorRepo as any,
    connectionRepo as any,
    selectedPageRepo as any,
    oauthStateRepo as any,
    productPostRepo as any,
    productRepo as any,
  );

  return {
    service,
    graphClient,
    encryptionKey,
    states,
    connections,
    selectedPages,
    productPosts,
    products,
  };
}

const mainVendor = { id: 7, role: 'vendor', roleType: 'vendor' };
const secondVendor = { id: 8, role: 'vendor', roleType: 'vendor' };
const subVendor = {
  id: 22,
  role: 'vendor',
  roleType: 'sub-vendor',
  main_vendor: 7,
};

describe('MetaService', () => {
  it('does not fall back to legacy FACEBOOK_* env keys', async () => {
    const { service } = createFixture({
      META_APP_ID: undefined,
      META_APP_SECRET: '',
    });

    await expect(service.createConnectUrl(mainVendor)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('blocks sub-vendors, admins, refresh tokens, and suspended vendors', async () => {
    const { service } = createFixture();

    await expect(service.createConnectUrl(subVendor)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      service.getStatus({ id: 1, role: 'admin', roleType: 'admin' }),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.disconnect({ ...mainVendor, tokenType: 'refresh' }),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      service.createConnectUrl({ id: 9, role: 'vendor', roleType: 'vendor' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('generates a Business Login dialog URL without scope and stores a hashed single-use state', async () => {
    const { service, states } = createFixture();

    const result = await service.createConnectUrl(mainVendor);
    const parsed = new URL(result.url);

    expect(parsed.origin + parsed.pathname).toBe(
      'https://www.facebook.com/v21.0/dialog/oauth',
    );
    expect(parsed.searchParams.get('client_id')).toBe('meta-app-123');
    expect(parsed.searchParams.get('redirect_uri')).toBe(
      'http://localhost:9001/v1/meta/callback',
    );
    expect(parsed.searchParams.get('config_id')).toBe('meta-config-456');
    expect(parsed.searchParams.get('response_type')).toBe('code');
    expect(parsed.searchParams.has('scope')).toBe(false);

    const rawState = parsed.searchParams.get('state')!;
    expect(rawState).toHaveLength(64);
    expect(states).toHaveLength(1);
    expect(states[0].stateHash).toBe(hashOAuthState(rawState));
    expect(states[0].stateHash).not.toBe(rawState);
    expect(states[0].usedAt).toBeNull();
  });

  it('handles callback exchange, permission check, AES-256-GCM storage, and single-use state consumption', async () => {
    const { service, graphClient, states, connections, encryptionKey } =
      createFixture();
    const { url } = await service.createConnectUrl(mainVendor);
    const state = new URL(url).searchParams.get('state')!;

    graphClient.exchangeCodeForShortLivedToken.mockResolvedValue({
      accessToken: 'short-token',
      tokenType: 'bearer',
      expiresIn: 3600,
    });
    graphClient.exchangeForLongLivedToken.mockResolvedValue({
      accessToken: 'long-lived-user-token-secret',
      tokenType: 'bearer',
      expiresIn: 5184000,
    });
    graphClient.getGrantedPermissions.mockResolvedValue([
      { permission: 'pages_show_list', status: 'granted' },
      { permission: 'pages_read_engagement', status: 'granted' },
      { permission: 'pages_manage_posts', status: 'granted' },
    ]);
    graphClient.getMe.mockResolvedValue({ id: 'fb-user-1', name: 'Jane Doe' });

    const redirect = await service.handleCallback({ code: 'auth-code', state });
    expect(redirect).toBe(
      'http://localhost:5173/vendor/settings/facebook?meta_status=connected',
    );
    expect(states[0].usedAt).toBeInstanceOf(Date);
    expect(connections).toHaveLength(1);
    expect(connections[0].encryptedUserToken).not.toContain(
      'long-lived-user-token-secret',
    );
    expect(decryptToken(connections[0].encryptedUserToken, encryptionKey)).toBe(
      'long-lived-user-token-secret',
    );

    // Replaying the same state must fail without calling Meta again.
    const replayRedirect = await service.handleCallback({
      code: 'auth-code',
      state,
    });
    expect(replayRedirect).toContain('meta_error=invalid_or_expired_state');
    expect(graphClient.exchangeCodeForShortLivedToken).toHaveBeenCalledTimes(1);
  });

  it('rejects expired states, user cancellation, and missing permissions on callback', async () => {
    const { service, graphClient, states, connections } = createFixture();

    const first = await service.createConnectUrl(mainVendor);
    const expiredState = new URL(first.url).searchParams.get('state')!;
    states[0].expiresAt = new Date(Date.now() - 1000);
    expect(
      await service.handleCallback({ code: 'abc', state: expiredState }),
    ).toContain('meta_error=invalid_or_expired_state');

    const second = await service.createConnectUrl(mainVendor);
    const cancelState = new URL(second.url).searchParams.get('state')!;
    expect(
      await service.handleCallback({
        error: 'access_denied',
        error_reason: 'user_denied',
        state: cancelState,
      }),
    ).toBe(
      'http://localhost:5173/vendor/settings/facebook?meta_status=cancelled',
    );

    const third = await service.createConnectUrl(mainVendor);
    const partialPermState = new URL(third.url).searchParams.get('state')!;
    graphClient.exchangeCodeForShortLivedToken.mockResolvedValue({
      accessToken: 'short',
      tokenType: 'bearer',
      expiresIn: 3600,
    });
    graphClient.exchangeForLongLivedToken.mockResolvedValue({
      accessToken: 'long',
      tokenType: 'bearer',
      expiresIn: 3600,
    });
    graphClient.getGrantedPermissions.mockResolvedValue([
      { permission: 'pages_show_list', status: 'granted' },
      { permission: 'pages_read_engagement', status: 'declined' },
    ]);

    const missingPermRedirect = await service.handleCallback({
      code: 'code-2',
      state: partialPermState,
    });
    expect(missingPermRedirect).toContain('meta_error=missing_permissions');
    expect(missingPermRedirect).toContain(
      'missing=pages_read_engagement%2Cpages_manage_posts',
    );
    expect(connections).toHaveLength(0);
  });

  it('lists Pages without leaking tokens and enforces CREATE_CONTENT + one-vendor-per-page', async () => {
    const { service, graphClient, connections, selectedPages, encryptionKey } =
      createFixture();
    connections.push({
      id: 1,
      vendorId: 7,
      metaUserId: 'fb-1',
      metaUserName: 'Owner',
      encryptedUserToken: encryptToken('user-token-7', encryptionKey),
      tokenExpiresAt: null,
      grantedPermissions: [
        'pages_show_list',
        'pages_read_engagement',
        'pages_manage_posts',
      ],
      connectedAt: new Date('2026-12-20T10:00:00Z'),
      createdAt: new Date(),
      updatedAt: new Date(),
    } as MetaConnection);
    connections.push({
      id: 2,
      vendorId: 8,
      metaUserId: 'fb-2',
      metaUserName: 'Other Owner',
      encryptedUserToken: encryptToken('user-token-8', encryptionKey),
      tokenExpiresAt: null,
      grantedPermissions: [
        'pages_show_list',
        'pages_read_engagement',
        'pages_manage_posts',
      ],
      connectedAt: new Date('2026-12-20T10:00:00Z'),
      createdAt: new Date(),
      updatedAt: new Date(),
    } as MetaConnection);

    graphClient.getAccounts.mockResolvedValue([
      {
        id: 'page-1',
        name: 'A2Z Main Store',
        category: 'Shopping & Retail',
        tasks: ['MANAGE', 'CREATE_CONTENT'],
        accessToken: 'page-secret-token-1',
      },
      {
        id: 'page-2',
        name: 'Read Only Page',
        category: 'Brand',
        tasks: ['ANALYZE'],
        accessToken: 'page-secret-token-2',
      },
    ]);

    const listResult = await service.listPages(mainVendor);
    expect(JSON.stringify(listResult)).not.toContain('page-secret-token');
    expect(JSON.stringify(listResult)).not.toContain('user-token');
    expect(listResult.pages).toEqual([
      {
        id: 'page-1',
        name: 'A2Z Main Store',
        category: 'Shopping & Retail',
        tasks: ['MANAGE', 'CREATE_CONTENT'],
        canCreateContent: true,
        isSelected: false,
        connectedToOtherVendor: false,
      },
      {
        id: 'page-2',
        name: 'Read Only Page',
        category: 'Brand',
        tasks: ['ANALYZE'],
        canCreateContent: false,
        isSelected: false,
        connectedToOtherVendor: false,
      },
    ]);

    await expect(
      service.selectPage(mainVendor, { pageId: 'unknown-page' }),
    ).rejects.toThrow(NotFoundException);

    await expect(
      service.selectPage(mainVendor, { pageId: 'page-2' }),
    ).rejects.toThrow(ForbiddenException);

    const selected = await service.selectPage(mainVendor, {
      pageId: 'page-1',
    });
    expect(selected.selectedPage.pageName).toBe('A2Z Main Store');
    expect(JSON.stringify(selected)).not.toContain('page-secret-token');
    expect(selectedPages).toHaveLength(1);
    expect(
      decryptToken(selectedPages[0].encryptedPageToken, encryptionKey),
    ).toBe('page-secret-token-1');

    // Second vendor cannot claim the same Page.
    await expect(
      service.selectPage(secondVendor, { pageId: 'page-1' }),
    ).rejects.toThrow(ConflictException);

    const status = await service.getStatus(mainVendor);
    expect(status.connected).toBe(true);
    expect(status.hasPageSelected).toBe(true);
    expect(status.selectedPage?.pageId).toBe('page-1');
    expect(JSON.stringify(status)).not.toContain('token-');

    const disconnected = await service.disconnect(mainVendor);
    expect(disconnected).toEqual({
      disconnected: true,
      connected: false,
      hasPageSelected: false,
      selectedPage: null,
    });
    expect(selectedPages).toHaveLength(0);
    expect(connections.filter((c) => c.vendorId === 7)).toHaveLength(0);

    expect(await service.getStatus(mainVendor)).toEqual({
      connected: false,
      hasPageSelected: false,
      connectedAt: null,
      tokenExpiresAt: null,
      grantedPermissions: [],
      metaUserId: null,
      metaUserName: null,
      selectedPage: null,
    });
  });

  it('maps revoked Meta tokens to UnauthorizedException and requires connection for pages', async () => {
    const { service, graphClient, connections, encryptionKey } =
      createFixture();
    await expect(service.listPages(mainVendor)).rejects.toThrow(
      BadRequestException,
    );

    connections.push({
      id: 1,
      vendorId: 7,
      metaUserId: 'fb-1',
      metaUserName: 'Owner',
      encryptedUserToken: encryptToken('revoked-token', encryptionKey),
      tokenExpiresAt: null,
      grantedPermissions: ['pages_show_list'],
      connectedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    } as MetaConnection);

    graphClient.getAccounts.mockRejectedValue(
      new MetaGraphApiError('Token expired', {
        httpStatus: 400,
        code: 190,
        isTokenInvalid: true,
      }),
    );

    await expect(service.listPages(mainVendor)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('publishes owned published products to Facebook Page, prevents duplicates, and allows retry on failure', async () => {
    const {
      service,
      graphClient,
      selectedPages,
      products,
      productPosts,
      encryptionKey,
    } = createFixture();

    selectedPages.push({
      id: 10,
      vendorId: 7,
      connectionId: 1,
      pageId: 'page-7',
      pageName: 'Kavya Outdoor Page',
      category: 'Shopping',
      tasks: ['MANAGE', 'CREATE_CONTENT'],
      encryptedPageToken: encryptToken('page-secret-token-7', encryptionKey),
      selectedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    } as MetaSelectedPage);

    products.push(
      {
        id: 'listing-pub-1',
        name: 'Travel Backpack',
        short_description: '<p>Waterproof <strong>35L</strong> backpack</p>',
        description: '<p>Full details</p>',
        slug: 'product-listing-pub-1',
        thumbnail: 'bag.jpg',
        unit_price: 4500,
        price_currency: 'LKR',
        status: 1,
        is_deleted: false,
        image: [],
        shop: {
          id: 5,
          name: 'Kavya Outdoor Store',
          slug: 'seed-kavya-outdoor-store',
          display_currency: 'LKR',
          is_deleted: false,
          vendor: { id: 7 },
        },
      } as unknown as Product,
      {
        id: 'listing-draft-1',
        name: 'Draft Hat',
        short_description: 'Hidden item',
        description: 'Hidden',
        slug: 'product-listing-draft-1',
        thumbnail: 'hat.jpg',
        unit_price: 1200,
        price_currency: 'LKR',
        status: 0,
        is_deleted: false,
        image: [],
        shop: {
          id: 5,
          name: 'Kavya Outdoor Store',
          slug: 'seed-kavya-outdoor-store',
          display_currency: 'LKR',
          is_deleted: false,
          vendor: { id: 7 },
        },
      } as unknown as Product,
      {
        id: 'listing-other-vendor',
        name: 'Competitor Item',
        short_description: 'Owned by vendor 8',
        description: 'Other vendor',
        slug: 'other-slug',
        thumbnail: 'other.jpg',
        unit_price: 2000,
        price_currency: 'LKR',
        status: 1,
        is_deleted: false,
        image: [],
        shop: {
          id: 6,
          name: 'Other Store',
          slug: 'other-store',
          display_currency: 'LKR',
          is_deleted: false,
          vendor: { id: 8 },
        },
      } as unknown as Product,
    );

    // Role, ownership, and published-only guards
    await expect(
      service.publishProductPost(subVendor, { productId: 'listing-pub-1' }),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.publishProductPost(mainVendor, {
        productId: 'listing-other-vendor',
      }),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.publishProductPost(mainVendor, { productId: 'listing-draft-1' }),
    ).rejects.toThrow(BadRequestException);

    // Preview builds storefront and media URLs strictly from config
    const preview = await service.getProductPostPreview(
      mainVendor,
      'listing-pub-1',
    );
    expect(preview.hasPageSelected).toBe(true);
    expect(preview.pageName).toBe('Kavya Outdoor Page');
    expect(preview.productUrl).toBe(
      'https://seed-kavya-outdoor-store.store.example.test/products/product-listing-pub-1/listing-pub-1',
    );
    expect(preview.photoUrl).toBe(
      'https://media.example.test/v1/media/bag.jpg?type=brand',
    );
    expect(preview.description).toBe('Waterproof 35L backpack');
    expect(preview.formattedPrice).toBe('LKR 4,500.00');
    expect(preview.message).toContain(preview.productUrl);

    // First attempt fails -> saves FAILED status + error message
    graphClient.publishPagePhoto.mockRejectedValueOnce(
      new MetaGraphApiError('Temporary Graph API outage', {
        httpStatus: 500,
        isTokenInvalid: false,
      }),
    );
    await expect(
      service.publishProductPost(mainVendor, { productId: 'listing-pub-1' }),
    ).rejects.toThrow('Temporary Graph API outage');
    expect(productPosts).toHaveLength(1);
    expect(productPosts[0].status).toBe('FAILED');
    expect(productPosts[0].errorMessage).toBe('Temporary Graph API outage');
    expect(productPosts[0].fbPostId).toBeNull();

    // Retry succeeds -> updates same row to POSTED and saves fbPostId + postUrl
    graphClient.publishPagePhoto.mockResolvedValueOnce({
      id: 'photo-99',
      postId: 'page-7_998877',
    });
    const posted = await service.publishProductPost(mainVendor, {
      productId: 'listing-pub-1',
    });
    expect(graphClient.publishPagePhoto).toHaveBeenCalledWith(
      expect.objectContaining({
        pageId: 'page-7',
        pageAccessToken: 'page-secret-token-7',
        photoUrl: 'https://media.example.test/v1/media/bag.jpg?type=brand',
        caption: expect.stringContaining(
          'https://seed-kavya-outdoor-store.store.example.test/products/product-listing-pub-1/listing-pub-1',
        ),
      }),
    );
    expect(posted.status).toBe('POSTED');
    expect(posted.fbPostId).toBe('page-7_998877');
    expect(posted.postUrl).toBe('https://www.facebook.com/page-7_998877');

    // Duplicate post is blocked
    await expect(
      service.publishProductPost(mainVendor, { productId: 'listing-pub-1' }),
    ).rejects.toThrow(ConflictException);
    expect(graphClient.publishPagePhoto).toHaveBeenCalledTimes(2);

    const listed = await service.listProductPosts(mainVendor);
    expect(listed.posts).toHaveLength(1);
    expect(listed.posts[0].fbPostId).toBe('page-7_998877');
  });

  it('requires public storefront and media base URL config instead of hardcoding domains', async () => {
    const { service, products } = createFixture({
      STOREFRONT_ORIGIN: '',
      STOREFRONT_URL: '',
      SHOP_BASE_DOMAIN: '',
      API_BASE_URL_MEDIA: '',
      API_BASE_URL: '',
    });

    products.push({
      id: 'listing-no-cfg',
      name: 'No Config Item',
      short_description: 'Desc',
      description: 'Desc',
      slug: 'slug-1',
      thumbnail: 'item.jpg',
      unit_price: 500,
      price_currency: 'LKR',
      status: 1,
      is_deleted: false,
      image: [],
      shop: {
        id: 5,
        name: 'Store',
        slug: 'my-shop',
        display_currency: 'LKR',
        is_deleted: false,
        vendor: { id: 7 },
      },
    } as unknown as Product);

    await expect(
      service.getProductPostPreview(mainVendor, 'listing-no-cfg'),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
