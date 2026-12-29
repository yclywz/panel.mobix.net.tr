<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('mobix_dev_notes', 'version')) {
            Schema::table('mobix_dev_notes', function (Blueprint $table) {
                $table->string('version', 32)->nullable()->after('project')->index('mobix_dev_notes_version_idx');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('mobix_dev_notes', 'version')) {
            Schema::table('mobix_dev_notes', function (Blueprint $table) {
                $table->dropIndex('mobix_dev_notes_version_idx');
                $table->dropColumn('version');
            });
        }
    }
};
