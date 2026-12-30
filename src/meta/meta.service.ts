import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource, In, LessThanOrEqual, Not, Repository } from 'typeorm';
import { Product } from '../product/entities/product.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { PublishMetaPostDto } from './dto/publish-meta-post.dto';
import { SelectMetaPageDto } from './dto/select-meta-page.dto';
import { MetaConnection } from './entities/meta-connection.entity';
import { MetaOAuthState } from './entities/meta-oauth-state.entity';
import {
  MetaProductPost,
  MetaProductPostStatus,
} from './entities/meta-product-post.entity';
import { MetaSelectedPage } from './entities/meta-selected-page.entity';
import {
  decryptToken,
  encryptToken,
  generateOAuthState,
  hashOAuthState,
  parseEncryptionKey,
} from './meta-crypto';
import {
  MetaGraphApiError,
  MetaGraphClient,
  MetaPhotoFile,
} from './meta-graph.client';

export const REQUIRED_META_PERMISSIONS = [
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_posts',
] as const;

export const REQUIRED_PAGE_TASK = 'CREATE_CONTENT';
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const PENDING_POST_LOCK_TTL_MS = 2 * 60 * 1000;
const DEFAULT_FRONTEND_CALLBACK_PATH = '/vendor/settings/facebook';
const DEFAULT_FACEBOOK_WEB_BASE_URL = 'https://www.facebook.com';
const SHOP_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const DOMAIN_PATTERN =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

interface MetaConfig {
  appId: string;
  appSecret: string;
  configId: string;
  redirectUri: string;
  encryptionKey: string;
  graphVersion: string;
  frontendUrl: string;
}

export interface MetaPageSummary {
  id: string;
  name: string;
  category: string | null;
  tasks: string[];
  canCreateContent: boolean;
  isSelected: boolean;
  connectedToOtherVendor: boolean;
}

export interface MetaStatusResponse {
  connected: boolean;
  hasPageSelected: boolean;
  connectedAt: string | null;
  tokenExpiresAt: string | null;
  grantedPermissions: string[];
  metaUserId: string | null;
  metaUserName: string | null;
  selectedPage: {
    pageId: string;
    pageName: string;
    category: string | null;
    tasks: string[];
    selectedAt: string;
  } | null;
}

export interface MetaProductPostSummary {
  productId: string;
  shopId: number;
  pageId: string;
  pageName: string;
  fbPostId: string | null;
  postUrl: string | null;
  productUrl: string;
  status: MetaProductPostStatus;
  errorMessage: string | null;
  postedAt: string | null;
  updatedAt: string;
}

export interface MetaProductPostPreviewResponse {
  productId: string;
  shopId: number;
  shopName: string;
  shopSlug: string;
  hasPageSelected: boolean;
  pageId: string | null;
  pageName: string | null;
  title: string;
  price: number;
  currency: string;
  formattedPrice: string;
  description: string;
  photoUrl: string | null;
  productUrl: string;
  message: string;
  existingPost: MetaProductPostSummary | null;
}

@Injectable()
export class MetaService {
  private readonly logger = new Logger(MetaService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
    private readonly graphClient: MetaGraphClient,
    @InjectRepository(Vendor)
    private readonly vendorRepository: Repository<Vendor>,
    @InjectRepository(MetaConnection)
    private readonly connectionRepository: Repository<MetaConnection>,
    @InjectRepository(MetaSelectedPage)
    private readonly selectedPageRepository: Repository<MetaSelectedPage>,
    @InjectRepository(MetaOAuthState)
    private readonly oauthStateRepository: Repository<MetaOAuthState>,
    @InjectRepository(MetaProductPost)
    private readonly productPostRepository: Repository<MetaProductPost>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  private envValue(key: string): string {
    return (this.configService.get<string>(key) ?? '').trim();
  }

  private isValidHttpUrl(value: string): boolean {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  private getFrontendRedirectUrl(): URL {
    const frontendUrl = this.envValue('FRONTEND_URL');
    if (!frontendUrl || !this.isValidHttpUrl(frontendUrl)) {
      throw new ServiceUnavailableException(
        'FRONTEND_URL is missing or invalid for Meta OAuth callback redirect',
      );
    }
    const callbackPath =
      this.envValue('META_FRONTEND_CALLBACK_PATH') ||
      DEFAULT_FRONTEND_CALLBACK_PATH;
    const normalizedPath = callbackPath.startsWith('/')
      ? callbackPath
      : `/${callbackPath}`;
    const base = new URL(frontendUrl);
    if (base.pathname === '/' || !base.pathname) {
      base.pathname = normalizedPath;
    }
    return base;
  }

  private buildFrontendRedirect(params: Record<string, string>): string {
    const url = this.getFrontendRedirectUrl();
    for (const [key, value] of Object.entries(params)) {
      if (value) {
        url.searchParams.set(key, value);
      }
    }
    return url.toString();
  }

  private getEncryptionKey(): string {
    const key = this.envValue('META_TOKEN_ENCRYPTION_KEY');
    try {
      parseEncryptionKey(key);
    } catch (error: any) {
      throw new ServiceUnavailableException(
        error?.message || 'META_TOKEN_ENCRYPTION_KEY is invalid',
      );
    }
    return key;
  }

  private getGraphVersion(): string {
    const version = this.envValue('META_GRAPH_API_VERSION');
    if (!/^v\d+\.\d+$/.test(version)) {
      throw new ServiceUnavailableException(
        'META_GRAPH_API_VERSION is missing or invalid (expected format like v21.0)',
      );
    }
    return version;
  }

  private getMetaConfig(): MetaConfig {
    const requiredKeys = [
      'META_APP_ID',
      'META_APP_SECRET',
      'META_CONFIG_ID',
      'META_REDIRECT_URI',
      'META_TOKEN_ENCRYPTION_KEY',
      'META_GRAPH_API_VERSION',
      'FRONTEND_URL',
    ] as const;

    const missing = requiredKeys.filter((key) => !this.envValue(key));
    if (missing.length > 0) {
      throw new ServiceUnavailableException(
        `Meta integration configuration incomplete: missing ${missing.join(', ')}`,
      );
    }

    const redirectUri = this.envValue('META_REDIRECT_URI');
    if (!this.isValidHttpUrl(redirectUri)) {
      throw new ServiceUnavailableException(
        'META_REDIRECT_URI must be a valid HTTP or HTTPS URL',
      );
    }

    const frontendUrl = this.envValue('FRONTEND_URL');
    if (!this.isValidHttpUrl(frontendUrl)) {
      throw new ServiceUnavailableException(
        'FRONTEND_URL must be a valid HTTP or HTTPS URL',
      );
    }

    return {
      appId: this.envValue('META_APP_ID'),
      appSecret: this.envValue('META_APP_SECRET'),
      configId: this.envValue('META_CONFIG_ID'),
      redirectUri,
      encryptionKey: this.getEncryptionKey(),
      graphVersion: this.getGraphVersion(),
      frontendUrl,
    };
  }

  private async assertVendorOwner(actor: any): Promise<number> {
    if (!actor || actor.tokenType === 'refresh') {
      throw new UnauthorizedException('Vendor authentication required');
    }
    if (actor.role !== 'vendor' || actor.roleType !== 'vendor') {
      throw new ForbiddenException(
        'Only main vendor owners can manage Facebook Page connections',
      );
    }
    const vendorId = Number(actor.id);
    if (!Number.isSafeInteger(vendorId) || vendorId < 1) {
      throw new ForbiddenException('Invalid vendor account');
    }
    const vendor = await this.vendorRepository.findOne({
      where: { id: vendorId, is_deleted: false },
      select: { id: true, status: true, is_deleted: true },
    });
    if (!vendor) {
      throw new NotFoundException('Vendor account not found');
    }
    if (vendor.status === 'SUSPENDED') {
      throw new ForbiddenException('Seller account is suspended.');
    }
    return vendorId;
  }

  async createConnectUrl(
    actor: any,
  ): Promise<{ url: string; expiresAt: string }> {
    const vendorId = await this.assertVendorOwner(actor);
    const config = this.getMetaConfig();

    const now = new Date();
    const expiresAt = new Date(now.getTime() + OAUTH_STATE_TTL_MS);
    const rawState = generateOAuthState();
    const stateHash = hashOAuthState(rawState);

    await this.dataSource.transaction(async (tx) => {
      await tx.delete(MetaOAuthState, {
        vendorId,
        expiresAt: LessThanOrEqual(now),
      });
      const stateEntity = tx.create(MetaOAuthState, {
        vendorId,
        stateHash,
        expiresAt,
        usedAt: null,
      });
      await tx.save(stateEntity);
    });

    const dialogUrl = new URL(
      `https://www.facebook.com/${config.graphVersion}/dialog/oauth`,
    );
    dialogUrl.searchParams.set('client_id', config.appId);
    dialogUrl.searchParams.set('redirect_uri', config.redirectUri);
    dialogUrl.searchParams.set('state', rawState);
    dialogUrl.searchParams.set('config_id', config.configId);
    dialogUrl.searchParams.set('response_type', 'code');

    return {
      url: dialogUrl.toString(),
      expiresAt: expiresAt.toISOString(),
    };
  }

  async handleCallback(query: {
    code?: string;
    state?: string;
    error?: string;
    error_reason?: string;
  }): Promise<string> {
    this.getFrontendRedirectUrl();

    const rawState = typeof query?.state === 'string' ? query.state.trim() : '';
    if (!rawState) {
      return this.buildFrontendRedirect({
        meta_status: 'error',
        meta_error: 'missing_state',
      });
    }

    const now = new Date();
    const stateHash = hashOAuthState(rawState);
    const vendorId = await this.dataSource.transaction(async (tx) => {
      const existing = await tx.findOne(MetaOAuthState, {
        where: { stateHash },
      });
      if (!existing || existing.usedAt !== null || existing.expiresAt <= now) {
        return null;
      }
      const updateResult = await tx
        .createQueryBuilder()
        .update(MetaOAuthState)
        .set({ usedAt: now })
        .where('id = :id AND used_at IS NULL AND expires_at > :now', {
          id: existing.id,
          now,
        })
        .execute();
      if (updateResult.affected !== 1) {
        return null;
      }
      return existing.vendorId;
    });

    if (!vendorId) {
      return this.buildFrontendRedirect({
        meta_status: 'error',
        meta_error: 'invalid_or_expired_state',
      });
    }

    const vendor = await this.vendorRepository.findOne({
      where: { id: vendorId, is_deleted: false },
      select: { id: true, status: true, is_deleted: true },
    });
    if (!vendor || vendor.status === 'SUSPENDED') {
      return this.buildFrontendRedirect({
        meta_status: 'error',
        meta_error: 'vendor_unavailable',
      });
    }

    if (query?.error) {
      const isUserCancel =
        query.error === 'access_denied' || query.error_reason === 'user_denied';
      if (isUserCancel) {
        return this.buildFrontendRedirect({
          meta_status: 'cancelled',
        });
      }
      return this.buildFrontendRedirect({
        meta_status: 'error',
        meta_error: 'oauth_denied',
      });
    }

    const code = typeof query?.code === 'string' ? query.code.trim() : '';
    if (!code) {
      return this.buildFrontendRedirect({
        meta_status: 'error',
        meta_error: 'missing_code',
      });
    }

    try {
      const config = this.getMetaConfig();

      const shortLived = await this.graphClient.exchangeCodeForShortLivedToken({
        graphVersion: config.graphVersion,
        appId: config.appId,
        appSecret: config.appSecret,
        redirectUri: config.redirectUri,
        code,
      });

      const longLived = await this.graphClient.exchangeForLongLivedToken({
        graphVersion: config.graphVersion,
        appId: config.appId,
        appSecret: config.appSecret,
        shortLivedToken: shortLived.accessToken,
      });

      const permissions = await this.graphClient.getGrantedPermissions({
        graphVersion: config.graphVersion,
        userAccessToken: longLived.accessToken,
      });

      const granted = permissions
        .filter((item) => item.status === 'granted')
        .map((item) => item.permission);
      const grantedSet = new Set(granted);
      const missingPermissions = REQUIRED_META_PERMISSIONS.filter(
        (permission) => !grantedSet.has(permission),
      );

      if (missingPermissions.length > 0) {
        return this.buildFrontendRedirect({
          meta_status: 'error',
          meta_error: 'missing_permissions',
          missing: missingPermissions.join(','),
        });
      }

      const profile = await this.graphClient.getMe({
        graphVersion: config.graphVersion,
        userAccessToken: longLived.accessToken,
      });

      const encryptedUserToken = encryptToken(
        longLived.accessToken,
        config.encryptionKey,
      );
      const connectedAt = new Date();
      const tokenExpiresAt =
        longLived.expiresIn && longLived.expiresIn > 0
          ? new Date(connectedAt.getTime() + longLived.expiresIn * 1000)
          : null;

      await this.dataSource.transaction(async (tx) => {
        const existingConnection = await tx.findOne(MetaConnection, {
          where: { vendorId },
        });
        if (existingConnection) {
          existingConnection.metaUserId = profile?.id ?? null;
          existingConnection.metaUserName = profile?.name ?? null;
          existingConnection.encryptedUserToken = encryptedUserToken;
          existingConnection.tokenExpiresAt = tokenExpiresAt;
          existingConnection.grantedPermissions = [...grantedSet];
          existingConnection.connectedAt = connectedAt;
          await tx.save(existingConnection);
        } else {
          const created = tx.create(MetaConnection, {
            vendorId,
            metaUserId: profile?.id ?? null,
            metaUserName: profile?.name ?? null,
            encryptedUserToken,
            tokenExpiresAt,
            grantedPermissions: [...grantedSet],
            connectedAt,
          });
          await tx.save(created);
        }
      });

      return this.buildFrontendRedirect({
        meta_status: 'connected',
      });
    } catch (error: any) {
      const errorCode =
        error instanceof ServiceUnavailableException
          ? 'meta_not_configured'
          : 'oauth_exchange_failed';
      this.logger.warn(
        `Meta OAuth callback failed for vendor=${vendorId} (${errorCode})`,
      );
      return this.buildFrontendRedirect({
        meta_status: 'error',
        meta_error: errorCode,
      });
    }
  }

  private async getVendorConnectionWithToken(vendorId: number): Promise<{
    connection: MetaConnection;
    userAccessToken: string;
    encryptionKey: string;
    graphVersion: string;
  }> {
    const encryptionKey = this.getEncryptionKey();
    const graphVersion = this.getGraphVersion();
    const connection = await this.connectionRepository.findOne({
      where: { vendorId },
    });
    if (!connection) {
      throw new BadRequestException('Facebook account is not connected');
    }
    let userAccessToken: string;
    try {
      userAccessToken = decryptToken(
        connection.encryptedUserToken,
        encryptionKey,
      );
    } catch {
      throw new UnauthorizedException(
        'Saved Facebook credentials could not be decrypted. Please reconnect your account.',
      );
    }
    return { connection, userAccessToken, encryptionKey, graphVersion };
  }

  private rethrowGraphError(error: unknown): never {
    if (error instanceof MetaGraphApiError) {
      if (error.options.isTokenInvalid) {
        throw new UnauthorizedException(error.message);
      }
      throw new BadGatewayException(error.message);
    }
    throw error;
  }

  async listPages(actor: any): Promise<{ pages: MetaPageSummary[] }> {
    const vendorId = await this.assertVendorOwner(actor);
    const { userAccessToken, graphVersion } =
      await this.getVendorConnectionWithToken(vendorId);

    let accounts;
    try {
      accounts = await this.graphClient.getAccounts({
        graphVersion,
        userAccessToken,
      });
    } catch (error) {
      this.rethrowGraphError(error);
    }

    const pageIds = accounts.map((account) => account.id);
    const [selectedForVendor, claimedByOthers] = await Promise.all([
      this.selectedPageRepository.findOne({
        where: { vendorId },
        select: { id: true, pageId: true },
      }),
      pageIds.length > 0
        ? this.selectedPageRepository.find({
            where: { pageId: In(pageIds), vendorId: Not(vendorId) },
            select: { id: true, pageId: true },
          })
        : Promise.resolve([]),
    ]);

    const otherVendorPageIds = new Set(
      claimedByOthers.map((row) => row.pageId),
    );

    return {
      pages: accounts.map((account) => ({
        id: account.id,
        name: account.name,
        category: account.category,
        tasks: account.tasks,
        canCreateContent: account.tasks.includes(REQUIRED_PAGE_TASK),
        isSelected: selectedForVendor?.pageId === account.id,
        connectedToOtherVendor: otherVendorPageIds.has(account.id),
      })),
    };
  }

  async selectPage(
    actor: any,
    dto: SelectMetaPageDto,
  ): Promise<{
    connected: boolean;
    hasPageSelected: boolean;
    selectedPage: NonNullable<MetaStatusResponse['selectedPage']>;
  }> {
    const vendorId = await this.assertVendorOwner(actor);
    const requestedPageId = (dto?.pageId ?? '').trim();
    if (!requestedPageId) {
      throw new BadRequestException('pageId is required');
    }

    const { connection, userAccessToken, encryptionKey, graphVersion } =
      await this.getVendorConnectionWithToken(vendorId);

    let accounts;
    try {
      accounts = await this.graphClient.getAccounts({
        graphVersion,
        userAccessToken,
      });
    } catch (error) {
      this.rethrowGraphError(error);
    }

    const matched = accounts.find((account) => account.id === requestedPageId);
    if (!matched) {
      throw new NotFoundException(
        'Selected Facebook Page was not found for your connected account',
      );
    }
    if (!matched.tasks.includes(REQUIRED_PAGE_TASK)) {
      throw new ForbiddenException(
        `Selected Facebook Page must grant the ${REQUIRED_PAGE_TASK} task permission`,
      );
    }
    if (!matched.accessToken) {
      throw new BadGatewayException(
        'Meta did not return a Page access token for the selected Page',
      );
    }

    const encryptedPageToken = encryptToken(matched.accessToken, encryptionKey);
    const selectedAt = new Date();

    let saved: MetaSelectedPage;
    try {
      saved = await this.dataSource.transaction(async (tx) => {
        const claimed = await tx.findOne(MetaSelectedPage, {
          where: { pageId: matched.id },
        });
        if (claimed && claimed.vendorId !== vendorId) {
          throw new ConflictException(
            'This Facebook Page is already connected to another vendor',
          );
        }

        const existingForVendor = await tx.findOne(MetaSelectedPage, {
          where: { vendorId },
        });

        if (existingForVendor) {
          existingForVendor.connectionId = connection.id;
          existingForVendor.pageId = matched.id;
          existingForVendor.pageName = matched.name;
          existingForVendor.category = matched.category;
          existingForVendor.tasks = matched.tasks;
          existingForVendor.encryptedPageToken = encryptedPageToken;
          existingForVendor.selectedAt = selectedAt;
          return tx.save(existingForVendor);
        }

        const created = tx.create(MetaSelectedPage, {
          vendorId,
          connectionId: connection.id,
          pageId: matched.id,
          pageName: matched.name,
          category: matched.category,
          tasks: matched.tasks,
          encryptedPageToken,
          selectedAt,
        });
        return tx.save(created);
      });
    } catch (error: any) {
      const driverErrno = error?.errno ?? error?.driverError?.errno;
      const driverCode = error?.code ?? error?.driverError?.code;
      if (driverCode === 'ER_DUP_ENTRY' || driverErrno === 1062) {
        throw new ConflictException(
          'This Facebook Page is already connected to another vendor',
        );
      }
      throw error;
    }

    return {
      connected: true,
      hasPageSelected: true,
      selectedPage: {
        pageId: saved.pageId,
        pageName: saved.pageName,
        category: saved.category,
        tasks: saved.tasks,
        selectedAt: saved.selectedAt.toISOString(),
      },
    };
  }

  async getStatus(actor: any): Promise<MetaStatusResponse> {
    const vendorId = await this.assertVendorOwner(actor);

    const [connection, selectedPage] = await Promise.all([
      this.connectionRepository.findOne({
        where: { vendorId },
        select: {
          id: true,
          vendorId: true,
          metaUserId: true,
          metaUserName: true,
          tokenExpiresAt: true,
          grantedPermissions: true,
          connectedAt: true,
        },
      }),
      this.selectedPageRepository.findOne({
        where: { vendorId },
        select: {
          id: true,
          vendorId: true,
          pageId: true,
          pageName: true,
          category: true,
          tasks: true,
          selectedAt: true,
        },
      }),
    ]);

    if (!connection) {
      return {
        connected: false,
        hasPageSelected: false,
        connectedAt: null,
        tokenExpiresAt: null,
        grantedPermissions: [],
        metaUserId: null,
        metaUserName: null,
        selectedPage: null,
      };
    }

    return {
      connected: true,
      hasPageSelected: Boolean(selectedPage),
      connectedAt: connection.connectedAt.toISOString(),
      tokenExpiresAt: connection.tokenExpiresAt
        ? connection.tokenExpiresAt.toISOString()
        : null,
      grantedPermissions: Array.isArray(connection.grantedPermissions)
        ? connection.grantedPermissions
        : [],
      metaUserId: connection.metaUserId,
      metaUserName: connection.metaUserName,
      selectedPage: selectedPage
        ? {
            pageId: selectedPage.pageId,
            pageName: selectedPage.pageName,
            category: selectedPage.category,
            tasks: Array.isArray(selectedPage.tasks) ? selectedPage.tasks : [],
            selectedAt: selectedPage.selectedAt.toISOString(),
          }
        : null,
    };
  }

  async disconnect(actor: any): Promise<{
    disconnected: boolean;
    connected: boolean;
    hasPageSelected: boolean;
    selectedPage: null;
  }> {
    const vendorId = await this.assertVendorOwner(actor);

    await this.dataSource.transaction(async (tx) => {
      await tx.delete(MetaSelectedPage, { vendorId });
      await tx.delete(MetaConnection, { vendorId });
      await tx.delete(MetaOAuthState, { vendorId });
    });

    return {
      disconnected: true,
      connected: false,
      hasPageSelected: false,
      selectedPage: null,
    };
  }

  private getConfiguredUrl(keys: string[]): URL | null {
    for (const key of keys) {
      const value = this.envValue(key);
      if (!value || value === 'replace_me') continue;
      if (this.isValidHttpUrl(value)) {
        return new URL(value);
      }
      throw new ServiceUnavailableException(
        `${key} must be a valid HTTP or HTTPS URL`,
      );
    }
    return null;
  }

  private getStorefrontBaseUrl(): URL {
    const configured = this.getConfiguredUrl([
      'STOREFRONT_ORIGIN',
      'STOREFRONT_URL',
    ]);
    if (configured) return configured;

    const baseDomain = this.envValue('SHOP_BASE_DOMAIN');
    if (baseDomain && baseDomain !== 'replace_me') {
      if (!DOMAIN_PATTERN.test(baseDomain)) {
        throw new ServiceUnavailableException('SHOP_BASE_DOMAIN is invalid');
      }
      return new URL(`https://${baseDomain}`);
    }

    throw new ServiceUnavailableException(
      'Public storefront URL is not configured (set STOREFRONT_ORIGIN or SHOP_BASE_DOMAIN)',
    );
  }

  private getMediaBaseUrl(): string {
    const configured = this.getConfiguredUrl([
      'API_BASE_URL_MEDIA',
      'API_BASE_URL',
    ]);
    if (!configured) {
      throw new ServiceUnavailableException(
        'Public media base URL is not configured (set API_BASE_URL_MEDIA or API_BASE_URL)',
      );
    }
    return configured.toString().replace(/\/+$/, '');
  }

  private buildFacebookPostUrl(fbPostId: string): string {
    const configured = this.getConfiguredUrl(['META_WEB_BASE_URL']);
    const base = (configured ? configured.toString() : DEFAULT_FACEBOOK_WEB_BASE_URL).replace(
      /\/+$/,
      '',
    );
    return `${base}/${encodeURIComponent(fbPostId)}`;
  }

  private buildStorefrontProductUrl(
    shopSlug: string | null | undefined,
    productSlug: string | null | undefined,
    productId: string,
  ): string {
    const slug = (shopSlug ?? '').trim();
    if (!SHOP_SLUG_PATTERN.test(slug)) {
      throw new BadRequestException(
        'Your shop must have a valid storefront subdomain slug before posting to Facebook',
      );
    }

    const url = this.getStorefrontBaseUrl();
    if (!url.hostname.toLowerCase().startsWith(`${slug.toLowerCase()}.`)) {
      url.hostname = `${slug}.${url.hostname}`;
    }
    const cleanProductSlug = (productSlug ?? '').trim();
    url.pathname = cleanProductSlug
      ? `/products/${encodeURIComponent(cleanProductSlug)}/${encodeURIComponent(productId)}`
      : `/products/${encodeURIComponent(productId)}`;
    url.search = '';
    url.hash = '';
    return url.toString();
  }

  private buildPublicMediaUrl(imageName: string | null | undefined): string | null {
    const raw = (imageName ?? '').trim();
    if (!raw || raw === '/no-image.png') return null;
    if (this.isValidHttpUrl(raw)) {
      return new URL(raw).toString();
    }

    const baseUrl = this.getMediaBaseUrl();
    if (raw.startsWith('/media/')) {
      return `${baseUrl}${raw}`;
    }
    return `${baseUrl}/media/${encodeURIComponent(raw)}?type=brand`;
  }

  private resolveLocalProductPhoto(
    imageName: string | null | undefined,
  ): MetaPhotoFile | null {
    const raw = (imageName ?? '').trim();
    if (!raw || this.isValidHttpUrl(raw) || raw.startsWith('/')) {
      return null;
    }
    const safeName = path.basename(raw);
    if (!safeName || safeName !== raw) {
      return null;
    }
    const filePath = path.join(process.cwd(), 'assets', 'brand', safeName);
    try {
      const stat = fs.statSync(filePath);
      if (!stat.isFile()) return null;
      const ext = path.extname(safeName).toLowerCase();
      const contentType =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.gif'
              ? 'image/gif'
              : 'image/jpeg';
      return {
        buffer: fs.readFileSync(filePath),
        filename: safeName,
        contentType,
      };
    } catch {
      return null;
    }
  }

  private stripHtmlToPlainText(raw: string | null | undefined): string {
    if (!raw || typeof raw !== 'string') return '';
    return raw
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\/\s*(p|div|li|h[1-6]|tr)\s*>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  private truncateText(text: string, maxLength = 1000): string {
    if (!text || text.length <= maxLength) return text;
    const sliced = text.slice(0, maxLength);
    const lastSpace = sliced.lastIndexOf(' ');
    const boundary =
      lastSpace > maxLength * 0.6 ? sliced.slice(0, lastSpace) : sliced;
    return `${boundary.trim()}...`;
  }

  private formatProductPrice(price: number, currency: string): string {
    const safePrice = Number.isFinite(price) ? price : 0;
    const formattedAmount = safePrice.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${currency} ${formattedAmount}`;
  }

  private buildPostCaption(params: {
    title: string;
    formattedPrice: string;
    description: string;
    productUrl: string;
  }): string {
    const lines = [
      params.title,
      `Price: ${params.formattedPrice}`,
      params.description ? this.truncateText(params.description, 1000) : null,
      `Shop now: ${params.productUrl}`,
    ].filter(Boolean);
    return lines.join('\n\n');
  }

  private toProductPostSummary(
    post: MetaProductPost,
  ): MetaProductPostSummary {
    return {
      productId: post.productId,
      shopId: post.shopId,
      pageId: post.pageId,
      pageName: post.pageName,
      fbPostId: post.fbPostId ?? null,
      postUrl: post.postUrl ?? null,
      productUrl: post.productUrl,
      status: post.status,
      errorMessage: post.errorMessage ?? null,
      postedAt: post.postedAt ? post.postedAt.toISOString() : null,
      updatedAt: post.updatedAt
        ? post.updatedAt.toISOString()
        : new Date().toISOString(),
    };
  }

  private async assertOwnedPublishedListing(
    vendorId: number,
    productId: string,
  ): Promise<Product> {
    const cleanId = (productId ?? '').trim();
    if (!cleanId) {
      throw new BadRequestException('productId is required');
    }

    const listing = await this.productRepository.findOne({
      where: { id: cleanId },
      relations: ['shop', 'shop.vendor', 'image'],
    });
    if (
      !listing ||
      listing.is_deleted ||
      !listing.shop ||
      listing.shop.is_deleted
    ) {
      throw new NotFoundException('Store listing not found');
    }
    if (Number(listing.shop.vendor?.id) !== vendorId) {
      throw new ForbiddenException(
        'Only the owning main vendor can publish this listing',
      );
    }
    if (listing.status !== 1) {
      throw new BadRequestException(
        'Only published store listings can be posted to a Facebook Page',
      );
    }

    return listing;
  }

  private composeListingPayload(listing: Product) {
    const title = (listing.name ?? '').trim() || 'Product';
    const currency = (
      listing.price_currency ||
      listing.shop?.display_currency ||
      'LKR'
    )
      .trim()
      .toUpperCase();
    const price = Number(listing.unit_price) || 0;
    const formattedPrice = this.formatProductPrice(price, currency);

    const rawDescription =
      this.stripHtmlToPlainText(listing.short_description) ||
      this.stripHtmlToPlainText(listing.description);
    const description = this.truncateText(rawDescription, 1000);

    const subImageNames = Array.isArray(listing.image)
      ? [...listing.image]
          .sort((a, b) => Number(a.id) - Number(b.id))
          .map((item) => item.name)
          .filter(Boolean)
      : [];
    const primaryImageName =
      (listing.thumbnail ?? '').trim() || subImageNames[0] || '';
    const photoUrl = this.buildPublicMediaUrl(primaryImageName);

    const productUrl = this.buildStorefrontProductUrl(
      listing.shop?.slug,
      listing.slug,
      listing.id,
    );

    const message = this.buildPostCaption({
      title,
      formattedPrice,
      description,
      productUrl,
    });

    return {
      title,
      price,
      currency,
      formattedPrice,
      description,
      primaryImageName,
      photoUrl,
      productUrl,
      message,
    };
  }

  async listProductPosts(
    actor: any,
  ): Promise<{ posts: MetaProductPostSummary[] }> {
    const vendorId = await this.assertVendorOwner(actor);
    const rows = await this.productPostRepository.find({
      where: { vendorId },
      order: { updatedAt: 'DESC', id: 'DESC' },
    });
    return {
      posts: rows.map((row) => this.toProductPostSummary(row)),
    };
  }

  async getProductPostPreview(
    actor: any,
    productId: string,
  ): Promise<MetaProductPostPreviewResponse> {
    const vendorId = await this.assertVendorOwner(actor);
    const listing = await this.assertOwnedPublishedListing(vendorId, productId);
    const composed = this.composeListingPayload(listing);

    const [selectedPage, existingPost] = await Promise.all([
      this.selectedPageRepository.findOne({
        where: { vendorId },
        select: { id: true, pageId: true, pageName: true },
      }),
      this.productPostRepository.findOne({
        where: { vendorId, productId: listing.id },
      }),
    ]);

    return {
      productId: listing.id,
      shopId: listing.shop.id,
      shopName: listing.shop.name,
      shopSlug: listing.shop.slug,
      hasPageSelected: Boolean(selectedPage),
      pageId: selectedPage?.pageId ?? null,
      pageName: selectedPage?.pageName ?? null,
      title: composed.title,
      price: composed.price,
      currency: composed.currency,
      formattedPrice: composed.formattedPrice,
      description: composed.description,
      photoUrl: composed.photoUrl,
      productUrl: composed.productUrl,
      message: composed.message,
      existingPost: existingPost
        ? this.toProductPostSummary(existingPost)
        : null,
    };
  }

  async publishProductPost(
    actor: any,
    dto: PublishMetaPostDto,
  ): Promise<MetaProductPostSummary> {
    const vendorId = await this.assertVendorOwner(actor);
    const listing = await this.assertOwnedPublishedListing(
      vendorId,
      dto?.productId,
    );

    const encryptionKey = this.getEncryptionKey();
    const graphVersion = this.getGraphVersion();

    const selectedPage = await this.selectedPageRepository.findOne({
      where: { vendorId },
    });
    if (!selectedPage) {
      throw new BadRequestException(
        'Please connect and select a Facebook Page in Settings > Facebook before posting',
      );
    }
    if (
      !Array.isArray(selectedPage.tasks) ||
      !selectedPage.tasks.includes(REQUIRED_PAGE_TASK)
    ) {
      throw new ForbiddenException(
        `Selected Facebook Page must grant the ${REQUIRED_PAGE_TASK} task permission`,
      );
    }

    let pageAccessToken: string;
    try {
      pageAccessToken = decryptToken(
        selectedPage.encryptedPageToken,
        encryptionKey,
      );
    } catch {
      throw new UnauthorizedException(
        'Saved Facebook Page credentials could not be decrypted. Please reconnect your account.',
      );
    }

    const composed = this.composeListingPayload(listing);
    const localPhoto = this.resolveLocalProductPhoto(composed.primaryImageName);

    const pendingRow = await this.dataSource.transaction(async (tx) => {
      const existing = await tx.findOne(MetaProductPost, {
        where: { vendorId, productId: listing.id },
        lock: { mode: 'pessimistic_write' },
      });

      if (existing?.status === 'POSTED') {
        throw new ConflictException(
          'This product has already been posted to your Facebook Page',
        );
      }

      if (existing?.status === 'PENDING') {
        const ageMs = Date.now() - (existing.updatedAt?.getTime() ?? 0);
        if (ageMs < PENDING_POST_LOCK_TTL_MS) {
          throw new ConflictException(
            'A Facebook post for this product is already in progress',
          );
        }
      }

      const target =
        existing ??
        tx.create(MetaProductPost, {
          vendorId,
          productId: listing.id,
        });

      target.shopId = listing.shop.id;
      target.pageId = selectedPage.pageId;
      target.pageName = selectedPage.pageName;
      target.productUrl = composed.productUrl;
      target.status = 'PENDING';
      target.errorMessage = null;
      target.fbPostId = null;
      target.postUrl = null;
      target.postedAt = null;
      target.updatedAt = new Date();

      return tx.save(target);
    });

    try {
      const publishResult =
        localPhoto || composed.photoUrl
          ? await this.graphClient.publishPagePhoto({
              graphVersion,
              pageId: selectedPage.pageId,
              pageAccessToken,
              caption: composed.message,
              photoUrl: composed.photoUrl,
              photoFile: localPhoto,
            })
          : await this.graphClient.publishPageFeed({
              graphVersion,
              pageId: selectedPage.pageId,
              pageAccessToken,
              message: composed.message,
              link: composed.productUrl,
            });

      pendingRow.status = 'POSTED';
      pendingRow.fbPostId = publishResult.postId;
      pendingRow.postUrl = this.buildFacebookPostUrl(publishResult.postId);
      pendingRow.errorMessage = null;
      pendingRow.postedAt = new Date();
      pendingRow.updatedAt = new Date();

      const saved = await this.productPostRepository.save(pendingRow);
      return this.toProductPostSummary(saved);
    } catch (error: any) {
      const safeMessage =
        error instanceof MetaGraphApiError
          ? error.message
          : error?.message || 'Failed to publish product to Facebook Page';

      pendingRow.status = 'FAILED';
      pendingRow.errorMessage = safeMessage;
      pendingRow.fbPostId = null;
      pendingRow.postUrl = null;
      pendingRow.postedAt = null;
      pendingRow.updatedAt = new Date();
      await this.productPostRepository.save(pendingRow);

      if (error instanceof MetaGraphApiError) {
        this.rethrowGraphError(error);
      }
      throw new BadGatewayException(safeMessage);
    }
  }
}
