import axios from 'axios';
import { SmsService } from './sms.service';

jest.mock('axios');

const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('SmsService', () => {
  const previousEnv = { ...process.env };
  let service: SmsService;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SMS_ENABLED = 'true';
    process.env.SMS_URL = 'https://sms.example/send';
    process.env.SMS_USERNAME = 'user';
    process.env.SMS_PASSWORD = 'secret';
    process.env.SMS_SRC = 'BizBuddy';
    process.env.SMS_TIMEOUT_MS = '8000';
    service = new SmsService();
  });

  afterAll(() => {
    process.env = previousEnv;
  });

  it('sends the new product notification using the configured gateway parameters', async () => {
    mockedAxios.get.mockResolvedValue({ status: 200, data: 'accepted' } as any);

    const result = await service.sendNewProductsSms('0771234567', [
      { title: 'Tea' },
      { title: 'Coffee' },
    ]);

    expect(mockedAxios.get).toHaveBeenCalledWith(
      'https://sms.example/send',
      expect.objectContaining({
        timeout: 8000,
        maxRedirects: 0,
        params: {
          username: 'user',
          password: 'secret',
          src: 'BizBuddy',
          dst: '0771234567',
          msg: expect.stringContaining('Tea, Coffee'),
        },
      }),
    );
    expect(result).toEqual({ sent: true, providerResponse: 'accepted' });
  });

  it('does not call the provider when SMS is disabled', async () => {
    process.env.SMS_ENABLED = 'false';

    await expect(
      service.sendNewProductsSms('0771234567', [{ title: 'Tea' }]),
    ).resolves.toEqual({ sent: false, reason: 'SMS_DISABLED' });
    expect(mockedAxios.get).not.toHaveBeenCalled();
  });

  it('returns a failure result without throwing when the gateway fails', async () => {
    mockedAxios.get.mockRejectedValue(new Error('gateway unavailable'));

    await expect(
      service.sendNewProductsSms('0771234567', [{ title: 'Tea' }]),
    ).resolves.toEqual({ sent: false, reason: 'SMS_FAILED' });
  });
});
