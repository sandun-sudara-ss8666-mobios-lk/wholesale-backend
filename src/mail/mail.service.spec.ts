import { MailService } from './mail.service';
import { ORDER_STATUS } from 'src/utils/types';

describe('MailService notifications', () => {
  it('sends a product digest using the product email template', async () => {
    const sendMail = jest.fn().mockResolvedValue(undefined);
    const service = new MailService(
      { sendMail } as any,
      { getConfigForType: jest.fn().mockResolvedValue(null) } as any,
    );
    const products = [
      { title: 'Tea', wholesale: 500, retail: 650, stock: 20 },
      { title: 'Coffee', wholesale: 800, retail: 1000, stock: 12 },
    ];

    await service.sendNewProductsEmail(
      { email: 'vendor@example.com', name: 'Vendor' },
      products,
    );

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'vendor@example.com',
        subject: '2 new products added to BizBuddy',
        template: './new-products',
        context: { name: 'Vendor', products, count: 2 },
      }),
    );
  });

  it('uses one status template and leaves payment details out of dispatched email', async () => {
    const sendMail = jest.fn().mockResolvedValue(undefined);
    const service = new MailService(
      { sendMail } as any,
      { getConfigForType: jest.fn().mockResolvedValue(null) } as any,
    );
    const order = {
      id: 18,
      status: 'DISPATCHED',
      currency: 'LKR',
      total: 2500,
      payment_status: 'PAID',
      note: 'Courier has collected the parcel',
      items: [{ name: 'Tea', quantity: 2 }],
    };

    await service.sendOrderStatusEmail(
      { email: 'customer@example.com', name: 'Customer' },
      order as any,
    );

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'customer@example.com',
        subject: 'On its way: #18',
        template: './order-status',
        text: expect.stringContaining('LKR 2,500.00'),
        context: expect.objectContaining({
          name: 'Customer',
          order: expect.objectContaining({
            id: 18,
            number: 18,
            currency: 'LKR',
            total: 2500,
            note: order.note,
            statusLabel: 'Dispatched',
            totalFormatted: 'LKR 2,500.00',
            items: [{ name: 'Tea', quantity: 2, unitPriceFormatted: undefined, lineTotalFormatted: undefined }],
          }),
          email: expect.objectContaining({
            headline: 'Your order is on the way.',
          }),
        }),
      }),
    );
    const mail = sendMail.mock.calls[0][0];
    expect(mail.text).not.toMatch(/payment/i);
    expect(mail.context.order).not.toHaveProperty('paymentStatus');
    expect(mail.context.order).not.toHaveProperty('paymentMethod');
  });

  it('uses the same template for the initial order email', async () => {
    const sendMail = jest.fn().mockResolvedValue(undefined);
    const service = new MailService(
      { sendMail } as any,
      { getConfigForType: jest.fn().mockResolvedValue(null) } as any,
    );

    await service.sendOrderStatusEmail(
      { email: 'customer@example.com', name: 'sAnDuN Perera' },
      {
        id: 22,
        number: 'ORD-22',
        status: 'PENDING',
        currency: 'LKR',
        total: 5656,
        items: [{ name: 'Tea', quantity: 1, unitPrice: 5656, lineTotal: 5656 }],
      },
    );

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Order received: #ORD-22',
        template: './order-status',
        text: expect.not.stringMatching(/payment/i),
        context: expect.objectContaining({
          name: 'Sandun',
          order: expect.objectContaining({ totalFormatted: 'LKR 5,656.00' }),
          email: expect.objectContaining({
            headline: "Thanks, we've got your order.",
            statusLabel: 'Pending',
          }),
        }),
      }),
    );
  });

  it('uses the shared template and omits payment details for every order status', async () => {
    const sendMail = jest.fn().mockResolvedValue(undefined);
    const service = new MailService(
      { sendMail } as any,
      { getConfigForType: jest.fn().mockResolvedValue(null) } as any,
    );

    for (const status of Object.values(ORDER_STATUS)) {
      await service.sendOrderStatusEmail(
        { email: 'customer@example.com', name: 'Customer' },
        { id: 62, status, currency: 'LKR', total: 5656, items: [] },
      );
    }

    expect(sendMail).toHaveBeenCalledTimes(Object.values(ORDER_STATUS).length);
    for (const [message] of sendMail.mock.calls) {
      expect(message.template).toBe('./order-status');
      expect(message.text).not.toMatch(/payment/i);
      expect(message.context.order).not.toHaveProperty('paymentStatus');
      expect(message.context.order).not.toHaveProperty('paymentMethod');
    }
  });

  it('uses the OTP SMTP transporter when an OTP config exists', async () => {
    const sendMail = jest.fn().mockResolvedValue(undefined);
    const addTransporter = jest.fn();
    const mailer = { sendMail, addTransporter };
    const config = {
      id: 4,
      email: 'otp@example.com',
      smtp_host: 'smtp.example.com',
      smtp_port: 465,
      password: 'secret',
      from_name: 'BizBuddy OTP',
      secure: false,
    };
    const service = new MailService(
      mailer as any,
      { getConfigForType: jest.fn().mockResolvedValue(config) } as any,
    );

    await service.sendOTPEmail({ email: 'user@example.com', name: 'User' }, '123456');

    expect(addTransporter).toHaveBeenCalledWith(
      'email-config-4',
      expect.objectContaining({ host: 'smtp.example.com', port: 465, secure: true }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'user@example.com',
        transporterName: 'email-config-4',
        from: '"BizBuddy OTP" <otp@example.com>',
      }),
    );
  });
});
