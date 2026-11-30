import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import axios from 'axios';
import {
  ExchangeRateChange,
  ExchangeRateSet,
} from './exchange-rate-set.entity';
import { currency, currencyCodes, D } from './money';

@Injectable()
export class ExchangeRatesService {
  constructor(
    @InjectRepository(ExchangeRateSet)
    private readonly repository: Repository<ExchangeRateSet>,
  ) {}
  assertSuperAdmin(user: { role?: string; roleType?: string }) {
    if (user?.role !== 'admin' || user?.roleType !== 'admin')
      throw new ForbiddenException(
        'Only the super admin can manage exchange rates.',
      );
  }
  async snapshot() {
    const saved = await this.repository.findOneBy({ id: 1 });
    const rates: Record<string, string> = { ...(saved?.rates || {}), LKR: '1' };
    return {
      base: 'LKR',
      supported_currencies: currencyCodes,
      version: saved?.version ?? 0,
      rates,
      updated_at: saved?.updated_at ?? null,
      updated_by: saved?.updated_by ?? null,
    };
  }
  async save(
    input: { version: number; rates: Record<string, string> },
    user: any,
  ) {
    this.assertSuperAdmin(user);
    if (
      !Number.isInteger(input?.version) ||
      input.version < 0 ||
      !input.rates ||
      Array.isArray(input.rates) ||
      typeof input.rates !== 'object' ||
      Object.keys(input.rates).length > 200
    )
      throw new BadRequestException('Invalid rate set.');
    const rates: Record<string, string> = { LKR: '1' };
    for (const [code, value] of Object.entries(input.rates)) {
      currency(code);
      if (
        typeof value !== 'string' ||
        !/^\d+(\.\d{1,18})?$/.test(value) ||
        value.length > 40
      )
        throw new BadRequestException(`Invalid rate for ${code}.`);
      const rate = new D(value);
      if (!rate.isFinite() || rate.lte(0) || rate.gt('1000000000000'))
        throw new BadRequestException(`Invalid rate for ${code}.`);
      if (code === 'LKR' && !rate.eq(1))
        throw new BadRequestException('The LKR reference rate must remain 1.');
      rates[code] = rate.toString();
    }
    const updatedAt = new Date();
    return this.repository.manager.transaction(async (manager) => {
      if (input.version === 0)
        await manager
          .createQueryBuilder()
          .insert()
          .into(ExchangeRateSet)
          .values({ id: 1, version: 0, rates: { LKR: '1' } })
          .orIgnore()
          .execute();
      const result = await manager.update(
        ExchangeRateSet,
        { id: 1, version: input.version },
        {
          rates,
          version: input.version + 1,
          updated_by: user.id,
          updated_at: updatedAt,
        },
      );
      if (result.affected !== 1)
        throw new ConflictException(
          'Rates were changed by another session. Reload and compare again.',
        );
      await manager.save(ExchangeRateChange, {
        version: input.version + 1,
        rates,
        updated_by: user.id,
        updated_at: updatedAt,
      });
      return {
        base: 'LKR',
        version: input.version + 1,
        rates,
        updated_by: user.id,
        updated_at: updatedAt,
      };
    });
  }
  async reference(user: any) {
    this.assertSuperAdmin(user);
    try {
      const response = await axios.get('https://api.frankfurter.dev/v2/rates', {
        params: { base: 'LKR' },
        timeout: 12000,
        maxContentLength: 1000000,
      });
      if (!Array.isArray(response.data))
        throw new Error('Invalid rate response');
      const rates: Record<string, { rate: string; date: string }> = {};
      for (const row of response.data) {
        if (
          row.base !== 'LKR' ||
          typeof row.quote !== 'string' ||
          !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
          !(typeof row.rate === 'number' || typeof row.rate === 'string')
        )
          continue;
        try {
          currency(row.quote);
          const rate = new D(row.rate);
          if (rate.isFinite() && rate.gt(0))
            rates[row.quote] = {
              rate: new D(1)
                .div(rate)
                .toFixed(18)
                .replace(/\.?0+$/, ''),
              date: row.date,
            };
        } catch {
          /* Ignore unsupported provider assets, not monetary configuration. */
        }
      }
      if (!Object.keys(rates).length)
        throw new Error('No supported rates returned');
      return { base: 'LKR', provider: 'Frankfurter', rates };
    } catch {
      throw new ServiceUnavailableException(
        'Reference rates could not be fetched. Saved rates have not changed.',
      );
    }
  }
}
