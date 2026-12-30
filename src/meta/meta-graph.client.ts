import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';

export interface MetaTokenResult {
  accessToken: string;
  tokenType: string | null;
  expiresIn: number | null;
}

export interface MetaPermissionItem {
  permission: string;
  status: string;
}

export interface MetaUserProfile {
  id: string;
  name: string | null;
}

export interface MetaPageAccount {
  id: string;
  name: string;
  category: string | null;
  tasks: string[];
  accessToken: string | null;
}

export interface MetaPagePublishResult {
  id: string;
  postId: string;
}

export interface MetaPhotoFile {
  buffer: Buffer;
  filename: string;
  contentType: string;
}

export class MetaGraphApiError extends Error {
  constructor(
    message: string,
    readonly options: {
      httpStatus?: number;
      code?: number;
      subcode?: number;
      type?: string;
      isTokenInvalid: boolean;
    },
  ) {
    super(message);
    this.name = 'MetaGraphApiError';
  }
}

const MAX_ACCOUNT_PAGES = 10;
const GRAPH_HOST = 'graph.facebook.com';

@Injectable()
export class MetaGraphClient {
  private readonly logger = new Logger(MetaGraphClient.name);
  private readonly http: AxiosInstance;

  constructor() {
    this.http = axios.create({
      timeout: 10000,
      maxRedirects: 0,
    });
  }

  private graphBaseUrl(graphVersion: string): string {
    return `https://${GRAPH_HOST}/${graphVersion}`;
  }

  private toGraphError(
    error: unknown,
    fallbackMessage: string,
  ): MetaGraphApiError {
    if (error instanceof MetaGraphApiError) return error;
    const response = axios.isAxiosError(error) ? error.response : undefined;
    const metaError = response?.data?.error;
    const code =
      typeof metaError?.code === 'number' ? metaError.code : undefined;
    const subcode =
      typeof metaError?.error_subcode === 'number'
        ? metaError.error_subcode
        : undefined;
    const type =
      typeof metaError?.type === 'string' ? metaError.type : undefined;
    const isTokenInvalid = code === 190 || response?.status === 401;

    this.logger.warn(
      `Meta Graph API request failed (http=${response?.status ?? 'network'}, code=${code ?? 'none'}, subcode=${subcode ?? 'none'})`,
    );

    const safeMessage = isTokenInvalid
      ? 'Facebook authorization expired or was revoked. Please reconnect your account.'
      : typeof metaError?.message === 'string' && metaError.message.trim()
        ? metaError.message.trim()
        : fallbackMessage;

    return new MetaGraphApiError(safeMessage, {
      httpStatus: response?.status,
      code,
      subcode,
      type,
      isTokenInvalid,
    });
  }

  async exchangeCodeForShortLivedToken(params: {
    graphVersion: string;
    appId: string;
    appSecret: string;
    redirectUri: string;
    code: string;
  }): Promise<MetaTokenResult> {
    try {
      const response = await this.http.get(
        `${this.graphBaseUrl(params.graphVersion)}/oauth/access_token`,
        {
          params: {
            client_id: params.appId,
            client_secret: params.appSecret,
            redirect_uri: params.redirectUri,
            code: params.code,
          },
        },
      );
      const accessToken = response.data?.access_token;
      if (typeof accessToken !== 'string' || !accessToken.trim()) {
        throw new MetaGraphApiError(
          'Meta did not return an access token for the authorization code',
          { isTokenInvalid: false },
        );
      }
      return {
        accessToken: accessToken.trim(),
        tokenType:
          typeof response.data?.token_type === 'string'
            ? response.data.token_type
            : null,
        expiresIn:
          typeof response.data?.expires_in === 'number' &&
          Number.isFinite(response.data.expires_in)
            ? response.data.expires_in
            : null,
      };
    } catch (error) {
      throw this.toGraphError(error, 'Failed to exchange authorization code');
    }
  }

  async exchangeForLongLivedToken(params: {
    graphVersion: string;
    appId: string;
    appSecret: string;
    shortLivedToken: string;
  }): Promise<MetaTokenResult> {
    try {
      const response = await this.http.get(
        `${this.graphBaseUrl(params.graphVersion)}/oauth/access_token`,
        {
          params: {
            grant_type: 'fb_exchange_token',
            client_id: params.appId,
            client_secret: params.appSecret,
            fb_exchange_token: params.shortLivedToken,
          },
        },
      );
      const accessToken = response.data?.access_token;
      if (typeof accessToken !== 'string' || !accessToken.trim()) {
        throw new MetaGraphApiError(
          'Meta did not return a long-lived user token',
          { isTokenInvalid: false },
        );
      }
      return {
        accessToken: accessToken.trim(),
        tokenType:
          typeof response.data?.token_type === 'string'
            ? response.data.token_type
            : null,
        expiresIn:
          typeof response.data?.expires_in === 'number' &&
          Number.isFinite(response.data.expires_in)
            ? response.data.expires_in
            : null,
      };
    } catch (error) {
      throw this.toGraphError(
        error,
        'Failed to exchange for long-lived Meta token',
      );
    }
  }

  async getGrantedPermissions(params: {
    graphVersion: string;
    userAccessToken: string;
  }): Promise<MetaPermissionItem[]> {
    try {
      const response = await this.http.get(
        `${this.graphBaseUrl(params.graphVersion)}/me/permissions`,
        {
          headers: {
            Authorization: `Bearer ${params.userAccessToken}`,
          },
        },
      );
      const rows = Array.isArray(response.data?.data) ? response.data.data : [];
      return rows
        .filter(
          (row: any) =>
            typeof row?.permission === 'string' &&
            typeof row?.status === 'string',
        )
        .map((row: any) => ({
          permission: row.permission,
          status: row.status,
        }));
    } catch (error) {
      throw this.toGraphError(error, 'Failed to verify Meta permissions');
    }
  }

  async getMe(params: {
    graphVersion: string;
    userAccessToken: string;
  }): Promise<MetaUserProfile | null> {
    try {
      const response = await this.http.get(
        `${this.graphBaseUrl(params.graphVersion)}/me`,
        {
          params: { fields: 'id,name' },
          headers: {
            Authorization: `Bearer ${params.userAccessToken}`,
          },
        },
      );
      if (typeof response.data?.id !== 'string' || !response.data.id.trim()) {
        return null;
      }
      return {
        id: response.data.id.trim(),
        name:
          typeof response.data?.name === 'string'
            ? response.data.name.trim() || null
            : null,
      };
    } catch (error) {
      const graphError = this.toGraphError(
        error,
        'Failed to load Meta user profile',
      );
      if (graphError.options.isTokenInvalid) {
        throw graphError;
      }
      return null;
    }
  }

  async getAccounts(params: {
    graphVersion: string;
    userAccessToken: string;
  }): Promise<MetaPageAccount[]> {
    try {
      const accounts: MetaPageAccount[] = [];
      let nextUrl: string | null =
        `${this.graphBaseUrl(params.graphVersion)}/me/accounts`;
      let pageCount = 0;

      while (nextUrl && pageCount < MAX_ACCOUNT_PAGES) {
        const isInitialPage = pageCount === 0;
        if (!isInitialPage) {
          const parsed = new URL(nextUrl);
          if (parsed.protocol !== 'https:' || parsed.hostname !== GRAPH_HOST) {
            break;
          }
        }
        const response = await this.http.get(nextUrl, {
          headers: {
            Authorization: `Bearer ${params.userAccessToken}`,
          },
          ...(isInitialPage
            ? {
                params: {
                  fields: 'id,name,category,tasks,access_token',
                  limit: 100,
                },
              }
            : {}),
        });
        const rows = Array.isArray(response.data?.data)
          ? response.data.data
          : [];
        for (const row of rows) {
          if (typeof row?.id !== 'string' || !row.id.trim()) continue;
          accounts.push({
            id: row.id.trim(),
            name: typeof row?.name === 'string' ? row.name.trim() : '',
            category:
              typeof row?.category === 'string' && row.category.trim()
                ? row.category.trim()
                : null,
            tasks: Array.isArray(row?.tasks)
              ? row.tasks.filter((task: unknown) => typeof task === 'string')
              : [],
            accessToken:
              typeof row?.access_token === 'string' && row.access_token.trim()
                ? row.access_token.trim()
                : null,
          });
        }
        nextUrl =
          typeof response.data?.paging?.next === 'string'
            ? response.data.paging.next
            : null;
        pageCount += 1;
      }

      return accounts;
    } catch (error) {
      throw this.toGraphError(
        error,
        'Failed to fetch Facebook Pages from Meta',
      );
    }
  }

  async publishPagePhoto(params: {
    graphVersion: string;
    pageId: string;
    pageAccessToken: string;
    caption: string;
    photoUrl?: string | null;
    photoFile?: MetaPhotoFile | null;
  }): Promise<MetaPagePublishResult> {
    try {
      const endpoint = `${this.graphBaseUrl(params.graphVersion)}/${encodeURIComponent(params.pageId)}/photos`;
      let response;

      if (params.photoFile) {
        const formData = new FormData();
        formData.append('caption', params.caption);
        formData.append(
          'source',
          new Blob([new Uint8Array(params.photoFile.buffer)], {
            type: params.photoFile.contentType,
          }),
          params.photoFile.filename,
        );
        response = await this.http.post(endpoint, formData, {
          headers: {
            Authorization: `Bearer ${params.pageAccessToken}`,
          },
        });
      } else if (params.photoUrl) {
        const body = new URLSearchParams({
          url: params.photoUrl,
          caption: params.caption,
        });
        response = await this.http.post(endpoint, body.toString(), {
          headers: {
            Authorization: `Bearer ${params.pageAccessToken}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        });
      } else {
        throw new MetaGraphApiError('Product photo is required for photo post', {
          isTokenInvalid: false,
        });
      }

      const rawPostId = response.data?.post_id ?? response.data?.id;
      const postId = typeof rawPostId === 'string' ? rawPostId.trim() : '';
      const rawId = response.data?.id;
      const id = typeof rawId === 'string' && rawId.trim() ? rawId.trim() : postId;

      if (!postId) {
        throw new MetaGraphApiError(
          'Meta did not return a Facebook post ID for the photo post',
          { isTokenInvalid: false },
        );
      }

      return { id, postId };
    } catch (error) {
      throw this.toGraphError(
        error,
        'Failed to publish product photo to Facebook Page',
      );
    }
  }

  async publishPageFeed(params: {
    graphVersion: string;
    pageId: string;
    pageAccessToken: string;
    message: string;
    link?: string | null;
  }): Promise<MetaPagePublishResult> {
    try {
      const endpoint = `${this.graphBaseUrl(params.graphVersion)}/${encodeURIComponent(params.pageId)}/feed`;
      const body = new URLSearchParams({
        message: params.message,
      });
      if (params.link) {
        body.set('link', params.link);
      }

      const response = await this.http.post(endpoint, body.toString(), {
        headers: {
          Authorization: `Bearer ${params.pageAccessToken}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      const rawId = response.data?.id;
      const postId = typeof rawId === 'string' ? rawId.trim() : '';
      if (!postId) {
        throw new MetaGraphApiError(
          'Meta did not return a Facebook post ID',
          { isTokenInvalid: false },
        );
      }

      return { id: postId, postId };
    } catch (error) {
      throw this.toGraphError(
        error,
        'Failed to publish product to Facebook Page',
      );
    }
  }
}
