/* eslint-disable prettier/prettier */
import axios, { AxiosInstance } from 'axios';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigurationService } from 'src/configuration/configuration.service';

@Injectable()
export class KoombiyoService {
  private readonly logger = new Logger(KoombiyoService.name);
  private readonly http: AxiosInstance;

  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly password: string;

  // Active session tokens
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private authPromise: Promise<string> | null = null;

  constructor(private readonly config: ConfigurationService) {
    this.baseUrl = this.config.koombiyoBaseUrl.replace(/\/+$/, '');
    this.apiKey = this.config.koombiyoApiKey;
    this.password = this.config.koombiyoPassword;

    this.http = axios.create({
      baseURL: this.baseUrl,
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Returns current token or triggers authentication.
   */
  private async getAccessToken(): Promise<string> {
    if (this.accessToken) {
      return this.accessToken;
    }
    return this.authenticate();
  }

  /**
   * Authenticates or refreshes session. Guarded against concurrent calls.
   */
  private async authenticate(): Promise<string> {
    if (this.authPromise) {
      return this.authPromise;
    }

    this.authPromise = (async () => {
      try {
        // Attempt token refresh if a refresh token is present
        if (this.refreshToken) {
          try {
            await this.refreshTokens();
            return this.accessToken!;
          } catch (error) {
            this.logger.warn(
              'Koombiyo refresh token expired or rejected. Falling back to auth_login...',
              error?.response?.data || error?.message || error,
            );
          }
        }

        // Otherwise perform fresh login
        await this.login();
        return this.accessToken!;
      } finally {
        this.authPromise = null;
      }
    })();

    return this.authPromise;
  }

  /**
   * POST /auth_login
   */
  private async login(): Promise<void> {
    try {
      const payload = {
        api_key: this.apiKey,
        password: this.password,
      };

      const loginEndpoint = this.baseUrl.endsWith('/v2') ? '/auth_login' : '/clientapi/v2/auth_login';
      const response = await this.http.post(loginEndpoint, payload);

      const tokenData = response.data?.data;
      if (!tokenData?.accessToken) {
        throw new Error(`Invalid login response: ${JSON.stringify(response.data)}`);
      }

      this.accessToken = tokenData.accessToken;
      this.refreshToken = tokenData.refreshToken;
      this.logger.log('Successfully authenticated with Koombiyo API v2');
    } catch (error) {
      this.logger.error('Failed to authenticate with Koombiyo API v2', error?.response?.data || error?.message || error);
      throw error;
    }
  }

  /**
   * POST /refresh_token
   */
  private async refreshTokens(): Promise<void> {
    try {
      const refreshEndpoint = this.baseUrl.endsWith('/v2') ? '/refresh_token' : '/clientapi/v2/refresh_token';
      const response = await this.http.post(refreshEndpoint, {
        refresh_token: this.refreshToken,
      });

      const tokenData = response.data?.data;
      if (!tokenData?.accessToken) {
        throw new Error(`Invalid token refresh response: ${JSON.stringify(response.data)}`);
      }

      this.accessToken = tokenData.accessToken;
      this.refreshToken = tokenData.refreshToken;
      this.logger.log('Successfully refreshed Koombiyo API v2 tokens');
    } catch (error) {
      this.logger.error('Failed to refresh Koombiyo API v2 token', error?.response?.data || error?.message || error);
      throw error;
    }
  }

  /**
   * Executes API requests with Bearer token.
   * On 401 Unauthorized, automatically refreshes/authenticates and retries once.
   */
  private async requestWithAuth<T = any>(
    requestFn: (token: string) => Promise<T>,
  ): Promise<T> {
    let token = await this.getAccessToken();

    try {
      return await requestFn(token);
    } catch (error: any) {
      if (error?.response?.status === 401) {
        this.logger.warn(
          'Received 401 Unauthorized from Koombiyo. Refreshing token and retrying request...',
        );
        // Force re-authentication / refresh
        token = await this.authenticate();
        return await requestFn(token);
      }
      throw error;
    }
  }

  /**
   * Get all delivery districts from Koombiyo v2.
   * POST /districts
   */
  async getDistricts(): Promise<any> {
    const endpoint = this.baseUrl.endsWith('/v2') ? '/districts' : '/clientapi/v2/districts';

    return this.requestWithAuth(async (token) => {
      try {
        const response = await this.http.post(
          endpoint,
          {},
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          },
        );

        this.logger.log(`Districts response: ${JSON.stringify(response.data)}`);
        return response.data;
      } catch (error) {
        this.logger.error(
          'Failed to get districts from Koombiyo',
          error?.response?.data || error?.message || error,
        );
        throw error;
      }
    });
  }

  /**
   * Get all delivery cities for a Koombiyo district v2.
   * POST /cities
   */
  async getCities(districtId: number): Promise<any> {
    const endpoint = this.baseUrl.endsWith('/v2') ? '/cities' : '/clientapi/v2/cities';

    return this.requestWithAuth(async (token) => {
      try {
        const payload = {
          district_id: districtId.toString(),
        };

        const response = await this.http.post(endpoint, payload, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        this.logger.log(`Cities response: ${JSON.stringify(response.data)}`);
        return response.data;
      } catch (error) {
        this.logger.error(
          `Failed to get cities for Koombiyo district ${districtId}`,
          error?.response?.data || error?.message || error,
        );
        throw error;
      }
    });
  }

  /**
   * Get Free/Active Waybill from Koombiyo v2.
   * POST /active_waybills
   */
  async getWaybill(): Promise<string> {
    const endpoint = this.baseUrl.endsWith('/v2') ? '/active_waybills' : '/clientapi/v2/active_waybills';

    return this.requestWithAuth(async (token) => {
      try {
        const response = await this.http.post(
          endpoint,
          {},
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          },
        );

        this.logger.log(`Waybill response: ${JSON.stringify(response.data)}`);

        const barcode =
          response.data?.data?.waybills?.[0]?.waybill_id ||
          response.data?.waybills?.[0]?.waybill_id ||
          response.data?.data?.[0]?.barcode ||
          response.data?.data?.[0]?.waybillid ||
          response.data?.waybillid;

        if (!barcode) {
          throw new Error(
            `Invalid waybill response from Koombiyo: ${JSON.stringify(response.data)}`,
          );
        }

        return barcode.toString();
      } catch (error) {
        this.logger.error(
          'Failed to get waybill from Koombiyo',
          error?.response?.data || error?.message || error,
        );
        throw error;
      }
    });
  }

  /**
   * Create Delivery Order in Koombiyo v2.
   * POST /add_order
   */
  async createDeliveryOrder(payload: {
    waybill: string;
    orderNo: string;
    name: string;
    address: string;
    districtId: number;
    cityId: number;
    phone: string;
    codAmount: number;
  }): Promise<any> {
    const endpoint = this.baseUrl.endsWith('/v2') ? '/add_order' : '/clientapi/v2/add_order';

    return this.requestWithAuth(async (token) => {
      try {
        const body = {
          waybill_id: payload.waybill,
          order_number: payload.orderNo,
          customer_name: payload.name,
          customer_address: payload.address,
          customer_district_id: payload.districtId.toString(),
          customer_city_id: payload.cityId.toString(),
          customer_phone: payload.phone,
          description: 'Marketplace Order',
          special_note: '',
          cod_amount: payload.codAmount.toString(),
          product_value: payload.codAmount.toString(),
        };

        const response = await this.http.post(endpoint, body, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        this.logger.log(
          `Create delivery response: ${JSON.stringify(response.data)}`,
        );

        const status = response.data?.status;
        if (status !== 200 && status !== 201 && status !== true) {
          throw new Error(
            `Koombiyo v2 order creation failed: ${JSON.stringify(response.data)}`,
          );
        }

        return response.data;
      } catch (error) {
        this.logger.error(
          'Failed to create delivery order in Koombiyo v2',
          error?.response?.data || error?.message || error,
        );
        throw error;
      }
    });
  }
}


