import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { GasPriceController } from './gas-price.controller';
import { GasPriceService } from './gas-price.service';

@Module({
  imports: [HttpModule],
  controllers: [GasPriceController],
  providers: [GasPriceService],
})
export class GasPriceModule {}
