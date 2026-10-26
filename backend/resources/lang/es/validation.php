<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Validation Language Lines
    |--------------------------------------------------------------------------
    |
    | The following language lines contain the default error messages used by
    | the validator class. Some of these rules have multiple versions such
    | as the size rules. Feel free to tweak each of these messages here.
    |
    */
    'token' => 'Token invalido',
    'accepted' => ':attribute debe ser aceptado.',
    'active_url' => 'El campo :attribute no es una URL válida.',
    'after' => 'El campo :attribute debe ser una fecha posterior a :date.',
    'alpha' => 'El campo :attribute debe contener solo letras.',
    'alpha_dash' => 'El campo :attribute debe contener solo letras números y guiones.',
    'alpha_num' => 'El campo :attribute debe contenterdebe contenter letras y números.',
    'array' => 'El campo :attribute debe ser un array.',
    'before' => 'El campo :attribute debe ser una fecha anterior a :date.',
    'between' => [
        'numeric' => 'El campo :attribute debe estar entre :min y :max.',
        'file' => 'El campo :attribute ebe estar entre :min y :max kilobytes.',
        'string' => 'El campo :attribute ebe estar entre :min y :max carácteres.',
        'array' => 'El campo :attribute debe tener entre :min y :max elementos.',
    ],
    'boolean' => 'El campo :attribute debe ser verdadero o falso.',
    'confirmed' => 'El campo :attribute confirmación no coincide.',
    'date' => 'El campo :attribute no es una fecha válida.',
    'date_format' => 'El campo :attribute does not match the format :format.',
    'different' => 'El campo :attribute y :other deben ser diferentes.',
    'digits' => 'El campo :attribute debe ser de :digits dígitos.',
    'digits_between' => 'El campo :attribute debe estar entre :min y :max dígitos.',
    'distinct' => 'El campo :attribute tiene un valor duplicado.',
    'email' => 'El campo :attribute debe ser una dirección de correo válida.',
    'exists' => 'El campo :attribute no es válido.',
    'filled' => 'El campo :attribute es obligatorio.',
    'image' => 'El campo :attribute debe ser una imagen.',
    'in' => 'El campo :attribute no es válido',
    'in_array' => 'El campo :attribute no existe en :other.',
    'integer' => 'El campo :attribute debe ser un entero.',
    'ip' => 'El campo :attribute debe ser una dirección IP válida.',
    'json' => 'El campo :attribute debe ser una cadena JSON válida.',
    'max' => [
        'numeric' => 'El campo :attribute no debe ser mayor que :max.',
        'file' => 'El campo :attribute no debe ser mayor que :max kilobytes.',
        'string' => 'El campo :attribute no debe ser mayor que :max carácteres.',
        'array' => 'El campo :attribute no debe contener más de :max elementos.',
    ],
    'mimes' => 'El campo :attribute debe ser un archivo del tipo: :values.',
    'min' => [
        'numeric' => 'El campo :attribute debe ser de al menos :min.',
        'file' => 'El campo :attribute debe ser de al menos :min kilobytes.',
        'string' => 'El campo :attribute debe ser de al menos :min carácteres.',
        'array' => 'El campo :attribute debe tener al menos :min elementos.',
    ],
    'not_in' => 'El campo selected :attribute no es válido.',
    'numeric' => 'El campo :attribute debe ser un número.',
    'present' => 'El campo :attribute debe estar presente.',
    'regex' => 'El formatp del campo :attribute no es válido.',
    'required' => 'El campo :attribute es obligatorio.',
    'required_if' => 'El campo :attribute es obligatorio cuando :other es :value.',
    'required_unless' => 'El campo :attribute es obligatorio a menos que :other esté en :values.',
    'required_with' => 'El campo :attribute es obligatorio cuando :values está presente.',
    'required_with_all' => 'El campo :attribute es obligatorio cuando :values está presente.',
    'required_without' => 'El campo :attribute es obligatorio cuando :values no está presente.',
    'required_without_all' => 'El campo :attribute es obligatorio cuando ninguno de :values está presente.',
    'same' => 'Los campos :attribute y :other deben coincidir.',
    'size' => [
        'numeric' => 'El campo :attribute debe ser de :size.',
        'file' => 'El campo :attribute debe ser de :size kilobytes.',
        'string' => 'El campo :attribute debe ser de :size carácteres.',
        'array' => 'El campo :attribute debe contenter :size elementos.',
    ],
    'string' => 'El campo :attribute debe ser una cadena de texto.',
    'timezone' => 'El campo :attribute debe ser una zona válida.',
    'unique' => 'El campo :attribute ya se encuentra registrado.',
    'url' => 'El campo :attribute tiene un formato no válido.',

    /*
    |--------------------------------------------------------------------------
    | Custom Validation Language Lines
    |--------------------------------------------------------------------------
    |
    | Here you may specify custom validation messages for attributes using the
    | convention "attribute.rule" to name the lines. This makes it quick to
    | specify a specific custom language line for a given attribute rule.
    |
    */

    'custom' => [
        // Civil dates cannot be in the future; the ISO date of the rule is noise for the user.
        'birth_date' => ['before_or_equal' => 'La fecha de nacimiento no puede ser posterior a hoy.'],
        'visit_date' => ['before_or_equal' => 'La fecha de la visita no puede ser posterior a hoy.'],
        'measured_on' => ['before_or_equal' => 'La fecha de medición no puede ser posterior a hoy.'],
        'session_date' => ['before_or_equal' => 'La fecha de la sesión no puede ser posterior a hoy.'],
    ],

    /*
    |--------------------------------------------------------------------------
    | Custom Validation Attributes
    |--------------------------------------------------------------------------
    |
    | The following language lines are used to swap attribute place-holders
    | with something more reader friendly such as E-Mail Address instead
    | of "email". This simply helps us make messages a little cleaner.
    |
    */

    // Spanish names of the fields users fill in, so a 422 never shows the raw
    // identifier ("El campo birth date ...").
    'attributes' => [
        'address' => 'dirección',
        'age_group_id' => 'grupo de edad',
        'appointment_type_id' => 'tipo de cita',
        'birth_date' => 'fecha de nacimiento',
        'birthdate' => 'fecha de nacimiento',
        'birth_length_mm' => 'talla al nacer',
        'birth_weight_grams' => 'peso al nacer',
        'breastfeeding_months' => 'meses de lactancia',
        'caregiver_id' => 'cuidador',
        'caregiver_relationship_id' => 'parentesco',
        'clues_code' => 'CLUES',
        'curp' => 'CURP',
        'date' => 'fecha',
        'description' => 'descripción',
        'due_date' => 'fecha límite',
        'duration_minutes' => 'duración',
        'education_level_id' => 'escolaridad',
        'email' => 'correo electrónico',
        'emergency_contact_name' => 'contacto de emergencia',
        'emergency_contact_phone' => 'teléfono de emergencia',
        'end_date' => 'fecha de fin',
        'first_name' => 'nombre',
        'follow_up_type_id' => 'tipo de seguimiento',
        'gestational_age_weeks' => 'edad gestacional',
        'head_circumference_mm' => 'perímetro cefálico',
        'health_center_id' => 'centro de salud',
        'height_mm' => 'talla',
        'institutional_code' => 'código institucional',
        'last_name' => 'apellido',
        'last_name_maternal' => 'segundo apellido',
        'last_name_paternal' => 'primer apellido',
        'license_number' => 'cédula profesional',
        'measured_on' => 'fecha de medición',
        'mother_age_at_birth_years' => 'edad de la madre al parto',
        'municipality_id' => 'municipio',
        'name' => 'nombre',
        'nicu_days' => 'días en UCIN',
        'notes' => 'notas',
        'occupation_id' => 'ocupación',
        'password' => 'contraseña',
        'password_confirmation' => 'confirmación de contraseña',
        'patient_id' => 'paciente',
        'phone' => 'teléfono',
        'physical_receipt_number' => 'folio físico',
        'population_type_id' => 'tipo de población',
        'practitioner_id' => 'profesional',
        'prenatal_visit_count' => 'consultas prenatales',
        'referral_specialty_id' => 'especialidad',
        'session_date' => 'fecha de la sesión',
        'sex_id' => 'sexo',
        'specialty' => 'especialidad',
        'start_date' => 'fecha de inicio',
        'starts_at' => 'fecha y hora',
        'stimulation_group_id' => 'grupo de estimulación',
        'stimulation_group_type_id' => 'tipo de grupo',
        'timezone' => 'zona horaria',
        'title' => 'título',
        'user_id' => 'usuario',
        'visit_date' => 'fecha de la visita',
        'weight_grams' => 'peso',
    ],

    // Reglas que faltaban: el API respondia 422 con la CLAVE cruda
    // ("validation.before_or_equal") en lugar de un mensaje legible.
    'uuid' => 'El campo :attribute debe ser un identificador válido.',
    'before_or_equal' => 'El campo :attribute debe ser una fecha igual o anterior a :date.',
    'after_or_equal' => 'El campo :attribute debe ser una fecha igual o posterior a :date.',
    'prohibited' => 'El campo :attribute no se puede enviar.',
    'decimal' => 'El campo :attribute debe tener :decimal decimales.',
    'gt' => [
        'array' => 'El campo :attribute debe tener más de :value elementos.',
        'file' => 'El campo :attribute debe pesar más de :value kilobytes.',
        'numeric' => 'El campo :attribute debe ser mayor que :value.',
        'string' => 'El campo :attribute debe tener más de :value caracteres.',
    ],
    'gte' => [
        'array' => 'El campo :attribute debe tener :value elementos o más.',
        'file' => 'El campo :attribute debe pesar :value kilobytes o más.',
        'numeric' => 'El campo :attribute debe ser mayor o igual que :value.',
        'string' => 'El campo :attribute debe tener :value caracteres o más.',
    ],
    'lt' => [
        'array' => 'El campo :attribute debe tener menos de :value elementos.',
        'file' => 'El campo :attribute debe pesar menos de :value kilobytes.',
        'numeric' => 'El campo :attribute debe ser menor que :value.',
        'string' => 'El campo :attribute debe tener menos de :value caracteres.',
    ],
    'lte' => [
        'array' => 'El campo :attribute no debe tener más de :value elementos.',
        'file' => 'El campo :attribute debe pesar :value kilobytes o menos.',
        'numeric' => 'El campo :attribute debe ser menor o igual que :value.',
        'string' => 'El campo :attribute debe tener :value caracteres o menos.',
    ],
];
