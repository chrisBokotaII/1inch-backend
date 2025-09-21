import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ethers } from 'ethers';

@Injectable()
export class UniswapService {
  private provider: ethers.JsonRpcProvider;
  private factoryAddress = ethers.getAddress(
    '0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f',
  );
  private factoryAbi = [
    'function getPair(address tokenA, address tokenB) external view returns (address pair)',
  ];
  private pairAbi = [
    'function token0() external view returns (address)',
    'function token1() external view returns (address)',
    'function getReserves() external view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)',
  ];

  constructor(private configService: ConfigService) {
    this.provider = new ethers.JsonRpcProvider(
      this.configService.getOrThrow<string>('ALCHEMY_URL'),
    );
  }

  async getEstimatedOutput(
    fromTokenAddress: string,
    toTokenAddress: string,
    amountIn: string,
  ): Promise<string> {
    if (fromTokenAddress.toLowerCase() === toTokenAddress.toLowerCase()) {
      throw new HttpException('Same token', HttpStatus.BAD_REQUEST);
    }

    // Get pair address
    const factory = new ethers.Contract(
      this.factoryAddress,
      this.factoryAbi,
      this.provider,
    );
    const pairAddress = await factory.getPair(fromTokenAddress, toTokenAddress);

    if (pairAddress === ethers.ZeroAddress) {
      throw new HttpException('Pair not found', HttpStatus.NOT_FOUND);
    }

    // Get pair contract
    const pair = new ethers.Contract(pairAddress, this.pairAbi, this.provider);

    // Get tokens and reserves
    const token0 = await pair.token0();
    const [reserve0, reserve1] = await pair.getReserves();

    let reserveIn: bigint, reserveOut: bigint;
    if (fromTokenAddress.toLowerCase() === token0.toLowerCase()) {
      reserveIn = reserve0;
      reserveOut = reserve1;
    } else {
      reserveIn = reserve1;
      reserveOut = reserve0;
    }

    const amountInBigInt = BigInt(amountIn);

    // UniswapV2 math: amountOut = (amountIn * 997 * reserveOut) / (reserveIn * 1000 + amountIn * 997)
    const amountInWithFee = amountInBigInt * 997n;
    const numerator = amountInWithFee * reserveOut;
    const denominator = reserveIn * 1000n + amountInWithFee;
    const amountOut = numerator / denominator;

    return ethers.formatEther(amountOut);
  }
}
