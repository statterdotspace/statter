import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class StatterApiClient {
  private readonly apiUrl: string;
  private readonly internalApiKey: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService
  ) {
    this.apiUrl = this.configService.getOrThrow<string>('API_URL');
    this.internalApiKey = this.configService.getOrThrow<string>('INTERNAL_API_KEY');
  }

  async post(path: string, body: unknown): Promise<void> {
    await firstValueFrom(
      this.httpService.post(`${this.apiUrl}${path}`, body, {
        headers: { 'x-internal-api-key': this.internalApiKey },
      })
    );
  }
}
