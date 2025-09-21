import {
  Controller,
  Get,
  Param,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { UniswapService } from './uniswap.service';

@Controller('return')
export class UniswapController {
  constructor(private readonly uniswapService: UniswapService) {}

  @Get(':fromTokenAddress/:toTokenAddress/:amountIn')
  async getEstimatedOutput(
    @Param('fromTokenAddress') fromTokenAddress: string,
    @Param('toTokenAddress') toTokenAddress: string,
    @Param('amountIn') amountIn: string,
  ): Promise<{ estimatedOutput: string }> {
    try {
      const estimatedOutput = await this.uniswapService.getEstimatedOutput(
        fromTokenAddress,
        toTokenAddress,
        amountIn,
      );
      return { estimatedOutput };
    } catch (error) {
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }
}
