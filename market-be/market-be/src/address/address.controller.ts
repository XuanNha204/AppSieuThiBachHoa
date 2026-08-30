import { Controller, Get, Query } from '@nestjs/common';
import axios from 'axios';

@Controller('address')
export class AddressController {
  @Get('search')
  async search(@Query('q') q: string) {
    if (!q || !q.trim()) {
      return { success: true, data: [] };
    }

    const url = 'https://nominatim.openstreetmap.org/search';

    const res = await axios.get(url, {
      params: {
        format: 'jsonv2',
        addressdetails: 1,
        countrycodes: 'vn',
        limit: 8,
        q,
      },
      headers: {
        Accept: 'application/json',
        // thay email của bạn vào cho chuẩn
        'User-Agent': 'XuanNhaXanhServer/1.0 (contact: your-email@example.com)',
      },
    });

    const data =
      (res.data || []).map((item: any) => ({
        id:
          String(item.place_id) ||
          String(item.osm_id) ||
          String(item.display_name),
        description: String(item.display_name),
      })) ?? [];

    return {
      success: true,
      data,
    };
  }
}
