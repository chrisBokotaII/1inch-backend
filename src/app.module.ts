import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';
import { GasPriceModule } from './gas-price/gas-price.module';
import { UniswapModule } from './uniswap/uniswap.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    CacheModule.register({
      ttl: 10,
      max: 100,
      isGlobal: true,
    }),
    GasPriceModule,
    UniswapModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
