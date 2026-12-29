<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mobix_dev_notes', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable()->index('mobix_dev_notes_user_idx');
            $table->string('author_name', 100)->nullable();
            $table->string('project', 32)->default('seller')->index('mobix_dev_notes_project_idx');
            $table->string('module', 80)->nullable();
            $table->string('title', 180)->nullable();
            $table->text('content');
            $table->string('type', 24)->default('note')->index('mobix_dev_notes_type_idx');
            $table->string('status', 24)->default('open')->index('mobix_dev_notes_status_idx');
            $table->string('priority', 16)->default('normal');
            $table->boolean('is_pinned')->default(false);
            $table->boolean('visible_in_seller')->default(true)->index('mobix_dev_notes_visible_idx');
            $table->string('page_url', 255)->nullable();
            $table->timestamp('fixed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mobix_dev_notes');
    }
};
