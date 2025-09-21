import { Module } from '@nestjs/common';
import { UniswapService } from './uniswap.service';
import { UniswapController } from './uniswap.controller';

@Module({
  controllers: [UniswapController],
  providers: [UniswapService],
})
export class UniswapModule {}
