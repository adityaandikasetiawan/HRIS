import { ForbiddenException, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuditService } from '../src/audit/audit.service';
import type { AuthenticatedUser } from '../src/auth/auth.types';
import { SessionAuthGuard } from '../src/auth/auth.guard';
import { PermissionGuard } from '../src/auth/permission.guard';
import { hashSensitive } from '../src/common/crypto.util';
import { ApiExceptionFilter } from '../src/common/filters/http-exception.filter';
import { DatabaseService } from '../src/database/database.service';
import { EmployeesController } from '../src/employees/employees.controller';
import { EmployeesService } from '../src/employees/employees.service';

describe('Employees AC-01 .. AC-06', () => {
  let app: INestApplication;
  let employeesService: EmployeesService;
  const auditRecords: Array<Record<string, unknown>> = [];

  let activeUser: AuthenticatedUser = {
    id: '90000000-0000-4000-8000-000000000002',
    email: 'hr.manager@company.local',
    full_name: 'Nadia Kusuma',
    is_active: true,
    employee_id: '80000000-0000-4000-8000-000000000002',
    department_id: '50000000-0000-4000-8000-000000000002',
    roles: [{ id: '20000000-0000-4000-8000-000000000003', code: 'HR_MANAGER', name: 'HR Manager' }],
    permissions: [
      { code: 'employee.read', data_scope: 'ALL' as const },
      { code: 'employee.create', data_scope: 'ALL' as const },
      { code: 'employee.update', data_scope: 'ALL' as const },
      { code: 'employee.export', data_scope: 'ALL' as const },
    ],
  };

  const mockDb = {
    query: jest.fn(async (sql: string, params: unknown[] = []) => {
      const normalized = sql.replace(/\s+/g, ' ').trim();

      // AC-01 duplicate NIK check
      if (normalized.includes('WHERE e.nik_hash = $1')) {
        if (params[0] === hashSensitive('3273010101950001')) {
          return {
            rows: [
              {
                id: '80000000-0000-4000-8000-000000000003',
                employee_number: 'EMP-0003',
                full_name: 'Rina Wijaya',
                department_name: 'Engineering',
                position_name: 'Senior Software Engineer',
              },
            ],
          };
        }
        return { rows: [] };
      }

      // Export CSV query
      if (normalized.includes('FROM employees e JOIN branches b') && normalized.includes('ORDER BY e.employee_number ASC')) {
        return {
          rows: [
            {
              employee_number: 'EMP-0003',
              full_name: 'Rina Wijaya',
              company_email: 'employee@company.local',
              phone_number: '+62812',
              branch_name: 'Jakarta Head Office',
              department_name: 'Engineering',
              position_name: 'Senior Software Engineer',
              job_level_name: 'Senior',
              employment_type: 'PERMANENT',
              employment_status: 'ACTIVE',
              join_date: '2024-01-15',
              is_active: true,
            },
          ],
        };
      }

      // Lookup tables for bulk import
      if (normalized.startsWith('SELECT id, branch_code FROM branches')) {
        return { rows: [{ id: '40000000-0000-4000-8000-000000000001', branch_code: 'JKT-HQ' }] };
      }
      if (normalized.startsWith('SELECT id, department_code FROM departments')) {
        return { rows: [{ id: '50000000-0000-4000-8000-000000000001', department_code: 'ENG' }] };
      }
      if (normalized.startsWith('SELECT id, position_code FROM positions')) {
        return { rows: [{ id: '75000000-0000-4000-8000-000000000001', position_code: 'SWE' }] };
      }
      if (normalized.startsWith('SELECT id, level_code FROM job_levels')) {
        return { rows: [{ id: '70000000-0000-4000-8000-000000000002', level_code: 'L2' }] };
      }
      if (normalized.startsWith('SELECT employee_number, nik_hash FROM employees')) {
        return { rows: [{ employee_number: 'EMP-0003', nik_hash: hashSensitive('3273010101950001') }] };
      }
      if (normalized.startsWith('SELECT * FROM employee_change_requests WHERE status = \'SCHEDULED\'')) {
        return { rows: [] };
      }

      return { rows: [] };
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [EmployeesController],
      providers: [
        EmployeesService,
        PermissionGuard,
        { provide: DatabaseService, useValue: mockDb },
        {
          provide: AuditService,
          useValue: {
            record: jest.fn(async (input: Record<string, unknown>) => {
              auditRecords.push(input);
            }),
          },
        },
      ],
    })
      .overrideGuard(SessionAuthGuard)
      .useValue({
        canActivate: (ctx: { switchToHttp: () => { getRequest: () => Record<string, unknown> } }) => {
          const req = ctx.switchToHttp().getRequest();
          req.authSession = { user: activeUser };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new ApiExceptionFilter());
    await app.init();
    employeesService = moduleRef.get(EmployeesService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('AC-01: blocks duplicate NIK and returns existing employee record', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/employees')
      .send({
        employee_number: 'EMP-9999',
        full_name: 'Test Duplicate NIK',
        nik: '3273010101950001',
        join_date: '2026-12-20',
        employment_type: 'PERMANENT',
        employment_status: 'ACTIVE',
        branch_id: '40000000-0000-4000-8000-000000000001',
        department_id: '50000000-0000-4000-8000-000000000001',
        position_id: '75000000-0000-4000-8000-000000000001',
        job_level_id: '70000000-0000-4000-8000-000000000002',
      })
      .expect(409);

    expect(res.body.error?.code ?? res.body.code).toBe('DUPLICATE_NIK');
    expect(res.body.error?.details?.existing_employee?.employee_number ?? res.body.existing_employee?.employee_number).toBe('EMP-0003');
  });

  it('AC-04: bulk import blocks all rows on validation error unless apply_valid_only is true', async () => {
    const csv = [
      'employee_number,nik,full_name,npwp,gender,place_of_birth,date_of_birth,marital_status,nationality,phone_number,company_email,personal_email,join_date,employment_type,employment_status,branch_code,department_code,division_code,position_code,job_level_code,direct_manager_number,contract_start_date,contract_end_date,probation_end_date,street_address,city,province,postal_code,country,emergency_contact_name,emergency_relationship,emergency_phone,bpjs_kesehatan,bpjs_ketenagakerjaan,bank_name,bank_account_number,bank_account_holder',
      'EMP-1001,3273010101959999,Dewi Valid,,FEMALE,Bandung,1995-01-01,SINGLE,Indonesia,081234567890,dewi@company.local,dewi@mail.com,2026-12-20,PERMANENT,ACTIVE,JKT-HQ,ENG,PROD,SWE,L2,,,,,,,,,,,,,,,,,',
      'EMP-0003,3273010101950001,Duplicate Emp,,FEMALE,Bandung,1995-01-01,SINGLE,Indonesia,081234567891,dup@company.local,dup@mail.com,2026-12-20,PERMANENT,ACTIVE,JKT-HQ,ENG,PROD,SWE,L2,,,,,,,,,,,,,,,,,',
    ].join('\n');

    const res = await request(app.getHttpServer())
      .post('/api/v1/employees/import')
      .send({ csv_content: csv, apply_valid_only: false })
      .expect(201);

    expect(res.body.data.error_count).toBeGreaterThan(0);
    expect(res.body.data.applied_count).toBe(0);
    expect(res.body.data.blocked_by_errors).toBe(true);
  });

  it('rejects import file that does not match template headers', async () => {
    const invalidCsv = 'employee_number,full_name\nEMP-9999,Invalid Template';
    await request(app.getHttpServer())
      .post('/api/v1/employees/import')
      .send({ csv_content: invalidCsv, apply_valid_only: false })
      .expect(400);
  });

  it('AC-05: records employee export in audit log with applied filters', async () => {
    auditRecords.length = 0;
    await request(app.getHttpServer())
      .get('/api/v1/employees/export?department_id=50000000-0000-4000-8000-000000000001&employment_status=ACTIVE')
      .expect(200);

    const exportAudit = auditRecords.find((r) => r.action === 'EXPORT_EMPLOYEES');
    expect(exportAudit).toBeDefined();
    expect((exportAudit?.new_value as { filters?: Record<string, unknown> })?.filters).toMatchObject({
      department_id: '50000000-0000-4000-8000-000000000001',
      employment_status: 'ACTIVE',
    });
  });

  it('AC-06: allows permitted HR action and denies unauthorized Employee export with 403', async () => {
    // Allowed: HR Manager export
    await request(app.getHttpServer()).get('/api/v1/employees/export').expect(200);

    // Denied: Employee without employee.export or employee.create
    const prevUser = activeUser;
    activeUser = {
      ...prevUser,
      roles: [{ id: '20000000-0000-4000-8000-000000000005', code: 'EMPLOYEE', name: 'Employee' }],
      permissions: [{ code: 'employee.read', data_scope: 'OWN' as const }],
    };

    await request(app.getHttpServer()).get('/api/v1/employees/export').expect(403);
    await expect(
      employeesService.approveChangeRequest('req-1', activeUser, {
        userId: activeUser.id,
        ipAddress: '127.0.0.1',
        userAgent: 'jest',
      })
    ).rejects.toThrow(ForbiddenException);

    activeUser = prevUser;
  });
});
