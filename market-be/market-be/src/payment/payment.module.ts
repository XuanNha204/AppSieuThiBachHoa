import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';
import { SepayController } from './sepay.controller';
import { Order, OrderSchema } from '../schemas/order.schema';
import { EventsModule } from '../events/events.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Order.name, schema: OrderSchema }]),
    EventsModule,
  ],
  controllers: [PaymentController, SepayController],
  providers: [PaymentService],
  exports: [PaymentService],
})
export class PaymentModule {}
