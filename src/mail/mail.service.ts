import { MailerService } from '@nestjs-modules/mailer';
import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { EmailConfigService } from 'src/email-config/email-config.service';
import { EMAIL_CONFIG_TYPE } from 'src/utils/types';

@Injectable()
export class MailService {
  private readonly transporterSignatures = new Map<string, string>();

  constructor(
    private readonly mailerService: MailerService,
    private readonly emailConfigService: EmailConfigService,
  ) {}

  private async deliver(
    type: EMAIL_CONFIG_TYPE,
    message: Record<string, any>,
  ) {
    const config = await this.emailConfigService.getConfigForType(type);
    if (!config) return this.mailerService.sendMail(message);

    const transporterName = `email-config-${config.id}`;
    const signature = createHash('sha256')
      .update(
        JSON.stringify([
          config.smtp_host,
          config.smtp_port,
          config.email,
          config.password,
          config.secure,
        ]),
      )
      .digest('hex');
    if (this.transporterSignatures.get(transporterName) !== signature) {
      this.mailerService.addTransporter(transporterName, {
        host: config.smtp_host,
        port: Number(config.smtp_port),
        secure: Boolean(config.secure) || Number(config.smtp_port) === 465,
        auth: { user: config.email, pass: config.password },
      });
      this.transporterSignatures.set(transporterName, signature);
    }

    return this.mailerService.sendMail({
      ...message,
      from: `"${config.from_name || 'BizBuddy'}" <${config.email}>`,
      transporterName,
    });
  }

  async sendOTPEmail(recipient: { email: string; name: string }, otp: string) {
    await this.deliver(EMAIL_CONFIG_TYPE.OTP, {
      to: recipient.email,
      subject: 'Your One-Time Password (OTP)',
      template: './otp',
      context: { name: recipient.name, code: otp },
    });
  }

  async sendCustomEmail(
    recipient: { email: string; name: string },
    title: string,
    message: string,
    note: string,
    type = EMAIL_CONFIG_TYPE.DEFAULT,
  ) {
    await this.deliver(type, {
      to: recipient.email,
      subject: title,
      template: './email',
      context: { name: recipient.name, title, message, note },
    });
  }

  async sendAccountCredentialsEmail(
    recipient: { email: string; name: string },
    password: string,
  ) {
    await this.deliver(EMAIL_CONFIG_TYPE.REGISTRATION, {
      to: recipient.email,
      subject: 'Your customer account login details',
      template: './account-credentials',
      context: { name: recipient.name, email: recipient.email, password },
    });
  }

  async sendSystemEmail(
    recipient: { email: string; name: string },
    subject: string,
    body: string,
  ) {
    await this.deliver(EMAIL_CONFIG_TYPE.NOTIFICATION, {
      to: recipient.email,
      subject,
      template: './system-email',
      context: { subject, name: recipient.name, body },
    });
  }

  async sendNewProductsEmail(
    recipient: { email: string; name: string },
    products: Array<{
      title: string;
      description?: string;
      wholesale: number;
      retail: number;
      stock: number;
      createdAt?: Date;
    }>,
  ) {
    await this.deliver(EMAIL_CONFIG_TYPE.NOTIFICATION, {
      to: recipient.email,
      subject:
        products.length === 1
          ? `New product available: ${products[0].title}`
          : `${products.length} new products added to BizBuddy`,
      template: './new-products',
      context: { name: recipient.name, products, count: products.length },
    });
  }

  async sendOrderStatusEmail(
    recipient: { email: string; name: string },
    order: OrderEmailSource,
  ) {
    const normalizedStatus = order.status.toUpperCase();
    const formattedOrder = formatOrderDetails(order);
    const content = ORDER_STATUS_COPY[normalizedStatus] || DEFAULT_ORDER_STATUS_COPY;
    const context = {
      name: firstName(recipient.name),
      order: formattedOrder,
      supportEmail: process.env.SUPPORT_EMAIL || 'support@bizbuddy.lk',
      shopUrl: (process.env.STOREFRONT_URL || 'https://shop.bizbuddy.lk').replace(/\/$/, ''),
      email: {
        headline: content.headline,
        message: content.message,
        statusLabel: statusLabel(normalizedStatus),
        statusColor: statusColor(normalizedStatus),
        preheader: `${content.headline} Order #${formattedOrder.number}.`,
      },
    };
    await this.deliver(EMAIL_CONFIG_TYPE.NOTIFICATION, {
      to: recipient.email,
      subject: `${content.subjectPrefix} #${formattedOrder.number}`,
      template: './order-status',
      text: buildOrderText(
        recipient.name,
        formattedOrder,
        content.message,
        process.env.SUPPORT_EMAIL || 'support@bizbuddy.lk',
        (process.env.STOREFRONT_URL || 'https://shop.bizbuddy.lk').replace(/\/$/, ''),
      ),
      context,
    });
  }
}

type OrderEmailDetails = {
  id: number;
  number: string | number;
  date: string;
  statusLabel: string;
  currency: string;
  total: number;
  totalFormatted: string;
  shippingMethod: string;
  address?: string;
  trackingId?: string;
  waybillNumber?: string;
  courier?: string;
  eta?: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice?: number;
    unitPriceFormatted?: string;
    lineTotal?: number;
    lineTotalFormatted?: string;
  }>;
  note?: string;
};

type OrderEmailSource = {
  id: number;
  number?: string | number;
  status: string;
  currency?: string;
  total: number;
  note?: string;
  items: Array<{ name: string; quantity: number; unitPrice?: number; lineTotal?: number }>;
  placedAt?: string | Date;
  shippingMethod?: string;
  address?: string;
  trackingId?: string;
  waybillNumber?: string;
  courier?: string;
  eta?: string | Date;
};

type OrderStatusEmailCopy = {
  subjectPrefix: string;
  headline: string;
  message: string;
};

const ORDER_STATUS_COPY: Record<string, OrderStatusEmailCopy> = {
  PENDING: {
    subjectPrefix: 'Order received:',
    headline: "Thanks, we've got your order.",
    message: 'Your order is confirmed. We will keep you updated as it moves through each step.',
  },
  CONFIRMED: {
    subjectPrefix: 'Order confirmed:',
    headline: 'Your order is confirmed.',
    message: 'We are getting your order ready and will share another update when it moves forward.',
  },
  PROCESSING: {
    subjectPrefix: "We're preparing:",
    headline: 'Your order is being prepared.',
    message: "We're packing your items and will let you know when they're on the way.",
  },
  PACKAGING: {
    subjectPrefix: "We're preparing:",
    headline: 'Your order is being packed.',
    message: 'We will send another update when your parcel is ready to leave.',
  },
  DISPATCHED: {
    subjectPrefix: 'On its way:',
    headline: 'Your order is on the way.',
    message: 'Your parcel has been dispatched. Use the tracking details below to follow its progress.',
  },
  HAND_OVER: {
    subjectPrefix: 'COD cash handover recorded:',
    headline: 'Your order’s COD cash handover is complete.',
    message:
      'The courier has handed over the COD cash collected for your delivered order.',
  },
  OUT_OF_DELIVERY: {
    subjectPrefix: 'Out for delivery:',
    headline: 'Your order is out for delivery.',
    message: 'The courier is on the way. Check the tracking details below for the latest progress.',
  },
  DELIVERED: {
    subjectPrefix: 'Delivered:',
    headline: 'Your order was delivered.',
    message: 'We hope you love your order. Contact support if anything is missing or not right.',
  },
  COMPLETED: {
    subjectPrefix: 'Completed:',
    headline: 'Your order is complete.',
    message: 'Thanks for shopping with A2Z. Contact support if you need help with your order.',
  },
  CANCELED: {
    subjectPrefix: 'Cancelled:',
    headline: 'Your order was cancelled.',
    message: 'The cancellation details are below. Contact support if you have any questions.',
  },
  RETURNED: {
    subjectPrefix: 'Return update for:',
    headline: 'Your order is being returned.',
    message: 'We have updated the order with the latest return status.',
  },
  FAILED_TO_DELIVER: {
    subjectPrefix: 'Delivery update for:',
    headline: 'The courier could not deliver your order.',
    message: 'Please check the order details and contact support so we can help with the next step.',
  },
  DELIVERY_NOT_COMPLETE: {
    subjectPrefix: 'Delivery update for:',
    headline: 'Your delivery is still in progress.',
    message: 'The delivery has not been completed yet. Check the tracking details or contact support for help.',
  },
};

const DEFAULT_ORDER_STATUS_COPY: OrderStatusEmailCopy = {
  subjectPrefix: 'Order update for:',
  headline: 'There is an update to your order.',
  message: 'We have updated your order. See the latest details below.',
};

function formatOrderDetails(
  order: OrderEmailSource,
): OrderEmailDetails {
  const orderId = order.id;
  const items = (order.items || []).map((item) => ({
    ...item,
    unitPriceFormatted: item.unitPrice === undefined ? undefined : money(order.currency, item.unitPrice),
    lineTotalFormatted: item.lineTotal === undefined ? undefined : money(order.currency, item.lineTotal),
  }));
  return {
    id: orderId,
    number: order.number || orderId,
    date: readableDate(order.placedAt),
    statusLabel: statusLabel(order.status),
    currency: order.currency || 'LKR',
    total: Number(order.total || 0),
    totalFormatted: money(order.currency, order.total),
    shippingMethod: label(order.shippingMethod),
    address: order.address,
    trackingId: order.trackingId,
    waybillNumber: order.waybillNumber,
    courier: order.courier,
    eta: order.eta ? readableDate(order.eta) : undefined,
    items,
    note: order.note,
  };
}

function firstName(name: string): string {
  const first = String(name || '').trim().split(/\s+/)[0];
  return first ? first.charAt(0).toLocaleUpperCase() + first.slice(1).toLocaleLowerCase() : 'there';
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: 'Pending',
    CONFIRMED: 'Confirmed',
    PROCESSING: 'Processing',
    PACKAGING: 'Being prepared',
    DISPATCHED: 'Dispatched',
    HAND_OVER: 'COD cash handed over',
    OUT_OF_DELIVERY: 'Out for delivery',
    DELIVERED: 'Delivered',
    COMPLETED: 'Completed',
    CANCELED: 'Cancelled',
    CANCELLED: 'Cancelled',
    RETURNED: 'Returned',
    FAILED_TO_DELIVER: 'Delivery unsuccessful',
    DELIVERY_NOT_COMPLETE: 'Delivery in progress',
  };
  return labels[String(status || '').toUpperCase()] || label(status);
}

function statusColor(status: string): string {
  if (['DELIVERED', 'COMPLETED'].includes(status)) return '#15803d';
  if (['CANCELED', 'CANCELLED', 'FAILED_TO_DELIVER'].includes(status)) return '#b42318';
  if (['DISPATCHED', 'HAND_OVER', 'OUT_OF_DELIVERY'].includes(status)) return '#0369a1';
  return '#a16207';
}

function label(value?: string): string {
  if (!value) return 'Not provided';
  return value.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function money(currency: string | undefined, value: number | string): string {
  const amount = Number(value || 0);
  return `${currency || 'LKR'} ${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)}`;
}

function readableDate(value?: string | Date): string {
  if (!value) return 'Not provided';
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 'Not provided'
    : new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(parsed);
}

function buildOrderText(
  name: string,
  order: OrderEmailDetails,
  message: string,
  supportEmail: string,
  shopUrl: string,
): string {
  return [
    `Hi ${firstName(name)},`,
    '',
    message,
    '',
    `Order #${order.number} · ${order.date}`,
    `Status: ${order.statusLabel}`,
    `Delivery: ${order.shippingMethod}`,
    `Total: ${order.totalFormatted}`,
    ...(order.address ? [`Delivery address: ${order.address}`] : []),
    ...(order.courier ? [`Courier: ${order.courier}`] : []),
    ...(order.trackingId ? [`Tracking number: ${order.trackingId}`] : []),
    ...(order.waybillNumber ? [`Waybill: ${order.waybillNumber}`] : []),
    ...(order.eta ? [`Estimated delivery: ${order.eta}`] : []),
    '',
    'Items:',
    ...order.items.map((item) => `- ${item.name} × ${item.quantity}${item.lineTotalFormatted ? ` · ${item.lineTotalFormatted}` : ''}`),
    '',
    `Need help? ${supportEmail}`,
    `Visit A2Z: ${shopUrl}`,
    'This is an automated email.',
  ].join('\n');
}
