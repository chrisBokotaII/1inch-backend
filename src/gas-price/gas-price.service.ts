import { CACHE_MANAGER, Cache } from '@nestjs/cache-manager';
import {
  Injectable,
  Inject,
  Logger,
  HttpException,
  HttpStatus,
  OnModuleInit,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ConfigService } from '@nestjs/config';
import { ethers } from 'ethers';

interface AlchemyResponse {
  id: string;
  jsonrpc: string;
  result: string;
}
interface EtherscanGasResponse {
  status: string;
  message: string;
  result: { ProposeGasPrice: string };
}

@Injectable()
export class GasPriceService implements OnModuleInit {
  private readonly logger = new Logger(GasPriceService.name);

  /**
   *
   *
   * @note gas price is stored in memory
   */
  private latestGasPrice: {
    gasPrice: number;
    unit: string;
    updatedAt: string;
  } = {
    gasPrice: 0,
    unit: 'Gwei',
    updatedAt: new Date().toISOString(),
  };

  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private configService: ConfigService,
    private httpService: HttpService,
  ) {}

  /**
   * @Warm cache when module starts
   * @note refresh every 5 seconds to ensure up-to-date
   *  */

  async onModuleInit() {
    await this.refreshGasPrice();
    // refresh every 5 seconds (tweak as needed)
    setInterval(() => this.refreshGasPrice(), 5000);
  }

  /**
   *  Endpoint handler reads only from memory or cache
   * @notice this is the method that returns the gas price
   * @dev it is called by the controller
   *
   * */
  async getGasPrice(): Promise<{
    gasPrice: number;
    unit: string;
    updatedAt: string;
  }> {
    // fastest: in-memory copy
    if (this.latestGasPrice.gasPrice) return this.latestGasPrice;

    // fallback: cache manager
    const cached = await this.cacheManager.get<number>('gasPrice');
    if (cached) {
      return {
        gasPrice: cached,
        unit: 'Gwei',
        updatedAt: new Date().toISOString(),
      };
    }

    // last fallback (very very rare)
    const price = await this.getGasPriceFromAlchemy();
    await this.cacheManager.set('gasPrice', price);
    this.latestGasPrice = {
      gasPrice: price,
      unit: 'Gwei',
      updatedAt: new Date().toISOString(),
    };
    return this.latestGasPrice;
  }
  /**
   *
   * @notice this method is there to refresh the gas price and set it in the cache
   */
  private async refreshGasPrice() {
    try {
      const price = await this.getGasPriceFromAlchemy();
      await this.cacheManager.set('gasPrice', price);
      this.latestGasPrice = {
        gasPrice: price,
        unit: 'Gwei',
        updatedAt: new Date().toISOString(),
      };
      this.logger.debug(`Background refresh: ${price} Gwei`);
    } catch (err) {
      this.logger.warn(`Background refresh failed: ${err?.message}`);
    }
  }

  private async getGasPriceFromAlchemy(): Promise<number> {
    const url = this.configService.getOrThrow<string>('ALCHEMY_URL');
    try {
      const response = await firstValueFrom(
        this.httpService.post<AlchemyResponse>(
          url,
          {
            jsonrpc: '2.0',
            method: 'eth_gasPrice',
            params: [],
            id: 1,
          },
          { headers: { 'Content-Type': 'application/json' } },
        ),
      );
      const wei = response.data.result;
      if (!wei) throw new Error('No gas price in Alchemy response');
      return Number(ethers.formatUnits(wei, 'gwei'));
    } catch (err: any) {
      this.logger.warn(`Alchemy failed: ${err.message}, fallback to Etherscan`);
      return this.getGasPriceFromEtherscan();
    }
  }
  /**
   * @notice fallback to Etherscan
   * @notice this function is there in case Alchemy fails
   * @returns {Promise<number>}
   */

  private async getGasPriceFromEtherscan(): Promise<number> {
    try {
      const response = await firstValueFrom(
        this.httpService.get<EtherscanGasResponse>(
          this.configService.getOrThrow<string>('ETHERSCAN_URL'),
        ),
      );
      if (response.data.status !== '1') {
        throw new Error(`Etherscan error: ${response.data.message}`);
      }
      return parseInt(response.data.result.ProposeGasPrice, 10);
    } catch (err: any) {
      this.logger.error(`Etherscan failed: ${err.message}`);
      throw new HttpException(
        'Unable to fetch gas price',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
