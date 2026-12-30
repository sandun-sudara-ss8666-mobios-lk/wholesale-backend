import {
  BadRequestException,
  RequestMethod,
  ValidationPipe,
} from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { UnifiedRolesGuard } from '../auth/guards/unified-roles.guard';
import { PublishMetaPostDto } from './dto/publish-meta-post.dto';
import { SelectMetaPageDto } from './dto/select-meta-page.dto';
import { MetaController } from './meta.controller';

describe('MetaController (/v1/meta/*)', () => {
  const vendor = { id: 7, role: 'vendor', roleType: 'vendor' };

  function makeController() {
    const metaService = {
      createConnectUrl: jest.fn(),
      handleCallback: jest.fn(),
      listPages: jest.fn(),
      selectPage: jest.fn(),
      getStatus: jest.fn(),
      disconnect: jest.fn(),
      listProductPosts: jest.fn(),
      getProductPostPreview: jest.fn(),
      publishProductPost: jest.fn(),
    };
    const controller = new MetaController(metaService as any);
    return { controller, metaService };
  }

  it('configures controller prefix, UnifiedRolesGuard, @Roles("vendor"), and @Public() callback', () => {
    expect(Reflect.getMetadata(PATH_METADATA, MetaController)).toBe('meta');
    expect(Reflect.getMetadata(GUARDS_METADATA, MetaController)).toEqual([
      UnifiedRolesGuard,
    ]);

    const guardedRoutes = [
      { method: 'connect', path: 'connect', verb: RequestMethod.GET },
      { method: 'listPages', path: 'pages', verb: RequestMethod.GET },
      { method: 'selectPage', path: 'pages/select', verb: RequestMethod.POST },
      { method: 'status', path: 'status', verb: RequestMethod.GET },
      { method: 'disconnect', path: 'disconnect', verb: RequestMethod.POST },
      { method: 'listPosts', path: 'posts', verb: RequestMethod.GET },
      {
        method: 'previewPost',
        path: 'posts/preview/:productId',
        verb: RequestMethod.GET,
      },
      { method: 'publishPost', path: 'posts', verb: RequestMethod.POST },
    ];

    for (const route of guardedRoutes) {
      const handler = (MetaController.prototype as any)[route.method];
      expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(route.path);
      expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(route.verb);
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(['vendor']);
      expect(Reflect.getMetadata('isPublic', handler)).toBeUndefined();
    }

    const callbackHandler = MetaController.prototype.callback;
    expect(Reflect.getMetadata(PATH_METADATA, callbackHandler)).toBe(
      'callback',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, callbackHandler)).toBe(
      RequestMethod.GET,
    );
    expect(Reflect.getMetadata('isPublic', callbackHandler)).toBe(true);
  });

  it('delegates connect, pages, selectPage, status, and disconnect to MetaService', async () => {
    const { controller, metaService } = makeController();

    metaService.createConnectUrl.mockResolvedValue({
      url: 'https://www.facebook.com/v21.0/dialog/oauth?state=abc',
      expiresAt: '2026-12-29T12:00:00.000Z',
    });
    expect(await controller.connect(vendor)).toEqual({
      url: 'https://www.facebook.com/v21.0/dialog/oauth?state=abc',
      expiresAt: '2026-12-29T12:00:00.000Z',
    });

    metaService.listPages.mockResolvedValue({ pages: [] });
    expect(await controller.listPages(vendor)).toEqual({ pages: [] });

    metaService.selectPage.mockResolvedValue({
      connected: true,
      hasPageSelected: true,
      selectedPage: {
        pageId: 'page-1',
        pageName: 'Shop Page',
        category: 'Retail',
        tasks: ['CREATE_CONTENT'],
        selectedAt: '2026-12-29T12:00:00.000Z',
      },
    });
    const selectRes = await controller.selectPage(vendor, { pageId: 'page-1' });
    expect(selectRes.selectedPage.pageId).toBe('page-1');

    metaService.getStatus.mockResolvedValue({ connected: true });
    expect(await controller.status(vendor)).toEqual({ connected: true });

    metaService.disconnect.mockResolvedValue({ disconnected: true });
    expect(await controller.disconnect(vendor)).toEqual({ disconnected: true });

    metaService.listProductPosts.mockResolvedValue({ posts: [] });
    expect(await controller.listPosts(vendor)).toEqual({ posts: [] });

    metaService.getProductPostPreview.mockResolvedValue({ productId: 'prod-1' });
    expect(await controller.previewPost(vendor, 'prod-1')).toEqual({
      productId: 'prod-1',
    });

    metaService.publishProductPost.mockResolvedValue({
      productId: 'prod-1',
      status: 'POSTED',
      fbPostId: 'page_123',
    });
    expect(
      await controller.publishPost(vendor, { productId: 'prod-1' }),
    ).toEqual({
      productId: 'prod-1',
      status: 'POSTED',
      fbPostId: 'page_123',
    });
  });

  it('redirects callback responses to the frontend URL returned by MetaService', async () => {
    const { controller, metaService } = makeController();
    metaService.handleCallback.mockResolvedValue(
      'http://localhost:5173/vendor/settings/facebook?meta_status=connected',
    );
    const res = { redirect: jest.fn().mockReturnValue('redirected') } as any;

    const result = await controller.callback(
      'code-1',
      'state-1',
      undefined,
      undefined,
      res,
    );

    expect(result).toBe('redirected');
    expect(metaService.handleCallback).toHaveBeenCalledWith({
      code: 'code-1',
      state: 'state-1',
      error: undefined,
      error_reason: undefined,
    });
    expect(res.redirect).toHaveBeenCalledWith(
      'http://localhost:5173/vendor/settings/facebook?meta_status=connected',
    );
  });

  it('validates SelectMetaPageDto and PublishMetaPostDto payloads via ValidationPipe', async () => {
    const pipe = new ValidationPipe({ transform: true });
    await expect(
      pipe.transform({}, { type: 'body', metatype: SelectMetaPageDto }),
    ).rejects.toThrow(BadRequestException);

    const parsed = await pipe.transform(
      { pageId: '123456789' },
      { type: 'body', metatype: SelectMetaPageDto },
    );
    expect(parsed).toBeInstanceOf(SelectMetaPageDto);
    expect(parsed.pageId).toBe('123456789');

    await expect(
      pipe.transform({}, { type: 'body', metatype: PublishMetaPostDto }),
    ).rejects.toThrow(BadRequestException);

    const parsedPost = await pipe.transform(
      { productId: 'prod-uuid-1' },
      { type: 'body', metatype: PublishMetaPostDto },
    );
    expect(parsedPost).toBeInstanceOf(PublishMetaPostDto);
    expect(parsedPost.productId).toBe('prod-uuid-1');
  });
});
