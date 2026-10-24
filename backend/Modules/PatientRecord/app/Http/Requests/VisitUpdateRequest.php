<?php

namespace Modules\PatientRecord\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use QCH\Core\Support\TenantTime;

class VisitUpdateRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * receipt_number is deliberately absent (immutable, REQ-CH-008); patient_id
     * is immutable after create (a visit belongs to the patient it was created for).
     */
    public function rules(): array
    {
        return [
            'practitioner_id' => [
                'sometimes',
                'uuid',
                Rule::exists('practitioner_profile', 'id')->where('tenant_id', tenant('id')),
            ],
            'physical_receipt_number' => ['nullable', 'string', 'max:255'],
            'visit_date' => ['sometimes', 'date', 'before_or_equal:'.TenantTime::today()],
        ];
    }

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }
}
