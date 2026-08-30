// src/seeder/seeder.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from 'src/schemas/user.schema';
import * as bcrypt from 'bcrypt';

@Injectable()
export class SeederService {
  private readonly logger = new Logger(SeederService.name);

  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async seed() {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminName = process.env.ADMIN_NAME;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword) {
      this.logger.warn('ADMIN_EMAIL or ADMIN_PASSWORD is missing; admin seed skipped');
      return;
    }

    const existingAdmin = await this.userModel.exists({ email: adminEmail });
    if (existingAdmin) return;

    const password = await bcrypt.hash(adminPassword, 10);
    await this.userModel.create({
      email: adminEmail,
      name: adminName || 'Admin',
      password,
      role: 'admin',
    });
    this.logger.log('Initial admin account created');
  }
}
