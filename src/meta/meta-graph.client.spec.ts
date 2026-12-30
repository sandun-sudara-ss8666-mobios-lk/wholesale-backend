import axios from 'axios';
import { MetaGraphApiError, MetaGraphClient } from './meta-graph.client';

describe('MetaGraphClient', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function createClientWithMockHttp() {
    const mockGet = jest.fn();
    const mockPost = jest.fn();
    jest
      .spyOn(axios, 'create')
      .mockReturnValue({ get: mockGet, post: mockPost } as any);
    const client = new MetaGraphClient();
    return { client, mockGet, mockPost };
  }

  it('exchanges code, swaps for long-lived token, checks permissions, and paginates /me/accounts', async () => {
    const { client, mockGet } = createClientWithMockHttp();

    mockGet
      .mockResolvedValueOnce({
        data: {
          access_token: 'short-tok',
          token_type: 'bearer',
          expires_in: 3600,
        },
      })
      .mockResolvedValueOnce({
        data: {
          access_token: 'long-tok',
          token_type: 'bearer',
          expires_in: 5184000,
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [
            { permission: 'pages_show_list', status: 'granted' },
            { permission: 'pages_read_engagement', status: 'granted' },
            { permission: 'pages_manage_posts', status: 'granted' },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [
            {
              id: 'p1',
              name: 'Page One',
              category: 'Retail',
              tasks: ['CREATE_CONTENT'],
              access_token: 'page-tok-1',
            },
          ],
          paging: {
            next: 'https://graph.facebook.com/v21.0/me/accounts?after=cursor1',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [
            {
              id: 'p2',
              name: 'Page Two',
              category: null,
              tasks: ['ANALYZE'],
              access_token: 'page-tok-2',
            },
          ],
        },
      });

    const shortRes = await client.exchangeCodeForShortLivedToken({
      graphVersion: 'v21.0',
      appId: 'app-1',
      appSecret: 'secret-1',
      redirectUri: 'http://localhost:9001/v1/meta/callback',
      code: 'code-1',
    });
    expect(shortRes.accessToken).toBe('short-tok');

    const longRes = await client.exchangeForLongLivedToken({
      graphVersion: 'v21.0',
      appId: 'app-1',
      appSecret: 'secret-1',
      shortLivedToken: shortRes.accessToken,
    });
    expect(longRes.accessToken).toBe('long-tok');

    const perms = await client.getGrantedPermissions({
      graphVersion: 'v21.0',
      userAccessToken: longRes.accessToken,
    });
    expect(perms).toHaveLength(3);

    const accounts = await client.getAccounts({
      graphVersion: 'v21.0',
      userAccessToken: longRes.accessToken,
    });
    expect(accounts).toHaveLength(2);
    expect(accounts.map((a) => a.id)).toEqual(['p1', 'p2']);
  });

  it('flags Graph API code 190 as invalid token without leaking secrets', async () => {
    const { client, mockGet } = createClientWithMockHttp();
    const axiosErr: any = new Error('Request failed');
    axiosErr.isAxiosError = true;
    axiosErr.config = { params: { client_secret: 'super-secret-value' } };
    axiosErr.response = {
      status: 400,
      data: {
        error: {
          message: 'Error validating access token',
          type: 'OAuthException',
          code: 190,
        },
      },
    };
    mockGet.mockRejectedValueOnce(axiosErr);

    let caught: any;
    try {
      await client.getAccounts({
        graphVersion: 'v21.0',
        userAccessToken: 'expired-user-token',
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MetaGraphApiError);
    expect(caught.options.isTokenInvalid).toBe(true);
    expect(caught.message).not.toContain('super-secret-value');
    expect(caught.message).not.toContain('expired-user-token');
  });

  it('publishes Page photos (via URL or multipart buffer) and Page feed updates using Bearer auth', async () => {
    const { client, mockPost } = createClientWithMockHttp();

    mockPost.mockResolvedValueOnce({
      data: { id: 'photo-1', post_id: 'page1_9988' },
    });
    const urlResult = await client.publishPagePhoto({
      graphVersion: 'v21.0',
      pageId: 'page1',
      pageAccessToken: 'page-secret-token',
      caption: 'Buy Ceylon Tea',
      photoUrl: 'https://media.example.test/v1/media/tea.jpg?type=brand',
    });
    expect(urlResult).toEqual({ id: 'photo-1', postId: 'page1_9988' });
    expect(mockPost).toHaveBeenCalledWith(
      'https://graph.facebook.com/v21.0/page1/photos',
      expect.stringContaining('url=https%3A%2F%2Fmedia.example.test'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer page-secret-token',
        }),
      }),
    );

    mockPost.mockResolvedValueOnce({
      data: { id: 'photo-2', post_id: 'page1_7766' },
    });
    const fileResult = await client.publishPagePhoto({
      graphVersion: 'v21.0',
      pageId: 'page1',
      pageAccessToken: 'page-secret-token',
      caption: 'Local image caption',
      photoFile: {
        buffer: Buffer.from('fake-image'),
        filename: 'tea.jpg',
        contentType: 'image/jpeg',
      },
    });
    expect(fileResult).toEqual({ id: 'photo-2', postId: 'page1_7766' });
    expect(mockPost.mock.calls[1][1]).toBeInstanceOf(FormData);

    mockPost.mockResolvedValueOnce({
      data: { id: 'page1_5544' },
    });
    const feedResult = await client.publishPageFeed({
      graphVersion: 'v21.0',
      pageId: 'page1',
      pageAccessToken: 'page-secret-token',
      message: 'Text post',
      link: 'https://kavya.store.example.test/products/tea/p1',
    });
    expect(feedResult).toEqual({ id: 'page1_5544', postId: 'page1_5544' });
  });
});
