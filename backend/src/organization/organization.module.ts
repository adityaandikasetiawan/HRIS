import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  BranchesController,
  DepartmentsController,
  DivisionsController,
  JobLevelsController,
  PositionsController,
} from './organization.controllers';
import { OrganizationService } from './organization.service';

@Module({
  imports: [AuthModule],
  controllers: [
    BranchesController,
    DepartmentsController,
    DivisionsController,
    JobLevelsController,
    PositionsController,
  ],
  providers: [OrganizationService],
})
export class OrganizationModule {}
