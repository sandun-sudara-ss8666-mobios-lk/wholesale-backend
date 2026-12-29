import { EntityManager } from 'typeorm';
import { settleBundlePayment } from './bundle-settlement';
import { Payment } from './entities/payment.entity';
import { BundlePackage } from '../bundle-package/entities/bundle-package.entity';
import { BundlePackageVendor } from '../bundle-package-vendor/entities/bundle-package-vendor.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { SmsCreditService } from '../sms-credit/sms-credit.service';
import { PAYMENT_STATUS_METHOD as Status } from '../utils/types';

describe('bundle payment settlement', () => {
  function fixture() {
    const payment: any = {
      id: 1,
      data_id: 9,
      data_type: 'BUNDLE_BUY',
      payment_method: 'BANK_TRANSFER',
      payment_status: 'PENDING',
      is_processed: 'N',
      bundle_snapshot: { bundle_package_days: 30, sms_credit_count: 100 },
    };
    const vendor = { id: 4 };
    const allocations: any[] = [];
    const tx: any = {
      findOne: jest.fn(async (type, options) => {
        if (type === Payment)
          return options.relations ? { ...payment, vendor } : payment;
        if (type === Vendor) return vendor;
        if (type === BundlePackage)
          return { id: 9, bundle_package_days: 90, sms_credit_count: 900 };
      }),
      create: jest.fn((type, value) => ({ ...value, entityType: type })),
      save: jest.fn(async (value) => {
        if (value.entityType === BundlePackageVendor) allocations.push(value);
        return value;
      }),
    };
    const credits = { allocate: jest.fn().mockResolvedValue({ id: 3 }) };
    return {
      payment,
      allocations,
      tx,
      manager: tx as EntityManager,
      credits: credits as unknown as SmsCreditService,
      allocate: credits.allocate,
    };
  }

  it('approves once and uses purchased credit/validity values even after bundle edits', async () => {
    const f = fixture();
    await settleBundlePayment(f.manager, 1, Status.SUCCESS, f.credits);
    await settleBundlePayment(f.manager, 1, Status.SUCCESS, f.credits);
    expect(f.allocations).toHaveLength(1);
    expect(f.allocate).toHaveBeenCalledTimes(1);
    expect(f.allocate).toHaveBeenCalledWith(
      4,
      'BUNDLE',
      'PAYMENT:1',
      100,
      expect.any(Date),
      expect.any(String),
      f.manager,
    );
    expect(f.tx.findOne).toHaveBeenCalledWith(Payment, {
      where: { id: 1 },
      lock: { mode: 'pessimistic_write' },
    });
    expect(f.payment.payment_status).toBe('SUCCESS');
    expect(f.payment.is_processed).toBe('Y');
    const days =
      (f.allocations[0].expire_date.getTime() - Date.now()) / 86400000;
    expect(days).toBeCloseTo(30, 2);
  });

  it('rejection grants neither bundle capacity nor SMS credits', async () => {
    const f = fixture();
    await settleBundlePayment(
      f.manager,
      1,
      Status.FAILED,
      f.credits,
      'Invalid receipt',
    );
    expect(f.allocations).toHaveLength(0);
    expect(f.allocate).not.toHaveBeenCalled();
    expect(f.payment.payment_reject_note).toBe('Invalid receipt');
  });

  it('rejects conflicting decisions and manual card approval', async () => {
    const f = fixture();
    f.payment.payment_method = 'CARD';
    await expect(
      settleBundlePayment(f.manager, 1, Status.SUCCESS, f.credits),
    ).rejects.toThrow('gateway');
    await settleBundlePayment(
      f.manager,
      1,
      Status.SUCCESS,
      f.credits,
      undefined,
      true,
    );
    await expect(
      settleBundlePayment(
        f.manager,
        1,
        Status.FAILED,
        f.credits,
        undefined,
        true,
      ),
    ).rejects.toThrow('already');
  });

  it('propagates credit allocation failure inside the same transaction', async () => {
    const f = fixture();
    f.allocate.mockRejectedValueOnce(new Error('Database unavailable'));
    await expect(
      settleBundlePayment(f.manager, 1, Status.SUCCESS, f.credits),
    ).rejects.toThrow('Database unavailable');
    expect(f.payment.payment_status).toBe('PENDING');
    expect(f.tx.save).not.toHaveBeenCalledWith(f.payment);
  });
});
