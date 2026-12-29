import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';

describe('bundle purchase creation', () => {
  function fixture() {
    const vendor = {
      id: 4,
      is_deleted: false,
      subscriptionPlan: {
        is_active: true,
        is_default: 'Y',
        sms_notifications_enabled: true,
        sms_bundle_topups_enabled: true,
      },
    };
    const bundle = {
      id: 9,
      price: 750,
      is_hidden: 'N',
      bundle_package_name: 'SMS Pack',
      bundle_package_days: 45,
      sms_credit_count: 1000,
    };
    const payments = { save: jest.fn(async (value) => ({ ...value, id: 12 })) };
    const credits = { allocate: jest.fn() };
    const service: PaymentsService = Object.assign(
      Object.create(PaymentsService.prototype),
      {
        paymentRepository: payments,
        vendorRepository: { findOne: jest.fn().mockResolvedValue(vendor) },
        shopRepository: { findOne: jest.fn().mockResolvedValue({ vendor }) },
        bundlePackageRepository: {
          findOne: jest.fn().mockResolvedValue(bundle),
        },
        smsCreditService: credits,
      },
    );
    const body = {
      vendor_id: 4,
      data_id: 9,
      data_type: 'BUNDLE_BUY',
      payment_method: 'BANK_TRANSFER',
      ref_image: 'receipt.pdf',
    };
    return { service, payments, credits, bundle, vendor, body };
  }

  it('takes price from the bundle API and leaves bank transfers pending without activation', async () => {
    const f = fixture();
    const result = await f.service.createPayment({
      ...f.body,
      amount: 1,
    } as any);
    expect(result.payment.amount).toBe(750);
    expect(result.payment.payment_status).toBe('PENDING');
    expect(result.payment.is_processed).toBe('N');
    expect(result.payment.bundle_snapshot.sms_credit_count).toBe(1000);
    expect(result.payment.bundle_snapshot.bundle_package_days).toBe(45);
    expect(f.credits.allocate).not.toHaveBeenCalled();
  });

  it('requires a receipt and refuses unavailable SMS online payments', async () => {
    const f = fixture();
    await expect(
      f.service.createPayment({ ...f.body, ref_image: '' }),
    ).rejects.toThrow('receipt');
    await expect(
      f.service.createPayment({ ...f.body, payment_method: 'CARD' }),
    ).rejects.toThrow('Online payment');
    expect(f.payments.save).not.toHaveBeenCalled();
  });

  it('reuses a bank transfer payment when the same checkout request is retried', async () => {
    const f = fixture();
    let previous: any = null;
    const tx = {
      findOne: jest.fn(async (entity, options) =>
        options.where.clientRef ? previous : f.vendor,
      ),
      save: jest.fn(async (value) => {
        previous = { ...value, id: 14 };
        return previous;
      }),
    };
    Object.assign(f.payments, {
      manager: { transaction: async (run) => run(tx) },
    });
    const body = {
      ...f.body,
      requestId: '2810eaaa-87ba-4fca-a1d3-1c40224891fd',
    };
    const first = await f.service.createPayment(body);
    const retry = await f.service.createPayment(body);
    expect(first.payment.id).toBe(retry.payment.id);
    expect(tx.save).toHaveBeenCalledTimes(1);
    expect(tx.findOne).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
    );
  });

  it('rejects hidden bundles and ineligible SMS top-ups before creating a payment', async () => {
    const f = fixture();
    f.bundle.is_hidden = 'Y';
    await expect(f.service.createPayment(f.body)).rejects.toThrow(
      'not available',
    );
    f.bundle.is_hidden = 'N';
    f.vendor.subscriptionPlan.sms_bundle_topups_enabled = false;
    await expect(f.service.createPayment(f.body)).rejects.toThrow(
      'does not allow',
    );
    expect(f.payments.save).not.toHaveBeenCalled();
  });

  it('controller rejects purchases for another reseller and scopes valid ones to the caller', async () => {
    const createPayment = jest.fn().mockResolvedValue({ payment: { id: 1 } });
    const controller = new PaymentsController(
      { createPayment } as any,
      {} as any,
    );
    const user = { role: 'vendor', roleType: 'vendor', id: 4 };
    await expect(
      controller.createCashPackagePayment({ vendor_id: 8 } as any, user),
    ).rejects.toMatchObject({ status: 403 });
    expect(createPayment).not.toHaveBeenCalled();
    await controller.createCashPackagePayment({ data_id: 9 } as any, user);
    expect(createPayment).toHaveBeenCalledWith(
      expect.objectContaining({ vendor_id: 4, user_id: undefined }),
    );
  });
});
