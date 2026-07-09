import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';

import { UploadModule } from './uploads/upload.module';
import { SeederModule } from './seeder/seeder.module';
import { AdminModule } from './admin/admin.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { AIModule } from './ai/ai.module';
import { AIProvidersModule } from './ai/ai-providers.module';
import { AIAdminModule } from './ai/admin/ai-admin.module';
import { PaymentModule } from './payment/payment.module';
import { EventsModule } from './events/events.module';
import { FavoritesModule } from './favorites/favorites.module';
import { InventoryTransactionsModule } from './inventory-transactions/inventory-transaction.module';
import { CommonModule } from './common/common.module';

console.log('MONGO_URI:', process.env.MONGO_URI);

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    MongooseModule.forRoot(process.env.MONGO_URI),

    UploadModule,
    SeederModule,
    AdminModule,
    UsersModule,
    AuthModule,
    AIModule,
    AIProvidersModule,
    AIAdminModule,
    PaymentModule,
    EventsModule,
    FavoritesModule,
    InventoryTransactionsModule,
    CommonModule,
  ],
})
export class AppModule {}
