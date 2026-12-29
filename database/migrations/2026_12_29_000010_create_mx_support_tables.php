<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::connection('mysql')->hasTable('mx_support_category')) {
            Schema::connection('mysql')->create('mx_support_category', function (Blueprint $table) {
                $table->id();
                $table->string('name', 100);
                $table->string('slug', 60)->unique();
                $table->string('description', 255)->nullable();
                $table->string('icon', 80)->nullable();
                $table->string('color', 30)->default('indigo');
                $table->unsignedInteger('sort_order')->default(0);
                $table->boolean('status')->default(true);
                $table->timestamps();
            });

            $now = now();
            DB::connection('mysql')->table('mx_support_category')->insert([
                [
                    'name' => 'Bayi',
                    'slug' => 'bayi',
                    'description' => 'Bayi panelinden (seller.mobix.net.tr) oluşturulan destek talepleri',
                    'icon' => 'fa-light fa-store',
                    'color' => 'indigo',
                    'sort_order' => 1,
                    'status' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'name' => 'Üretici',
                    'slug' => 'uretici',
                    'description' => 'Üretici firmalardan gelen destek talepleri',
                    'icon' => 'fa-light fa-industry-alt',
                    'color' => 'emerald',
                    'sort_order' => 2,
                    'status' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
            ]);
        }

        if (!Schema::connection('mysql')->hasTable('mx_support_type')) {
            Schema::connection('mysql')->create('mx_support_type', function (Blueprint $table) {
                $table->id();
                $table->string('name', 100);
                $table->string('slug', 60)->unique();
                $table->string('description', 255)->nullable();
                $table->string('icon', 80)->nullable();
                $table->string('color', 30)->default('slate');
                $table->unsignedInteger('sort_order')->default(0);
                $table->boolean('status')->default(true);
                $table->timestamps();
            });

            $now = now();
            DB::connection('mysql')->table('mx_support_type')->insert([
                [
                    'name' => 'Sorun / Hata',
                    'slug' => 'sorun-hata',
                    'description' => 'Sistem hataları, çalışmayan özellikler veya beklenmeyen davranışlar',
                    'icon' => 'fa-light fa-bug',
                    'color' => 'rose',
                    'sort_order' => 1,
                    'status' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'name' => 'Öneri',
                    'slug' => 'oneri',
                    'description' => 'Yeni özellik, iyileştirme veya tasarım önerileri',
                    'icon' => 'fa-light fa-lightbulb',
                    'color' => 'amber',
                    'sort_order' => 2,
                    'status' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'name' => 'Yardım',
                    'slug' => 'yardim',
                    'description' => 'Kullanım soruları, eğitim ve genel yardım talepleri',
                    'icon' => 'fa-light fa-circle-question',
                    'color' => 'sky',
                    'sort_order' => 3,
                    'status' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'name' => 'Muhasebe',
                    'slug' => 'muhasebe',
                    'description' => 'Fatura, ödeme, abonelik ve finansal işlemler',
                    'icon' => 'fa-light fa-receipt',
                    'color' => 'emerald',
                    'sort_order' => 4,
                    'status' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'name' => 'Teknik Destek',
                    'slug' => 'teknik-destek',
                    'description' => 'Domain, SSL, entegrasyon ve sunucu işlemleri',
                    'icon' => 'fa-light fa-screwdriver-wrench',
                    'color' => 'indigo',
                    'sort_order' => 5,
                    'status' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'name' => 'Diğer',
                    'slug' => 'diger',
                    'description' => 'Diğer konular ve genel talepler',
                    'icon' => 'fa-light fa-ellipsis',
                    'color' => 'slate',
                    'sort_order' => 6,
                    'status' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
            ]);
        }

        if (!Schema::connection('mysql')->hasTable('mx_support')) {
            Schema::connection('mysql')->create('mx_support', function (Blueprint $table) {
                $table->id();
                $table->string('ticket_no', 32)->unique();
                $table->foreignId('category_id')->nullable()->constrained('mx_support_category')->nullOnDelete();
                $table->foreignId('type_id')->nullable()->constrained('mx_support_type')->nullOnDelete();
                $table->unsignedBigInteger('tenant_id')->nullable()->index();
                $table->string('sender_company', 180)->nullable();
                $table->unsignedBigInteger('sender_user_id')->nullable()->index();
                $table->string('sender_name', 120)->nullable();
                $table->string('sender_email', 150)->nullable();
                $table->string('source', 30)->default('seller')->index();
                $table->string('subject', 255);
                $table->longText('message');
                $table->unsignedTinyInteger('status')->default(1)->index(); // 1: Bekleyen, 2: İşlemde, 3: Tamamlanan, 4: İptal
                $table->string('priority', 20)->default('normal')->index(); // low, normal, high, urgent
                $table->unsignedBigInteger('assigned_user_id')->nullable()->index();
                $table->string('assigned_user_name', 120)->nullable();
                $table->string('last_reply_by', 20)->nullable(); // customer, staff
                $table->timestamp('last_reply_at')->nullable()->index();
                $table->boolean('unread_by_staff')->default(true)->index();
                $table->boolean('unread_by_customer')->default(false)->index();
                $table->timestamp('resolved_at')->nullable();
                $table->timestamp('closed_at')->nullable();
                $table->timestamps();
                $table->softDeletes();
            });
        }

        if (!Schema::connection('mysql')->hasTable('mx_support_message')) {
            Schema::connection('mysql')->create('mx_support_message', function (Blueprint $table) {
                $table->id();
                $table->foreignId('support_id')->constrained('mx_support')->cascadeOnDelete();
                $table->string('sender_type', 20)->default('customer'); // customer, staff, system
                $table->unsignedBigInteger('sender_id')->nullable();
                $table->string('sender_name', 120)->nullable();
                $table->longText('message');
                $table->boolean('is_internal')->default(false);
                $table->timestamps();

                $table->index(['support_id', 'created_at']);
            });
        }

        if (!Schema::connection('mysql')->hasTable('mx_support_attachment')) {
            Schema::connection('mysql')->create('mx_support_attachment', function (Blueprint $table) {
                $table->id();
                $table->foreignId('support_id')->constrained('mx_support')->cascadeOnDelete();
                $table->foreignId('message_id')->nullable()->constrained('mx_support_message')->cascadeOnDelete();
                $table->string('original_name', 255);
                $table->string('stored_name', 255);
                $table->string('path', 500);
                $table->string('mime_type', 120)->nullable();
                $table->string('extension', 20)->nullable();
                $table->unsignedBigInteger('size')->default(0);
                $table->string('uploaded_by_type', 20)->default('customer'); // customer, staff
                $table->unsignedBigInteger('uploaded_by_id')->nullable();
                $table->string('uploaded_by_name', 120)->nullable();
                $table->timestamps();

                $table->index(['support_id', 'message_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::connection('mysql')->dropIfExists('mx_support_attachment');
        Schema::connection('mysql')->dropIfExists('mx_support_message');
        Schema::connection('mysql')->dropIfExists('mx_support');
        Schema::connection('mysql')->dropIfExists('mx_support_type');
        Schema::connection('mysql')->dropIfExists('mx_support_category');
    }
};
