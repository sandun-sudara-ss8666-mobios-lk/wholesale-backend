import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Payment } from './entities/payment.entity';
import { BundlePackage } from '../bundle-package/entities/bundle-package.entity';
import { BundlePackageVendor } from '../bundle-package-vendor/entities/bundle-package-vendor.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { SmsCreditService } from '../sms-credit/sms-credit.service';
import {
  DATA_TYPE,
  PAYMENT_METHOD,
  PAYMENT_STATUS_METHOD,
} from '../utils/types';

export async function settleBundlePayment(
  tx: EntityManager,
  id: number,
  status: PAYMENT_STATUS_METHOD,
  credits: SmsCreditService,
  note?: string,
  gateway = false,
) {
  if (
    ![PAYMENT_STATUS_METHOD.SUCCESS, PAYMENT_STATUS_METHOD.FAILED].includes(
      status,
    )
  )
    throw new BadRequestException('Invalid payment decision');
  const payment = await tx.findOne(Payment, {
    where: { id },
    lock: { mode: 'pessimistic_write' },
  });
  if (!payment || payment.data_type !== DATA_TYPE.BUNDLE_BUY)
    throw new NotFoundException('Bundle payment not found');
  if (payment.payment_method === PAYMENT_METHOD.CARD && !gateway)
    throw new BadRequestException(
      'Online payments must be confirmed by the payment gateway',
    );
  if (payment.payment_status !== PAYMENT_STATUS_METHOD.PENDING) {
    if (payment.payment_status === status) return payment;
    throw new BadRequestException('Payment has already been settled');
  }
  const owner = await tx.findOne(Payment, {
    where: { id },
    relations: ['vendor'],
  });
  if (!owner?.vendor) throw new NotFoundException('Payment reseller not found');
  const vendor = await tx.findOne(Vendor, {
    where: { id: owner.vendor.id },
    lock: { mode: 'pessimistic_write' },
  });
  if (!vendor) throw new NotFoundException('Reseller not found');
  if (status === PAYMENT_STATUS_METHOD.SUCCESS) {
    const bundle = await tx.findOne(BundlePackage, {
      where: { id: payment.data_id },
    });
    if (!bundle) throw new NotFoundException('Bundle not found');
    const selected = payment.bundle_snapshot ?? bundle;
    if (
      !Number.isInteger(selected.bundle_package_days) ||
      selected.bundle_package_days < 1
    )
      throw new BadRequestException('Bundle duration is invalid');
    const expires = new Date();
    expires.setDate(expires.getDate() + selected.bundle_package_days);
    await tx.save(
      tx.create(BundlePackageVendor, {
        vendor,
        bundlePackage: bundle,
        expire_date: expires,
      }),
    );
    if (selected.sms_credit_count > 0) {
      await credits.allocate(
        vendor.id,
        'BUNDLE',
        `PAYMENT:${id}`,
        selected.sms_credit_count,
        expires,
        'Verified bundle purchase',
        tx,
      );
    }
    payment.is_processed = 'Y';
  }
  payment.is_checked = 'Y';
  payment.payment_status = status;
  payment.payment_reject_note =
    status === PAYMENT_STATUS_METHOD.FAILED ? note || 'Payment declined' : null;
  return tx.save(payment);
}
