<?php

namespace QCH\Core\Models;

use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

class Role extends BaseModel
{
    use CentralConnection;
    use HasUuids;

    protected $keyType = 'string';

    protected $primaryKey = 'uuid';

    protected $table = 'roles';

    public $incrementing = false;

    public const SUPER_ADMIN = '61f7eafd-9f7e-436c-936b-adda37dd10e3';

    public const SLUG_SUPER_ADMIN = 'admin.super';

    public const ACCOUNT_OWNER = '47c151b4-1cf7-4e97-b7f6-5539b8b3f379';

    public const SLUG_ACCOUNT_OWNER = 'account.owner';

    // 2b532c6f-a2e0-4415-833d-46bb22f930dc,"RH",admin.rh,api

    public const RH = '2b532c6f-a2e0-4415-833d-46bb22f930dc';

    public const SLUG_RH = 'admin.rh';

    // fb02f264-d385-4279-a274-9461f4c83faa,"Colaborador",collaborator,api

    public const COLLABORATOR = 'fb02f264-d385-4279-a274-9461f4c83faa';

    public const SLUG_COLLABORATOR = 'collaborator';

    // c799c133-f930-4e97-97ce-28db37c354e7,"Afiliado",affiliate,api
    public const AFFILIATE = 'c799c133-f930-4e97-97ce-28db37c354e7';

    public const SLUG_AFFILIATE = 'affiliate';

    // fa5789eb-a28a-40d4-aeba-20fdd7b0a941,"Admin Empresa",company.admin,api
    public const COMPANY_ADMIN = 'fa5789eb-a28a-40d4-aeba-20fdd7b0a941';

    public const SLUG_COMPANY_ADMIN = 'company.admin';

    public const LAWYER = '019d4508-00c1-714c-a0ec-181671ef4fa6';

    public const SLUG_LAWYER = 'lawyer';

    // -------------------------------------------------------------------------
    // EDI organization roles (distinct UUIDs)
    // -------------------------------------------------------------------------

    public const ADMINISTRATOR = '1a2b3c4d-0001-0000-0000-000000000001';

    public const SLUG_ADMINISTRATOR = 'administrator';

    /**
     * Front desk ("Recepción", odd/tasks/edi-agenda.md S14): runs the agenda
     * (book, confirm, arrival, reschedule, cancel) and the patient registry, with
     * no clinical powers -- it cannot start care (create.visit) nor screen.
     */
    public const ASSISTANT = '1a2b3c4d-000b-0000-0000-000000000011';

    public const SLUG_ASSISTANT = 'assistant';

    /**
     * Clinical role ("Profesional de salud", QA 2026-10-25 D1): attends patients
     * -- starts care, applies and closes the Prueba EDI, writes the clinical
     * record and follow-ups -- without administering the organization (users,
     * billing, center, practitioners) and without deleting anything.
     */
    public const PRACTITIONER = '1a2b3c4d-000c-0000-0000-000000000012';

    public const SLUG_PRACTITIONER = 'practitioner';

    /**
     * Operational roles of a organization: the ones an owner/administrator may hand out.
     * Deliberately EXCLUDES admin.super and account.owner (platform / account tier).
     *
     * @var list<string>
     */
    public const ORGANIZATION_SLUGS = [
        self::SLUG_ADMINISTRATOR,
        self::SLUG_PRACTITIONER,
        self::SLUG_ASSISTANT,
    ];

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'id',
        'name',
        'slug',
        'description',
        'system',
    ];

    /**
     * Role slugs (the `name` column — see database/seeders/csv/roles.csv, where
     * `name` holds the slug and `description` the Spanish label) that the given
     * actor is allowed to GRANT to another user.
     *
     * SECURITY BOUNDARY. The role to assign arrives from the request body
     * (`role` / `role_id`) on POST /api/user and PUT /api/user/{id}. Without
     * this check any holder of create.user / update.user — notably the
     * `administrator` role a organization hires — could mint a platform super admin
     * with cross-tenant access to every organization.
     *
     * Tiers (mirrors the catalogue AngularController::selects already exposes):
     *  - admin.super    → everything
     *  - account.owner  → organization roles + another account owner
     *  - administrator  → organization roles only (never owner, never super admin)
     *  - anyone else    → nothing (they may grant no role at all)
     *
     * @return list<string>
     */
    public static function assignableSlugsFor(?Authenticatable $actor): array
    {
        if (! $actor || ! method_exists($actor, 'hasRole')) {
            return [];
        }

        if ($actor->hasRole(self::SLUG_SUPER_ADMIN)) {
            return array_merge([self::SLUG_SUPER_ADMIN, self::SLUG_ACCOUNT_OWNER], self::ORGANIZATION_SLUGS);
        }

        if ($actor->hasRole(self::SLUG_ACCOUNT_OWNER)) {
            return array_merge([self::SLUG_ACCOUNT_OWNER], self::ORGANIZATION_SLUGS);
        }

        if ($actor->hasRole(self::SLUG_ADMINISTRATOR) || $actor->hasRole(self::SLUG_COMPANY_ADMIN)) {
            return self::ORGANIZATION_SLUGS;
        }

        return [];
    }

    /**
     * Whether the actor may grant the role identified by the given slug.
     */
    public static function canAssignSlug(?Authenticatable $actor, ?string $slug): bool
    {
        return $slug !== null && in_array($slug, self::assignableSlugsFor($actor), true);
    }
}
