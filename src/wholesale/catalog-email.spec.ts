import { CatalogService } from './catalog.service';
import { MailService } from '../mail/mail.service';

describe('CatalogService bulk product email', () => {
  it('sends one product digest per active vendor for a bulk upload', async () => {
    const rows = [
      { id: 'a', title: 'Tea', wholesale: 500, retail: 650, stock: 20 },
      { id: 'b', title: 'Coffee', wholesale: 800, retail: 1000, stock: 12 },
    ];
    const tx = {};
    const db = {
      transaction: jest.fn((work) => work(tx)),
      manager: {
        find: jest.fn().mockResolvedValue([
          {
            id: 1,
            f_name: 'One',
            email: 'one@example.com',
            phone: '0771111111',
          },
          {
            id: 2,
            f_name: 'Two',
            email: 'two@example.com',
            phone: '0772222222',
          },
        ]),
      },
    };
    const mail = {
      sendNewProductsEmail: jest.fn().mockResolvedValue(undefined),
    };
    const sms = {
      sendNewProductsSms: jest.fn().mockResolvedValue({ sent: true }),
    };
    const service = new CatalogService(db as any, mail as any, sms as any);
    jest.spyOn(service, 'write').mockImplementation(async (body) => body);

    await service.writeMany(rows);

    expect(mail.sendNewProductsEmail).toHaveBeenCalledTimes(2);
    expect(mail.sendNewProductsEmail).toHaveBeenCalledWith(
      { email: 'one@example.com', name: 'One' },
      rows.map(({ title, wholesale, retail, stock }) => ({
        title,
        wholesale,
        retail,
        stock,
        description: undefined,
        createdAt: undefined,
      })),
    );
    expect(sms.sendNewProductsSms).toHaveBeenCalledTimes(2);
    expect(sms.sendNewProductsSms).toHaveBeenCalledWith('0771111111', [
      { title: 'Tea' },
      { title: 'Coffee' },
    ]);
  });
});
