import { describe, expect, it } from 'vitest';
import { employeeFormSchema, toEmployeeApiPayload } from './EmployeeForm';

const baseValidValues = {
  employee_number: 'EMP-1001',
  full_name: 'Siti Rahmawati',
  join_date: '2026-01-15',
  employment_type: 'CONTRACT' as const,
  employment_status: 'ACTIVE' as const,
  branch_id: '11111111-1111-1111-1111-111111111111',
  department_id: '22222222-2222-2222-2222-222222222222',
  position_id: '33333333-3333-3333-3333-333333333333',
  job_level_id: '44444444-4444-4444-4444-444444444444',
  contract_start_date: '2026-01-15',
  contract_end_date: '2026-12-31',
};

describe('EmployeeForm schema & payload mapping', () => {
  it('accepts valid employee data and maps residential address and emergency contact', () => {
    const parsed = employeeFormSchema.safeParse({
      ...baseValidValues,
      street_address: 'Jl. Sudirman No. 1',
      address_city: 'Jakarta',
      emergency_contact_name: 'Budi',
      emergency_contact_phone: '08123456789',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const payload = toEmployeeApiPayload(parsed.data);
      expect(payload.residential_address?.street_address).toBe('Jl. Sudirman No. 1');
      expect(payload.emergency_contact?.contact_name).toBe('Budi');
    }
  });

  it('rejects contract end date earlier than contract start date', () => {
    const parsed = employeeFormSchema.safeParse({
      ...baseValidValues,
      contract_start_date: '2026-06-01',
      contract_end_date: '2026-05-01',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects missing employee number and invalid company email', () => {
    const parsed = employeeFormSchema.safeParse({
      ...baseValidValues,
      employee_number: '',
      company_email: 'not-an-email',
    });
    expect(parsed.success).toBe(false);
  });
});
