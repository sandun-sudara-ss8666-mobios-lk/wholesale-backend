import { EmailConfigService } from './email-config.service';

describe('EmailConfigService mail options', () => {
  it('uses SSL and the configured sender name for port 465', async () => {
    const service = new EmailConfigService(
      {
        findOne: jest.fn().mockResolvedValue({
          smtp_host: 'sasa.mail.bizbuddy.lk',
          smtp_port: 465,
          secure: false,
          email: 'register@bizbuddy.lk',
          password: 'test-secret',
          from_name: 'BizBuddy',
        }),
      } as any,
      { getFallbackMailOptions: jest.fn() } as any,
    );

    const options = await service.getDefaultMailOptions();

    expect((options.transport as any).secure).toBe(true);
    expect((options.defaults as any)?.from).toBe('"BizBuddy" <register@bizbuddy.lk>');
    expect((options.options as any)?.partials?.dir).toContain('/mail/templates/partials');
    expect((options.template as any)?.options?.strict).toBe(true);
  });

  it('never returns the SMTP password in the configuration list', async () => {
    const service = new EmailConfigService(
      {
        find: jest.fn().mockResolvedValue([
          {
            id: 1,
            email: 'register@bizbuddy.lk',
            smtp_host: 'sasa.mail.bizbuddy.lk',
            smtp_port: 465,
            type: 'DEFAULT',
            password: 'private-secret',
            from_name: 'BizBuddy',
            secure: true,
          },
        ]),
      } as any,
      {} as any,
    );

    const configs = await service.getAllEmailConfigs();

    expect(configs[0]).not.toHaveProperty('password');
    expect(configs[0].has_password).toBe(true);
  });

  it('falls back to DEFAULT when a requested type has no configuration', async () => {
    const defaultConfig = { id: 1, type: 'DEFAULT' };
    const repository = {
      findOne: jest.fn().mockImplementation(({ where }) =>
        where.type === 'DEFAULT' ? defaultConfig : null,
      ),
    };
    const service = new EmailConfigService(repository as any, {} as any);

    await expect(service.getConfigForType('OTP' as any)).resolves.toBe(
      defaultConfig,
    );
  });

  it('uses the requested type before falling back to DEFAULT', async () => {
    const otpConfig = { id: 2, type: 'OTP' };
    const repository = {
      findOne: jest.fn().mockResolvedValue(otpConfig),
    };
    const service = new EmailConfigService(repository as any, {} as any);

    await expect(service.getConfigForType('OTP' as any)).resolves.toBe(otpConfig);
    expect(repository.findOne).toHaveBeenCalledTimes(1);
  });
});
