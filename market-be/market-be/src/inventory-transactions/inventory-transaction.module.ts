import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { InventoryTransaction, InventoryTransactionSchema } from './inventory-transaction.schema';
import { InventoryTransactionService } from './inventory-transaction.service';
import { InventoryTransactionController } from './inventory-transaction.controller';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: InventoryTransaction.name, schema: InventoryTransactionSchema }]),
  ],
  controllers: [InventoryTransactionController],
  providers: [InventoryTransactionService],
  exports: [InventoryTransactionService],
})
export class InventoryTransactionsModule {}
