import { AuthService } from './auth.service';
import * as gas from '../common/helpers/gas.helper';

describe('vendor login and refresh', () => {
  afterEach(() => jest.restoreAllMocks());

  it('places each cutoff in the issued session and refreshes that session without recording a login', async () => {
    const monday = '2026-11-23T09:00:00.000000Z';
    const tuesday = '2026-11-24T09:00:00.000000Z';
    const cutoffs = [monday, tuesday];
    const withLoginCutoff = jest.fn((_id, issue) => issue(cutoffs.shift()));
    const service = new AuthService(
      null,
      { withLoginCutoff, isMainVendor: async () => false } as any,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    );
    const issue = jest
      .spyOn(gas, 'getToken')
      .mockImplementation(async (req) => {
        const cutoff = req.body.user.previousLoginAt;
        return {
          data: { token: 'access-' + cutoff, refreshToken: 'renew-' + cutoff },
        };
      });
    const renew = jest.spyOn(gas, 'refreshTokenGAS').mockResolvedValue({
      data: { token: 'renewed-access', refreshToken: 'rotated-refresh' },
    });
    const account = { id: 2, roleType: 'vendor' };
    const first = await service.interactiveVendorLogin(account, {
      headers: {},
    });
    const second = await service.interactiveVendorLogin(account, {
      headers: {},
    });
    expect(first.previousLoginAt).toBe(monday);
    expect(second.previousLoginAt).toBe(tuesday);
    expect(await service.refreshAccessToken(first.refresh_token, {})).toEqual({
      access_token: 'renewed-access',
      refresh_token: 'gas.rotated-refresh',
    });
    expect(renew).toHaveBeenCalledWith('renew-' + monday);
    expect(withLoginCutoff).toHaveBeenCalledTimes(2);
    expect(issue).toHaveBeenCalledTimes(2);
  });
});
