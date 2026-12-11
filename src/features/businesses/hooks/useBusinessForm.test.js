import { describe, it, expect } from 'vitest';
import { DEFAULT_BUSINESS_FORM, validateBusinessForm } from './useBusinessForm';

const validBusiness = {
    ...DEFAULT_BUSINESS_FORM,
    name: 'North Austin Tech Lab',
    description: 'A worker-owned repair lab.',
    streetAddress: '100 Congress Ave',
    city: 'Austin',
    state: 'TX',
    zip: '78701',
    email: 'hello@example.com',
    phone: '512-555-0101',
    openingTime: '09:00',
    closingTime: '17:00'
};

describe('useBusinessForm validation', () => {
    it('accepts a complete standard category form', () => {
        expect(validateBusinessForm(validBusiness)).toEqual({});
    });

    it('requires a custom label for Other', () => {
        const errors = validateBusinessForm({ ...validBusiness, category: 'other', customCategory: '' });
        expect(errors.customCategory).toMatch(/required/i);
    });

    it('rejects a closing time before the opening time', () => {
        const errors = validateBusinessForm({
            ...validBusiness,
            openingTime: '18:00',
            closingTime: '09:00'
        });
        expect(errors.hours).toMatch(/after opening/i);
    });

    it('rejects more than ten gallery photos', () => {
        const errors = validateBusinessForm({
            ...validBusiness,
            galleryImages: Array.from({ length: 11 }, (_, i) => `https://img/${i}.jpg`)
        });
        expect(errors.gallery).toMatch(/10/);
    });
});
