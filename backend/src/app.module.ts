import { Module } from '@nestjs/common';
import { AssetsModule } from './assets/assets.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { DocumentsModule } from './documents/documents.module';
import { EmployeesModule } from './employees/employees.module';
import { EmploymentModule } from './employment/employment.module';
import { HealthController } from './health/health.controller';
import { OrganizationModule } from './organization/organization.module';
import { ShiftsModule } from './shifts/shifts.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    AuditModule,
    UsersModule,
    OrganizationModule,
    EmployeesModule,
    AssetsModule,
    DocumentsModule,
    EmploymentModule,
    ShiftsModule,
  ],
  controllers: [HealthController],
})
export class AppModule { }
