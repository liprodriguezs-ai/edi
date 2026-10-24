<?php

namespace Modules\SubscriptionPlan\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BillingPackageCreateRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            // Machine key: lowercase slug, globally unique (central catalog — no
            // tenant scope). The DB unique includes soft-deleted rows, so the rule
            // is NOT scoped by deleted_at to mirror the constraint.
            'key' => ['required', 'string', 'max:255', 'regex:/^[a-z][a-z0-9_-]*$/', Rule::unique('billing_package', 'key')],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_public' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ];
    }

    public function authorize(): bool
    {
        return true;
    }
}
